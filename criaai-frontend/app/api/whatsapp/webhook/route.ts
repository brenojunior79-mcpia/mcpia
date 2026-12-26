import { NextRequest, NextResponse } from 'next/server'
import { adminClient, graphFetch, postMessage, validSignature, waConfig } from '@/lib/whatsapp'
import { abertoAgora, normalizar } from '@/lib/waHours'
import { aplicaNome, casaPalavra } from '@/lib/waFlows'
import { primeiroNome } from '@/lib/waBroadcast'
import { tratarIA, estadoAgendaIA, registrarDisparoNaConversa } from '@/lib/waIA'
import { pararFluxosPorAtendente, tratarMensagemSequencias } from '@/lib/waSeq'
import { motivoDoPedido } from '@/lib/juniorReembolso'
import { ehNaoMostra, textoNaoMostra, PREVIA_NAO_MOSTRA } from '@/lib/waNaoMostra'
import { passarPedidoParaBreno } from '@/lib/waReembolsoAuto'

// Ordem do Breno (16/12 e 23/12/2026): pediu reembolso, comprou 2 vezes ou quer cancelar o plano mensal = a conversa so passa para ele.
// Nada e enviado para a pessoa: nem a resposta rapida "REEMBOLSO" (desligada em 23/12/2026), nem o Junior, nem fluxo, nem aviso de horario.
// Vale com ou sem o assistente ligado. Devolve true quando era um desses pedidos (o webhook nao faz mais nada com a mensagem).
async function reembolsoParaBreno(admin: any, d: any, convId: string): Promise<boolean> {
  if (d.type !== 'text') return false // audio: o Junior escuta e passa a conversa (lib/waIA.ts)
  const motivo = motivoDoPedido(String(d.body || ''))
  if (!motivo) return false
  await passarPedidoParaBreno(admin, convId, motivo)
  return true
}

export const maxDuration = 120 // o Junior responde aqui dentro: IA principal + reserva + audio podem passar de 30 s (antes a funcao era cortada sem resposta e sem aviso)
export const dynamic = 'force-dynamic'

// A Meta chama este endereco uma vez para confirmar que ele e' seu (GET) e depois a cada mensagem (POST).
export async function GET(req: NextRequest) {
  const cfg = waConfig()
  const p = req.nextUrl.searchParams
  if (cfg.verifyToken && p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === cfg.verifyToken) {
    return new NextResponse(p.get('hub.challenge') || '', { status: 200 })
  }
  return new NextResponse('Forbidden', { status: 403 })
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/amr': 'amr', 'video/mp4': 'mp4', 'video/3gpp': '3gp', 'application/pdf': 'pdf' }

function describe(m: any): { type: string; body: string | null; preview: string; mediaId: string | null; mime: string | null } | null {
  const t = String(m.type || 'text')
  switch (t) {
    case 'text': return { type: t, body: m.text?.body || '', preview: m.text?.body || '', mediaId: null, mime: null }
    case 'image': return { type: t, body: m.image?.caption || null, preview: '📷 ' + (m.image?.caption || 'Imagem'), mediaId: m.image?.id || null, mime: m.image?.mime_type || null }
    case 'audio': return { type: t, body: null, preview: m.audio?.voice ? '🎤 Áudio' : '🎵 Áudio', mediaId: m.audio?.id || null, mime: m.audio?.mime_type || null }
    case 'video': return { type: t, body: m.video?.caption || null, preview: '🎬 ' + (m.video?.caption || 'Vídeo'), mediaId: m.video?.id || null, mime: m.video?.mime_type || null }
    case 'document': return { type: t, body: m.document?.filename || m.document?.caption || null, preview: '📎 ' + (m.document?.filename || 'Documento'), mediaId: m.document?.id || null, mime: m.document?.mime_type || null }
    case 'sticker': return { type: t, body: null, preview: 'Figurinha', mediaId: m.sticker?.id || null, mime: m.sticker?.mime_type || null }
    case 'location': { const l = m.location || {}; const txt = '📍 Localização: https://maps.google.com/?q=' + l.latitude + ',' + l.longitude; return { type: t, body: txt, preview: '📍 Localização', mediaId: null, mime: null } }
    case 'button': return { type: 'text', body: m.button?.text || '', preview: m.button?.text || '', mediaId: null, mime: null }
    case 'interactive': { const x = m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || ''; return { type: 'text', body: x, preview: x, mediaId: null, mime: null } }
    case 'reaction': return null
    case 'contacts': {
      // Cartao de contato: nome e telefone de cada um
      const lista = (Array.isArray(m.contacts) ? m.contacts : []).slice(0, 10).map(function(c: any) {
        const fones = (Array.isArray(c?.phones) ? c.phones : []).map(function(f: any) { return String(f?.phone || f?.wa_id || '').trim() }).filter(Boolean).join(' / ')
        return '👤 Contato: ' + [String(c?.name?.formatted_name || c?.name?.first_name || '').trim(), fones].filter(Boolean).join(', ')
      })
      const txt = lista.join('\n') || '👤 Contato'
      return { type: 'text', body: txt, preview: lista[0] || txt, mediaId: null, mime: null }
    }
    // A Meta avisa que chegou algo, mas nao manda o conteudo (lib/waNaoMostra.ts)
    default: return { type: 'text', body: textoNaoMostra(m), preview: PREVIA_NAO_MOSTRA, mediaId: null, mime: null }
  }
}

// O contato reagiu com emoji a uma mensagem (ou tirou a reacao): so marca na mensagem, nao vira mensagem nova
async function gravarReacao(admin: any, m: any): Promise<void> {
  const alvo = String(m?.reaction?.message_id || '')
  if (!alvo) return
  const emoji = typeof m?.reaction?.emoji === 'string' && m.reaction.emoji ? m.reaction.emoji.slice(0, 16) : null
  const r = await admin.from('wa_messages').update({ reacao_in: emoji }).eq('wa_message_id', alvo)
  if (r.error) console.error('[whatsapp] reacao:', r.error.message)
}

async function saveMedia(admin: any, convId: string, msgId: string, mediaId: string, mime: string | null): Promise<void> {
  try {
    const meta = await graphFetch(mediaId)
    const url = meta.data?.url
    if (!meta.ok || !url) return
    const cfg = waConfig()
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + cfg.token } })
    if (!res.ok) return
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < 1 || buf.length > 20 * 1024 * 1024) return
    const type = (mime || meta.data?.mime_type || 'application/octet-stream').split(';')[0]
    const path = convId + '/' + msgId + '.' + (EXT[type] || 'bin')
    const up = await admin.storage.from('wa-media').upload(path, buf, { contentType: type, upsert: true })
    if (up.error) { console.error('[whatsapp] upload:', up.error.message); return }
    await admin.from('wa_messages').update({ media_path: path, mime: type }).eq('id', msgId)
  } catch (e) {
    console.error('[whatsapp] midia:', e)
  }
}

// Fora do horario de atendimento: responde uma vez (a cada X horas) com o aviso configurado
async function respostaAutomatica(admin: any, convId: string, waId: string): Promise<boolean> {
  try {
    const st = await admin.from('wa_settings').select('value').eq('key', 'hours').maybeSingle()
    const h = normalizar(st.data?.value)
    if (!h.away_enabled || !h.away_message.trim()) return false
    // Chat de recuperacao atende todos os dias, 24h: o aviso de horario e so do suporte (alunos)
    const cvAway = await admin.from('wa_conversations').select('connection_id').eq('id', convId).maybeSingle()
    if ((cvAway.data as any)?.connection_id) return false
    // Com a agenda do assistente ligada (ex.: 8h as 20h), "fora do horario" e fora dessa janela; senao vale o horario da equipe
    const ag = await estadoAgendaIA(admin)
    const aberto = ag.agendaAtiva ? ag.dentro : abertoAgora(h)
    if (aberto) return false
    const since = new Date(Date.now() - h.cooldown_hours * 3600000).toISOString()
    // So o proprio aviso conta (ordem do Breno, 15/12/2026): quem conversou com o Junior durante o dia e escreve depois do fim do horario
    // tambem recebe o aviso de que a mensagem ficou guardada (o Junior responde quando abrir)
    const prev = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('direction', 'out').eq('type', 'text').is('sent_by', null).is('flow_id', null).eq('body', h.away_message).gte('created_at', since).limit(1)
    if (prev.data && prev.data.length > 0) return false
    // Trava no banco: se duas mensagens chegam juntas (ex.: foto + texto), so a primeira envia o aviso
    const claim = await admin.from('wa_conversations').update({ last_away_at: new Date().toISOString() }).eq('id', convId).or('last_away_at.is.null,last_away_at.lt.' + since).select('id')
    if (claim.error || !claim.data || claim.data.length === 0) return false
    const r = await postMessage({ messaging_product: 'whatsapp', to: waId, type: 'text', text: { body: h.away_message } })
    if (!r.ok) {
      console.error('[whatsapp] resposta automatica:', JSON.stringify(r.data?.error || r.data))
      await admin.from('wa_conversations').update({ last_away_at: null }).eq('id', convId)
      return false
    }
    const now = new Date().toISOString()
    await admin.from('wa_messages').insert({ conversation_id: convId, wa_message_id: r.data?.messages?.[0]?.id || null, direction: 'out', type: 'text', body: h.away_message, status: 'sent', sent_by: null, created_at: now })
    await admin.from('wa_conversations').update({ last_message_at: now, last_text: '🤖 ' + h.away_message.slice(0, 120) }).eq('id', convId)
    return true
  } catch (e) {
    console.error('[whatsapp] resposta automatica:', e)
    return false
  }
}

// Fluxos criados na aba Fluxos: o primeiro que combinar responde (uma resposta automatica por mensagem)
async function fluxosPersonalizados(admin: any, convId: string, waId: string, texto: string, nomeContato: string | null): Promise<void> {
  try {
    const fl = await admin.from('wa_flows').select('*').eq('enabled', true).order('created_at', { ascending: true }).limit(50)
    const lista: any[] = fl.data || []
    if (lista.length === 0) return
    const st = await admin.from('wa_settings').select('value').eq('key', 'hours').maybeSingle()
    const ag = await estadoAgendaIA(admin)
    const aberto = ag.agendaAtiva ? ag.dentro : abertoAgora(normalizar(st.data?.value))
    const cnt = await admin.from('wa_messages').select('id', { count: 'exact', head: true }).eq('conversation_id', convId).eq('direction', 'in')
    const primeira = (cnt.count || 0) <= 1
    for (const f of lista) {
      if (f.when_hours === 'dentro' && !aberto) continue
      if (f.when_hours === 'fora' && aberto) continue
      if (f.trigger === 'primeira' && !primeira) continue
      if (f.trigger === 'palavra' && !casaPalavra(texto, f.keywords || [], f.match)) continue
      if (f.trigger !== 'primeira') {
        const since = new Date(Date.now() - (Number(f.cooldown_hours) || 12) * 3600000).toISOString()
        const prev = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('flow_id', f.id).gte('created_at', since).limit(1)
        if (prev.data && prev.data.length > 0) continue
      }
      const corpo = aplicaNome(String(f.message || ''), primeiroNome(nomeContato))
      if (!corpo.trim()) continue
      const r = await postMessage({ messaging_product: 'whatsapp', to: waId, type: 'text', text: { body: corpo } })
      if (!r.ok) { console.error('[whatsapp] fluxo ' + f.name + ':', JSON.stringify(r.data?.error || r.data)); return }
      const now = new Date().toISOString()
      await admin.from('wa_messages').insert({ conversation_id: convId, wa_message_id: r.data?.messages?.[0]?.id || null, direction: 'out', type: 'text', body: corpo, status: 'sent', sent_by: null, flow_id: f.id, created_at: now })
      await admin.from('wa_conversations').update({ last_message_at: now, last_text: '🤖 ' + corpo.slice(0, 120) }).eq('id', convId)
      return
    }
  } catch (e) {
    console.error('[whatsapp] fluxos:', e)
  }
}

export async function POST(req: NextRequest) {
  const cfg = waConfig()
  const raw = await req.text()
  // Sem o segredo do app configurado a mensagem NUNCA e aceita (antes, sem ele, qualquer pessoa podia simular uma mensagem)
  if (!cfg.appSecret) {
    console.error('[whatsapp] WHATSAPP_APP_SECRET nao configurado: mensagem recusada')
    return new NextResponse('Webhook nao configurado', { status: 500 })
  }
  if (!validSignature(raw, req.headers.get('x-hub-signature-256'), cfg.appSecret)) {
    return new NextResponse('Assinatura invalida', { status: 401 })
  }
  try {
    const body = JSON.parse(raw)
    const admin = adminClient()
    for (const entry of body.entry || []) {
      for (const ch of entry.changes || []) {
        const v = ch.value
        if (!v) continue
        // Outro numero (ex.: Recuperacao): so acompanha entregue/lido/falha dos fluxos automaticos.
        // As mensagens recebidas nele NAO entram no atendimento do suporte.
        if (cfg.phoneId && v.metadata?.phone_number_id && String(v.metadata.phone_number_id) !== cfg.phoneId) {
          const cn = await admin.from('wa_connections').select('id, active').eq('phone_number_id', String(v.metadata.phone_number_id)).maybeSingle()
          const connId: string | null = cn.data && (cn.data as any).active ? String((cn.data as any).id) : null
          // Respostas das pessoas ao numero de Recuperacao entram no "Chat de recuperacao" (sem respostas automaticas)
          if (connId) {
            for (const m of v.messages || []) {
              if (m.type === 'reaction') { await gravarReacao(admin, m); continue }
              const d = describe(m)
              if (!d) continue
              const name = (v.contacts || []).find(function(c: any) { return c.wa_id === m.from })?.profile?.name || null
              const ts = new Date(Number(m.timestamp) * 1000)
              const r = await admin.rpc('wa_ingest_canal', {
                p_wa_id: String(m.from), p_name: name, p_wa_msg_id: String(m.id), p_type: d.type, p_body: d.body, p_preview: d.preview,
                p_media_id: d.mediaId, p_mime: d.mime, p_ts: isNaN(ts.getTime()) ? new Date().toISOString() : ts.toISOString(), p_connection: connId,
              })
              if (r.error) { console.error('[whatsapp] ingest recuperacao:', r.error.message); continue }
              const out = r.data as any
              if (d.mediaId && out?.message_id) await saveMedia(admin, out.conversation_id, out.message_id, d.mediaId, d.mime)
              if (m.context?.id && out?.message_id) await admin.from('wa_messages').update({ reply_to_wa_id: String(m.context.id) }).eq('id', out.message_id)
              // Assistente de IA: so responde se o admin ligou nesta conversa
              if (out?.conversation_id && out?.message_id) {
                // A mensagem do disparo que a pessoa recebeu aparece na conversa (mesmo com o assistente desligado)
                await registrarDisparoNaConversa(admin, out.conversation_id, String(m.from))
                // Foi para o Breno: o fluxo que ainda ia mandar mensagem para ela tambem para (nada e enviado, e o Junior nao volta sozinho)
                if (await reembolsoParaBreno(admin, d, out.conversation_id)) { await pararFluxosPorAtendente(admin, { waId: String(m.from), connectionId: connId }); continue }
                // Fluxo do construtor iniciado por palavra: ele responde (o assistente nao responde esta mensagem)
                const iniciou = await tratarMensagemSequencias(admin, { convId: out.conversation_id, waId: String(m.from), msgId: String(m.id), tipo: d.type, texto: d.type === 'text' && !ehNaoMostra(d.body) ? String(d.body || '') : '', legenda: d.type === 'image' ? String(d.body || '') : '', nome: name, connectionId: connId })
                if (!iniciou) await tratarIA(admin, out.conversation_id, String(m.from), out.message_id, d.type, name)
              }
            }
          }
          for (const s of v.statuses || []) {
            const id = String(s.id || '')
            const st = String(s.status || '')
            if (!id) continue
            const agora = new Date().toISOString()
            // Disparos em massa enviados por este numero: acompanha entregue / lido / falha de cada pessoa
            if (st === 'delivered') await admin.from('wa_broadcast_recipients').update({ status: 'delivered' }).eq('wa_message_id', id).eq('status', 'sent')
            else if (st === 'read') await admin.from('wa_broadcast_recipients').update({ status: 'read' }).eq('wa_message_id', id).in('status', ['sent', 'delivered'])
            else if (st === 'failed') { const eb = s.errors?.[0]; await admin.from('wa_broadcast_recipients').update({ status: 'failed', error: String(eb?.error_data?.details || eb?.message || eb?.title || 'Falha no envio').slice(0, 300) }).eq('wa_message_id', id).in('status', ['sent', 'delivered']) }
            if (st === 'sent') await admin.from('wa_auto_sends').update({ status: 'sent', updated_at: agora }).eq('wa_message_id', id).in('status', ['sent'])
            else if (st === 'delivered') await admin.from('wa_auto_sends').update({ status: 'delivered', updated_at: agora }).eq('wa_message_id', id).eq('status', 'sent')
            else if (st === 'read') await admin.from('wa_auto_sends').update({ status: 'read', updated_at: agora }).eq('wa_message_id', id).in('status', ['sent', 'delivered'])
            else if (st === 'failed') {
              const e0 = s.errors?.[0]
              await admin.from('wa_auto_sends').update({ status: 'failed', error: String(e0?.error_data?.details || e0?.message || e0?.title || 'Falha no envio').slice(0, 300), updated_at: agora }).eq('wa_message_id', id).in('status', ['sent', 'delivered'])
            }
            // Fluxos do construtor: entregue / lido / falha de cada envio
            if (st === 'delivered') await admin.from('wa_seq_sends').update({ status: 'delivered', updated_at: agora }).eq('wa_message_id', id).eq('status', 'sent')
            else if (st === 'read') await admin.from('wa_seq_sends').update({ status: 'read', updated_at: agora }).eq('wa_message_id', id).in('status', ['sent', 'delivered'])
            else if (st === 'failed') { const e2 = s.errors?.[0]; await admin.from('wa_seq_sends').update({ status: 'failed', error: String(e2?.error_data?.details || e2?.message || e2?.title || 'Falha no envio').slice(0, 300), updated_at: agora }).eq('wa_message_id', id).in('status', ['sent', 'delivered']) }
            // Mesmo status no historico da conversa (tracinhos do chat de recuperacao)
            if (st === 'delivered') await admin.from('wa_messages').update({ status: 'delivered' }).eq('wa_message_id', id).in('status', ['sending', 'sent'])
            else if (st === 'read') await admin.from('wa_messages').update({ status: 'read' }).eq('wa_message_id', id).in('status', ['sending', 'sent', 'delivered'])
            else if (st === 'failed') { const e1 = s.errors?.[0]; await admin.from('wa_messages').update({ status: 'failed', error: String(e1?.error_data?.details || e1?.message || e1?.title || 'Falha no envio').slice(0, 300) }).eq('wa_message_id', id) }
          }
          continue
        }

        for (const m of v.messages || []) {
          if (m.type === 'reaction') { await gravarReacao(admin, m); continue }
          const d = describe(m)
          if (!d) continue
          const name = (v.contacts || []).find(function(c: any) { return c.wa_id === m.from })?.profile?.name || null
          const ts = new Date(Number(m.timestamp) * 1000)
          const r = await admin.rpc('wa_ingest', {
            p_wa_id: String(m.from), p_name: name, p_wa_msg_id: String(m.id), p_type: d.type, p_body: d.body, p_preview: d.preview,
            p_media_id: d.mediaId, p_mime: d.mime, p_ts: isNaN(ts.getTime()) ? new Date().toISOString() : ts.toISOString(),
          })
          if (r.error) { console.error('[whatsapp] ingest:', r.error.message); continue }
          const out = r.data as any
          if (d.mediaId && out?.message_id) await saveMedia(admin, out.conversation_id, out.message_id, d.mediaId, d.mime)
          if (m.context?.id && out?.message_id) await admin.from('wa_messages').update({ reply_to_wa_id: String(m.context.id) }).eq('id', out.message_id)
          // So responde sozinho a mensagem nova (nao a reenvios da Meta)
          if (out?.conversation_id && out?.message_id) {
            // Assistente de IA ligado pelo admin nesta conversa: ele responde e substitui o aviso de horario e os fluxos
            await registrarDisparoNaConversa(admin, out.conversation_id, String(m.from))
            if (await reembolsoParaBreno(admin, d, out.conversation_id)) continue
            const iaLigada = await tratarIA(admin, out.conversation_id, String(m.from), out.message_id, d.type, name)
            const respondeu = iaLigada ? true : await respostaAutomatica(admin, out.conversation_id, String(m.from))
            if (!respondeu) await fluxosPersonalizados(admin, out.conversation_id, String(m.from), d.type === 'text' && !ehNaoMostra(d.body) ? String(d.body || '') : '', name)
          }
        }

        for (const s of v.statuses || []) {
          const id = String(s.id || '')
          if (!id) continue
          const st = String(s.status || '')
          // Disparos em massa: acompanha entregue / lido / falha de cada pessoa
          if (st === 'delivered') await admin.from('wa_broadcast_recipients').update({ status: 'delivered' }).eq('wa_message_id', id).eq('status', 'sent')
          else if (st === 'read') await admin.from('wa_broadcast_recipients').update({ status: 'read' }).eq('wa_message_id', id).in('status', ['sent', 'delivered'])
          else if (st === 'failed') {
            const e0 = s.errors?.[0]
            await admin.from('wa_broadcast_recipients').update({ status: 'failed', error: String(e0?.error_data?.details || e0?.message || e0?.title || 'Falha no envio').slice(0, 300) }).eq('wa_message_id', id).in('status', ['sent', 'delivered'])
          }
          if (st === 'sent') await admin.from('wa_messages').update({ status: 'sent' }).eq('wa_message_id', id).in('status', ['sending'])
          else if (st === 'delivered') await admin.from('wa_messages').update({ status: 'delivered' }).eq('wa_message_id', id).in('status', ['sending', 'sent'])
          else if (st === 'read') await admin.from('wa_messages').update({ status: 'read' }).eq('wa_message_id', id).in('status', ['sending', 'sent', 'delivered'])
          else if (st === 'failed') {
            const e = s.errors?.[0]
            await admin.from('wa_messages').update({ status: 'failed', error: String(e?.error_data?.details || e?.message || e?.title || 'Falha no envio').slice(0, 300) }).eq('wa_message_id', id)
          }
        }
      }
    }
  } catch (e) {
    // Sempre responde 200 para a Meta nao ficar reenviando o mesmo aviso
    console.error('[whatsapp] webhook:', e)
  }
  return NextResponse.json({ ok: true })
}
