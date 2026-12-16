// Fluxos de uma conversa, no topo do chat do Atendimento (so admin): em qual fluxo a pessoa esta, cancelar esse fluxo
// e disparar um fluxo ligado do mesmo numero. Vale para os fluxos em blocos (wa_sequencias), que so rodam no numero de
// Recuperacao. O disparo pelo painel grava event_type 'manual' (nao conta como Pix gerado para o desconto) e pula a
// espera do comeco do fluxo, que existe para dar tempo de pagar depois do evento da Hubla.
import { primeiroNome } from '@/lib/waBroadcast'
import { ehEnvio, expandirPassos, type PassoSeq } from '@/lib/waSeqTipos'

const JANELA_MS = 24 * 3600 * 1000
// Igual ao motor (retomarPorResposta em lib/waSeq.ts): quem esperava resposta ha mais de 48 horas ja saiu do fluxo na pratica,
// porque a resposta que chegar agora encerra o fluxo sem mandar nada. Aqui ele nao aparece como "no fluxo".
const MAX_ESPERA_MS = 48 * 3600 * 1000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ConvFluxo = { id: string; wa_id: string; name: string | null; connection_id: string | null; last_inbound_at: string | null }
export type FluxoDisparavel = { id: string; nome: string; comeca: 'modelo' | 'mensagem' | 'nada' }
export type FluxoAtivo = {
  id: string; seq_id: string; nome: string; enviados: number; total: number
  aguardando: boolean; proximo: string | null; proxima: 'mensagem' | 'ia' | 'resposta' | 'fim'
}
export type EstadoFluxos = { fluxos: FluxoDisparavel[]; ativos: FluxoAtivo[]; janela: boolean }

export function ehUuid(s: string): boolean { return UUID.test(String(s || '')) }

// O mesmo numero com e sem o 9 (o WhatsApp as vezes manda sem)
export function variantesWa(wa: string): string[] {
  const m = String(wa || '').match(/^55(\d{2})(9?)(\d{8})$/)
  return m ? [wa, '55' + m[1] + (m[2] ? '' : '9') + m[3]] : [wa]
}

// A pessoa falou com a gente nas ultimas 24 horas (fora disso o WhatsApp so aceita modelo aprovado)
export function janelaAberta(c: { last_inbound_at: string | null }, agora?: number): boolean {
  if (!c.last_inbound_at) return false
  return (agora || Date.now()) - new Date(c.last_inbound_at).getTime() < JANELA_MS
}

// Com o que o fluxo comeca (o primeiro envio)
export function comecaCom(steps: PassoSeq[]): 'modelo' | 'mensagem' | 'nada' {
  const p = expandirPassos(steps).find(ehEnvio)
  return !p ? 'nada' : p.tipo === 'modelo' ? 'modelo' : 'mensagem'
}

// Disparo pelo painel: comeca na hora, pulando as esperas do comeco do fluxo
export function passoInicialManual(steps: PassoSeq[]): number {
  const exp = expandirPassos(steps)
  let i = 0
  while (i < exp.length && exp[i].tipo === 'atraso') i++
  return i
}

// O que o fluxo faz depois (o motor ja deixou step_index apontando para o proximo passo)
export function proximaAcao(steps: PassoSeq[], stepIndex: number): FluxoAtivo['proxima'] {
  const exp = expandirPassos(steps)
  let k = Math.max(0, Number(stepIndex) || 0)
  while (k < exp.length && exp[k].tipo === 'atraso') k++
  if (k >= exp.length) return 'fim'
  const t = exp[k].tipo
  return t === 'ia' ? 'ia' : t === 'resposta' ? 'resposta' : 'mensagem'
}

export function esperaVencida(run: { data?: any; updated_at?: string | null }, agora?: number): boolean {
  if (!run || !run.data || run.data.aguarda_resposta !== true || !run.updated_at) return false
  return (agora || Date.now()) - new Date(run.updated_at).getTime() > MAX_ESPERA_MS
}

function passosDe(s: any): PassoSeq[] { return s && Array.isArray(s.steps) ? s.steps : [] }

export async function estadoFluxos(admin: any, c: ConvFluxo): Promise<EstadoFluxos> {
  const out: EstadoFluxos = { fluxos: [], ativos: [], janela: janelaAberta(c) }
  if (!c.connection_id) return out
  const sq = await admin.from('wa_sequencias').select('id, name, enabled, steps').eq('connection_id', c.connection_id).order('name', { ascending: true }).limit(100)
  const seqs: any[] = sq.data || []
  if (seqs.length === 0) return out
  const porId: Record<string, any> = {}
  for (const s of seqs) porId[s.id] = s
  out.fluxos = seqs.filter(function(s) { return s.enabled === true }).map(function(s) {
    return { id: s.id, nome: String(s.name || 'Fluxo'), comeca: comecaCom(passosDe(s)) }
  })
  const r = await admin.from('wa_seq_runs').select('id, seq_id, step_index, next_run_at, data, updated_at')
    .in('seq_id', Object.keys(porId)).in('wa_id', variantesWa(c.wa_id)).eq('status', 'ativo').eq('is_test', false)
    .order('created_at', { ascending: false }).limit(10)
  const runs: any[] = (r.data || []).filter(function(x: any) { return !esperaVencida(x) })
  if (runs.length === 0) return out
  const env = await admin.from('wa_seq_sends').select('run_id, status').in('run_id', runs.map(function(x) { return x.id })).limit(1000)
  const enviados: Record<string, number> = {}
  for (const e of (env.data || []) as any[]) { if (e.status !== 'failed') enviados[e.run_id] = (enviados[e.run_id] || 0) + 1 }
  out.ativos = runs.map(function(x) {
    const steps = passosDe(porId[x.seq_id])
    const total = expandirPassos(steps).filter(ehEnvio).length
    return {
      id: x.id, seq_id: x.seq_id, nome: String((porId[x.seq_id] && porId[x.seq_id].name) || 'Fluxo'),
      enviados: Math.min(enviados[x.id] || 0, total), total,
      aguardando: !!(x.data && x.data.aguarda_resposta === true), proximo: x.next_run_at || null,
      proxima: proximaAcao(steps, x.step_index),
    }
  })
  return out
}

// Para o fluxo (ou todos, sem runId) desta pessoa neste numero. Devolve quantos pararam.
export async function cancelarFluxo(admin: any, c: ConvFluxo, runId: string): Promise<number> {
  if (!c.connection_id || (runId && !ehUuid(runId))) return 0
  const sq = await admin.from('wa_sequencias').select('id').eq('connection_id', c.connection_id).limit(100)
  const ids: string[] = (sq.data || []).map(function(x: any) { return x.id })
  if (ids.length === 0) return 0
  let q = admin.from('wa_seq_runs').update({ status: 'cancelado', error: 'Parado pelo atendente no painel.', claimed_at: null, updated_at: new Date().toISOString() })
    .in('seq_id', ids).in('wa_id', variantesWa(c.wa_id)).eq('status', 'ativo').eq('is_test', false)
  if (runId) q = q.eq('id', runId)
  const u = await q.select('id')
  return (u.data || []).length
}

export async function dispararFluxo(admin: any, c: ConvFluxo, seqId: string): Promise<{ ok: true } | { ok: false; status: number; erro: string }> {
  if (!c.connection_id) return { ok: false, status: 400, erro: 'Os fluxos só funcionam nas conversas do número de Recuperação.' }
  if (!ehUuid(seqId)) return { ok: false, status: 400, erro: 'Escolha um fluxo.' }
  const s = await admin.from('wa_sequencias').select('id, name, enabled, steps, connection_id').eq('id', seqId).maybeSingle()
  const sq: any = s.data
  if (!sq || sq.connection_id !== c.connection_id) return { ok: false, status: 404, erro: 'Esse fluxo não é deste número.' }
  if (sq.enabled !== true) return { ok: false, status: 400, erro: 'Esse fluxo está desligado. Ligue ele na aba Fluxos antes de disparar.' }
  const steps = passosDe(sq)
  const comeca = comecaCom(steps)
  if (comeca === 'nada') return { ok: false, status: 400, erro: 'Esse fluxo não tem mensagem para mandar.' }
  if (comeca === 'mensagem' && !janelaAberta(c)) return { ok: false, status: 400, erro: 'Essa pessoa não escreve há mais de 24 horas. O WhatsApp só deixa mandar um modelo aprovado, e esse fluxo começa com mensagem comum.' }
  const ja = await admin.from('wa_seq_runs').select('id, data, updated_at').eq('seq_id', sq.id).in('wa_id', variantesWa(c.wa_id)).eq('status', 'ativo').eq('is_test', false).limit(20)
  const antigos: any[] = ja.data || []
  if (antigos.some(function(x) { return !esperaVencida(x) })) return { ok: false, status: 409, erro: 'Essa pessoa já está nesse fluxo.' }
  // A volta antiga desse fluxo (esperando resposta ha mais de 48 horas) fecha antes, para nao ficar duas
  if (antigos.length > 0) {
    await admin.from('wa_seq_runs').update({ status: 'concluido', error: 'Esperou a resposta por mais de 48 horas; o fluxo foi disparado de novo pelo painel.', claimed_at: null, updated_at: new Date().toISOString() })
      .in('id', antigos.map(function(x) { return x.id })).eq('status', 'ativo')
  }
  const ins = await admin.from('wa_seq_runs').insert({
    seq_id: sq.id, dedupe_key: 'manual:' + c.id + ':' + Date.now(), conversation_id: c.id, wa_id: c.wa_id, email: null,
    name: primeiroNome(c.name) || null, event_type: 'manual', data: {}, step_index: passoInicialManual(steps),
    next_run_at: new Date().toISOString(), status: 'ativo', is_test: false,
  })
  if (ins.error) { console.error('[wa-seq] disparar pelo painel:', ins.error.message); return { ok: false, status: 500, erro: 'Não foi possível disparar o fluxo. Tente de novo.' } }
  return { ok: true }
}
