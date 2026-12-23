// "Cerebro" do Junior: gera a resposta com a OpenAI (gpt-4o-mini), que e a principal.
// Se a OpenAI falhar (sem credito, fora do ar), o Claude Haiku (Anthropic) responde de reserva.
// Se as DUAS falharem, o Breno recebe um aviso no celular (no maximo um a cada 2 horas) para conferir os creditos.
import Anthropic from '@anthropic-ai/sdk'
import { createClient as createAdmin } from '@supabase/supabase-js'
import { avisarAdminUmaVez } from '@/lib/pushAdmin'

export const MODELO_JUNIOR = 'claude-haiku-5-5'

// Mensagem no formato que o codigo do Junior ja usa (o mesmo da OpenAI):
// content = texto, ou lista com {type:'text', text} e {type:'image_url', image_url:{url:'data:image/png;base64,...'}}
export type MsgJunior = { role: 'user' | 'assistant'; content: any }

export type RespostaJunior = { ok: boolean; texto: string; status: number; motivo: string; via: 'claude' | 'openai' }

let cliente: Anthropic | null = null
// Ordem do Breno: a OpenAI e a principal (18/11/2026) e o Claude fica de RESERVA (20/11/2026): so responde quando a OpenAI falhar
// (sem credito, fora do ar). Para o Claude voltar a ser o principal, mude USAR_CLAUDE para true.
const USAR_CLAUDE = false

function claude(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null
  if (!cliente) cliente = new Anthropic({ maxRetries: 1 })
  return cliente
}

// Converte uma mensagem do formato da OpenAI para o formato do Claude
function paraClaude(m: MsgJunior): Anthropic.MessageParam {
  if (typeof m.content === 'string') return { role: m.role, content: m.content || '...' }
  const blocos: Anthropic.ContentBlockParam[] = []
  for (const p of (Array.isArray(m.content) ? m.content : [])) {
    if (p?.type === 'text' && String(p.text || '').trim()) blocos.push({ type: 'text', text: String(p.text) })
    else if (p?.type === 'image_url') {
      const url = String(p.image_url?.url || '')
      const mm = url.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/)
      if (mm) blocos.push({ type: 'image', source: { type: 'base64', media_type: (mm[1] === 'image/jpg' ? 'image/jpeg' : mm[1]) as 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif', data: mm[2] } })
    }
  }
  if (!blocos.length) blocos.push({ type: 'text', text: '...' })
  return { role: m.role, content: blocos }
}

// O Claude pede conversa alternando pessoa / Junior e comecando pela pessoa
function arrumar(msgs: MsgJunior[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = []
  for (const m of msgs) {
    const c = paraClaude(m)
    const ult = out[out.length - 1]
    if (ult && ult.role === c.role) {
      const a = typeof ult.content === 'string' ? [{ type: 'text', text: ult.content } as Anthropic.ContentBlockParam] : ult.content
      const b = typeof c.content === 'string' ? [{ type: 'text', text: c.content } as Anthropic.ContentBlockParam] : c.content
      ult.content = [...a, ...b]
    } else out.push(c)
  }
  if (out.length && out[0].role !== 'user') out.unshift({ role: 'user', content: '(inicio da conversa)' })
  return out
}

// Modelo da OpenAI. Em 15/12/2026 o Breno testou o GPT-6 Luna ('gpt-6-luna'), nao gostou e mandou voltar para o gpt-4o-mini.
// Atencao: a OpenAI desliga o gpt-4o-mini em 14/01/2027; antes disso, escolher outro modelo com o Breno.
export const MODELO_OPENAI: string = 'gpt-4o-mini'
// Entra sozinho se o modelo de cima falhar ou for desligado pela OpenAI
const MODELO_OPENAI_RESERVA: string = 'gpt-6-luna'
// Reserva de quem ja pede o gpt-6-luna (reescrita do fiscal)
const MODELO_OPENAI_RESERVA_2: string = 'gpt-6.1-terra'

async function viaOpenAI(system: string, msgs: MsgJunior[], maxTokens: number, temperatura: number, timeoutMs: number, modelo: string = MODELO_OPENAI): Promise<RespostaJunior> {
  const inicio = Date.now()
  const novo = await chamarOpenAI(modelo, system, msgs, maxTokens, temperatura, timeoutMs)
  if (novo.ok) return novo
  const reserva = modelo === MODELO_OPENAI_RESERVA ? MODELO_OPENAI_RESERVA_2 : MODELO_OPENAI_RESERVA
  // Sem credito ou fora do ar: o outro modelo da OpenAI tambem falharia (vai para o Claude de reserva)
  if (novo.status === 401 || novo.status === 429 || novo.status === 0 || novo.status >= 500) return novo
  console.error('[junior-ia] ' + modelo + ' falhou (' + novo.status + ' ' + novo.motivo.slice(0, 160) + '); usando ' + reserva)
  const resto = Math.max(5000, timeoutMs - (Date.now() - inicio))
  return chamarOpenAI(reserva, system, msgs, maxTokens, temperatura, resto)
}

async function chamarOpenAI(modelo: string, system: string, msgs: MsgJunior[], maxTokens: number, temperatura: number, timeoutMs: number): Promise<RespostaJunior> {
  try {
    // Modelos novos usam max_completion_tokens (com folga para o raciocinio interno; o tamanho da resposta e controlado pelo prompt)
    // e so aceitam a temperatura padrao
    const corpo: any = /^gpt-4/.test(modelo)
      ? { model: modelo, messages: [{ role: 'system', content: system }, ...msgs], max_tokens: maxTokens, temperature: temperatura }
      : { model: modelo, messages: [{ role: 'system', content: system }, ...msgs], max_completion_tokens: Math.max(maxTokens * 3, 2500) }
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(timeoutMs),
    })
    const j: any = await r.json().catch(function() { return null })
    const texto = String(j?.choices?.[0]?.message?.content || '').trim()
    // Respondeu mas sem texto (ex.: gastou tudo raciocinando): conta como falha "400" para tentar o modelo reserva
    if (r.ok && !texto) return { ok: false, texto: '', status: 400, motivo: 'sem texto (' + String(j?.choices?.[0]?.finish_reason || '') + ')', via: 'openai' }
    return { ok: r.ok && !!texto, texto, status: r.status, motivo: r.ok ? '' : JSON.stringify(j?.error || '').slice(0, 300), via: 'openai' }
  } catch (e: any) {
    return { ok: false, texto: '', status: 0, motivo: String(e?.message || e).slice(0, 200), via: 'openai' }
  }
}

async function viaClaude(system: string, msgs: MsgJunior[], maxTokens: number, timeoutMs: number): Promise<RespostaJunior | null> {
  const c = claude()
  if (!c) return null
  try {
    const resp = await c.messages.create({
      model: MODELO_JUNIOR,
      max_tokens: Math.max(maxTokens, 1500), // folga para o raciocinio interno; o tamanho da resposta e controlado pelo prompt
      system,
      messages: arrumar(msgs),
      output_config: { effort: 'low' },
    }, { timeout: timeoutMs })
    if (resp.stop_reason === 'refusal') { console.error('[junior-ia] Claude recusou'); return null }
    const texto = resp.content.map(function(b) { return b.type === 'text' ? b.text : '' }).join('').trim()
    if (texto) { console.log('[junior-ia] respondeu via Claude ' + MODELO_JUNIOR); return { ok: true, texto, status: 200, motivo: '', via: 'claude' } }
    console.error('[junior-ia] Claude sem texto (' + resp.stop_reason + ')')
  } catch (e: any) {
    const st = e instanceof Anthropic.APIError ? e.status : 0
    // So o tipo e a mensagem de erro da Anthropic (nunca o conteudo da conversa)
    const det = e instanceof Anthropic.APIError ? String((e as any).error?.error?.type || '') + ': ' + String((e as any).error?.error?.message || '').slice(0, 160) : ''
    console.error('[junior-ia] Claude falhou (' + st + ') ' + det)
  }
  return null
}

// variar = true quando a primeira resposta saiu repetida e queremos outras palavras
// modelo = outro modelo da OpenAI so para esta resposta (usado quando o fiscal reprova, lib/juniorRevisor.ts); se falhar, vale o de sempre
export async function responderJunior(p: { system: string; msgs: MsgJunior[]; maxTokens?: number; variar?: boolean; timeoutMs?: number; modelo?: string }): Promise<RespostaJunior> {
  const maxTokens = p.maxTokens || 800
  const timeoutMs = p.timeoutMs || 30000
  const temperatura = p.variar ? 0.7 : 0.2
  if (USAR_CLAUDE) {
    const c = await viaClaude(p.system, p.msgs, maxTokens, timeoutMs)
    if (c) return c
    return viaOpenAI(p.system, p.msgs, maxTokens, temperatura, timeoutMs)
  }
  // OpenAI principal; se falhar (ex.: sem credito), o Claude responde de reserva
  const o = await viaOpenAI(p.system, p.msgs, maxTokens, temperatura, timeoutMs, p.modelo || MODELO_OPENAI)
  if (o.ok) return o
  console.error('[junior-ia] OpenAI falhou (' + o.status + '); usando o Claude de reserva')
  const c = await viaClaude(p.system, p.msgs, maxTokens, timeoutMs)
  await avisarIAForaDoAr(o, !!c)
  return c || o
}

// Avisa o Breno no celular quando falta credito ou a IA cai (nao quando o problema e a mensagem, ex.: imagem com defeito):
//  - as DUAS falharam: os alunos ficam sem resposta (no maximo um aviso a cada 2 horas);
//  - so a OpenAI ficou sem credito: o Claude responde, mas os audios dos alunos nao sao entendidos (no maximo um a cada 6 horas).
async function avisarIAForaDoAr(o: RespostaJunior, claudeRespondeu: boolean): Promise<void> {
  try {
    const st = o.status
    if (!(st === 0 || st === 401 || st === 403 || st === 429 || st >= 500)) return
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return
    const semCredito = /insufficient_quota|credit|billing|quota/i.test(o.motivo)
    if (claudeRespondeu && !semCredito) return
    const admin: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    if (claudeRespondeu) {
      await avisarAdminUmaVez(admin, 'openai-sem-credito:' + Math.floor(Date.now() / (6 * 3600 * 1000)), {
        title: '⚠️ Acabou o crédito da OpenAI',
        body: 'O Júnior está respondendo pelo Claude (reserva), mas não entende os áudios dos alunos até você colocar crédito na OpenAI.',
        url: '/dashboard/atendimento',
      })
      return
    }
    const motivo = semCredito ? 'acabou o crédito' : st === 0 ? 'não responderam a tempo' : 'erro ' + st
    await avisarAdminUmaVez(admin, 'ia-fora:' + Math.floor(Date.now() / (2 * 3600 * 1000)), {
      title: '⚠️ O Júnior está sem IA agora',
      body: 'A OpenAI e o Claude não responderam (' + motivo + '). Os alunos estão ficando sem resposta: confira o crédito das duas contas.',
      url: '/dashboard/atendimento',
    })
  } catch (e) { /* o aviso e so conforto */ }
}
