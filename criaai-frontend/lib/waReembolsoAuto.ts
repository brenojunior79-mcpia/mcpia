// Ordem do Breno (14/12/2026): toda vez que a pessoa falar de reembolso no WhatsApp, o sistema manda sozinho
// a resposta rapida "REEMBOLSO" (prints de depoimento e mensagem para motivar a continuar). So isso: nenhum outro texto.
// Vale nos dois numeros, com ou sem o assistente ligado. Manda no maximo uma vez a cada 7 dias por conversa.
// Ordem do Breno (16/12/2026): vale tambem para quem comprou 2 vezes e para quem quer cancelar o plano mensal de IA, e depois de
// mandar a conversa vai para o Breno (passarPedidoParaBreno).
import { GRAPH, postMessage, phoneIdDaConversa, waConfig } from '@/lib/whatsapp'
import { classificar } from '@/lib/waMedia'
import { itensDaLinha, type ItemRapida } from '@/lib/waRapidas'
import { avisoDoPedido, ehAvisoDePedido, type MotivoPedido } from '@/lib/juniorReembolso'

export const MARCA_REEMBOLSO_AUTO = 'Mensagens de reembolso enviadas automaticamente (resposta rápida "REEMBOLSO").'
const INTERVALO_MS = 7 * 24 * 3600 * 1000
const MAX_PAUSAS_S = 60 // soma maxima das pausas (a funcao do servidor tem tempo limitado)

function esperar(ms: number) { return new Promise(function(ok) { setTimeout(ok, ms) }) }

// O botao "REEMBOLSO" do chat da conversa; se esse chat nao tiver, usa o da Recuperacao
async function botaoReembolso(admin: any, canal: 'suporte' | 'recuperacao'): Promise<any | null> {
  for (const c of canal === 'suporte' ? ['suporte', 'recuperacao'] : ['recuperacao']) {
    const r = await admin.from('wa_respostas_rapidas').select('titulo, texto, video_path, video_mime, video_nome, arquivos').eq('canal', c).ilike('titulo', 'reembolso').order('ordem', { ascending: true }).limit(1).maybeSingle()
    if (r.data) return r.data
  }
  return null
}

// Trava contra repeticao: grava a nota na conversa e so segue quem gravou primeiro nos ultimos 7 dias
async function reservar(admin: any, convId: string): Promise<boolean> {
  const desde = new Date(Date.now() - INTERVALO_MS).toISOString()
  const ja = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('type', 'system').eq('body', MARCA_REEMBOLSO_AUTO).gte('created_at', desde).limit(1)
  if (ja.data && ja.data.length) return false
  const ins = await admin.from('wa_messages').insert({ conversation_id: convId, direction: 'out', type: 'system', body: MARCA_REEMBOLSO_AUTO, status: 'sent', sent_by: null, created_at: new Date().toISOString() }).select('id').single()
  if (ins.error || !ins.data) return false
  const meu = String((ins.data as any).id)
  const todos = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('type', 'system').eq('body', MARCA_REEMBOLSO_AUTO).gte('created_at', desde).order('created_at', { ascending: true }).order('id', { ascending: true }).limit(1)
  if (todos.data && todos.data.length && String(todos.data[0].id) !== meu) {
    await admin.from('wa_messages').delete().eq('id', meu)
    return false
  }
  return true
}

async function registrar(admin: any, convId: string, waMsgId: string | null, tipo: string, corpo: string | null, extra: any) {
  const agora = new Date().toISOString()
  await admin.from('wa_messages').insert({ conversation_id: convId, wa_message_id: waMsgId, direction: 'out', type: tipo, body: corpo, status: 'sent', sent_by: null, created_at: agora, ...extra })
  await admin.from('wa_conversations').update({ last_message_at: agora, last_text: '🤖 ' + (corpo || (tipo === 'image' ? '🖼️ Imagem' : tipo === 'video' ? '🎬 Vídeo' : tipo === 'audio' ? '🎤 Áudio' : '📄 Documento')).slice(0, 120) }).eq('id', convId)
}

async function enviarArquivo(admin: any, convId: string, waId: string, phoneId: string, it: Extract<ItemRapida, { path: string }>): Promise<boolean> {
  const ext = (String(it.path).split('.').pop() || 'bin').replace(/[^a-zA-Z0-9]/g, '').slice(0, 5) || 'bin'
  const destino = 'out/' + convId + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext
  const cp = await admin.storage.from('wa-media').copy(it.path, destino)
  if (cp.error) { console.error('[wa-reembolso-auto] copia do arquivo falhou'); return false }
  const cl = classificar(it.mime)
  if ('erro' in cl) return false
  const dl = await admin.storage.from('wa-media').download(destino)
  if (dl.error || !dl.data || dl.data.size > cl.max) return false
  const cfg = waConfig()
  const filename = String(it.nome || 'arquivo').replace(/[^\w.\- ()À-ſ]/g, '_').slice(0, 100)
  const fd = new FormData()
  fd.append('messaging_product', 'whatsapp')
  fd.append('type', cl.mime)
  fd.append('file', dl.data.slice(0, dl.data.size, cl.mime), filename)
  const res = await fetch(GRAPH + '/' + phoneId + '/media', { method: 'POST', headers: { Authorization: 'Bearer ' + cfg.token }, body: fd })
  const up: any = await res.json().catch(function() { return null })
  if (!res.ok || !up?.id) { console.error('[wa-reembolso-auto] upload:', JSON.stringify(up?.error?.message || 'erro')); return false }
  const obj: any = { id: up.id }
  if (cl.kind === 'document') obj.filename = filename
  const env = await postMessage({ messaging_product: 'whatsapp', to: waId, type: cl.kind, [cl.kind]: obj }, phoneId)
  if (!env.ok) { console.error('[wa-reembolso-auto] envio:', JSON.stringify(env.data?.error?.message || 'erro')); return false }
  await registrar(admin, convId, env.data?.messages?.[0]?.id || null, cl.kind, null, { media_path: destino, mime: cl.mime })
  return true
}

// A conversa vai para o Breno (ordem do Breno, 16/12/2026): assistente desligado nela, conversa com a equipe e atribuida a ele
// (se ninguem pegou), respostas do Junior que ainda nao sairam canceladas e uma nota dizendo o caso (reembolso, comprou 2 vezes
// ou cancelar o plano), uma vez so depois da ultima resposta da equipe. Vale tambem com o assistente desligado na conversa.
// Sem aviso no celular (ordem do Breno, 10/12/2026): ele confere quando entrar no Atendimento.
export async function passarPedidoParaBreno(admin: any, convId: string, motivo: MotivoPedido): Promise<void> {
  const agoraIso = new Date().toISOString()
  try { await admin.from('wa_ia_fila').update({ estado: 'cancelado', erro: 'reembolso', finalizado_em: agoraIso }).eq('conversation_id', convId).eq('estado', 'pendente') } catch (e) { /* segue */ }
  try {
    const ult = await admin.from('wa_messages').select('type, body, direction, sent_by').eq('conversation_id', convId).order('created_at', { ascending: false }).limit(80)
    let jaTem = false
    for (const m of ((ult.data || []) as any[])) {
      if (m.type === 'system') { if (ehAvisoDePedido(String(m.body || ''))) { jaTem = true; break } continue }
      if (m.direction === 'out' && m.sent_by) break
    }
    if (!jaTem) await admin.from('wa_messages').insert({ conversation_id: convId, direction: 'out', type: 'system', body: avisoDoPedido(motivo), status: 'sent', sent_by: null, created_at: agoraIso })
    const upd: any = { ia_ativa: false, ia_humano: true }
    const atual = await admin.from('wa_conversations').select('assigned_to').eq('id', convId).maybeSingle()
    if (atual.data && !(atual.data as any).assigned_to) {
      const dono = await admin.from('profiles').select('id').eq('is_admin', true).order('created_at', { ascending: true }).limit(1).maybeSingle()
      if (dono.data?.id) upd.assigned_to = (dono.data as any).id
    }
    await admin.from('wa_conversations').update(upd).eq('id', convId)
  } catch (e) { console.error('[wa-reembolso] nao deu para passar a conversa') }
}

// Envia os blocos do botao "REEMBOLSO" na ordem. Devolve true se mandou alguma coisa.
export async function enviarReembolsoAutomatico(admin: any, p: { convId: string; waId: string; connectionId: string | null; nome?: string | null }): Promise<boolean> {
  try {
    const botao = await botaoReembolso(admin, p.connectionId ? 'recuperacao' : 'suporte')
    if (!botao) return false
    const itens = itensDaLinha(botao)
    if (!itens.some(function(i) { return i.tipo !== 'pausa' })) return false
    if (!(await reservar(admin, p.convId))) return false
    const phoneId = await phoneIdDaConversa(admin, p.connectionId)
    if (!phoneId) return false
    const primeiro = String(p.nome || '').trim().split(/\s+/)[0] || ''
    let pausas = 0
    let enviou = false
    for (const it of itens) {
      if (it.tipo === 'pausa') {
        const s = Math.max(0, Math.min(it.s, MAX_PAUSAS_S - pausas))
        pausas += s
        if (s > 0) await esperar(s * 1000)
        continue
      }
      if (it.tipo === 'texto') {
        const texto = it.texto.split('{{nome}}').join(primeiro).replace(/\s+([,.!?])/g, '$1').trim()
        if (!texto) continue
        const r = await postMessage({ messaging_product: 'whatsapp', to: p.waId, type: 'text', text: { body: texto } }, phoneId)
        if (!r.ok) { console.error('[wa-reembolso-auto] texto:', JSON.stringify(r.data?.error?.message || 'erro')); break }
        await registrar(admin, p.convId, r.data?.messages?.[0]?.id || null, 'text', texto, {})
        enviou = true
      } else {
        if (await enviarArquivo(admin, p.convId, p.waId, phoneId, it as any)) enviou = true
      }
    }
    return enviou
  } catch (e) {
    console.error('[wa-reembolso-auto] erro geral')
    return false
  }
}
