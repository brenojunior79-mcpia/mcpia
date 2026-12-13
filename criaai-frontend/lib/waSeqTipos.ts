// Construtor visual de fluxos do WhatsApp: tipos e funcoes usados pela tela e pelo servidor (sem codigo de servidor aqui)
import type { Metodo } from '@/lib/waAutoTipos'

export type Unidade = 'segundos' | 'minutos' | 'horas' | 'dias'
export type ParamModelo = { mode: 'nome' | 'produto' | 'link' | 'texto'; value: string }

// Posicao do bloco no quadro (so visual: o motor ignora)
export type Pos = { x: number; y: number }

// Itens de um bloco "Mensagens" (varias mensagens no mesmo bloco, uma depois da outra)
export type ItemMsg =
  | { id: string; tipo: 'texto'; texto: string }
  | { id: string; tipo: 'audio'; path: string; mime: string; nome: string }
  | { id: string; tipo: 'imagem'; path: string; mime: string; nome: string; legenda: string }
  | { id: string; tipo: 'video'; path: string; mime: string; nome: string; legenda: string }
  | { id: string; tipo: 'documento'; path: string; mime: string; nome: string; legenda: string }
  | { id: string; tipo: 'pausa'; segundos: number }

export const MAX_ITENS = 20
export const MAX_PAUSA_S = 600

export type PassoSeq = (
  | { id: string; tipo: 'atraso'; valor: number; unidade: Unidade }
  | { id: string; tipo: 'resposta'; valor: number; unidade: Unidade; aoExpirar: 'continuar' | 'encerrar' }
  | { id: string; tipo: 'ia' }
  | { id: string; tipo: 'texto'; texto: string }
  | { id: string; tipo: 'audio'; path: string; mime: string; nome: string }
  | { id: string; tipo: 'imagem'; path: string; mime: string; nome: string; legenda: string }
  | { id: string; tipo: 'video'; path: string; mime: string; nome: string; legenda: string }
  | { id: string; tipo: 'documento'; path: string; mime: string; nome: string; legenda: string }
  | { id: string; tipo: 'mensagens'; itens: ItemMsg[] }
  | { id: string; tipo: 'modelo'; template: string; language: string; params: ParamModelo[] }
) & { pos?: Pos }

export type GatilhoSeq = (
  | { tipo: 'palavra'; palavras: string[]; match: 'contem' | 'igual' }
  | { tipo: 'evento'; evento: string; eventos?: string[]; metodo?: Metodo; produto?: string }
) & { pos?: Pos }

export function lePos(p: any): Pos | undefined {
  if (!p || typeof p !== 'object') return undefined
  const x = Math.round(Number(p.x)), y = Math.round(Number(p.y))
  if (!isFinite(x) || !isFinite(y)) return undefined
  return { x: Math.max(-5000, Math.min(20000, x)), y: Math.max(-5000, Math.min(20000, y)) }
}

// Bloco que envia algo para a pessoa (entre dois desses o motor faz uma pausa natural)
export function ehEnvio(p: { tipo: string } | undefined): boolean {
  return !!p && p.tipo !== 'atraso' && p.tipo !== 'resposta' && p.tipo !== 'ia'
}

export type Sequencia = {
  id?: string
  name: string
  enabled: boolean
  connection_id: string | null
  trigger: GatilhoSeq
  steps: PassoSeq[]
  cancel_on_purchase: boolean
}

export const VAZIA_SEQ: Sequencia = {
  name: 'Novo fluxo', enabled: false, connection_id: null,
  trigger: { tipo: 'palavra', palavras: [], match: 'contem' }, steps: [], cancel_on_purchase: true,
}

const MULT: Record<Unidade, number> = { segundos: 1, minutos: 60, horas: 3600, dias: 86400 }
export const MAX_ATRASO_S = 30 * 86400

export function segundosDoAtraso(p: { valor: number; unidade: Unidade }): number {
  return Math.round(Number(p.valor) * (MULT[p.unidade] || 60))
}

export function textoAtraso(p: { valor: number; unidade: Unidade }): string {
  const v = Number(p.valor) || 0
  const u = p.unidade === 'segundos' ? 'segundo(s)' : p.unidade === 'minutos' ? 'minuto(s)' : p.unidade === 'horas' ? 'hora(s)' : 'dia(s)'
  return 'Aguarde ' + v + ' ' + u + ' e depois continue'
}

export function novoId(): string {
  return 'p' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3)
}

export const ROTULO_TIPO: Record<PassoSeq['tipo'], string> = {
  atraso: 'Atraso inteligente', resposta: 'Depois que a pessoa responder', ia: 'Transferir para a IA', texto: 'Mensagem de texto', audio: 'Mensagem de áudio', imagem: 'Mensagem com imagem', video: 'Mensagem com vídeo', documento: 'Documento', mensagens: 'Várias mensagens', modelo: 'Modelo aprovado da Meta',
}

// O motor roda uma lista simples: cada item de um bloco "Mensagens" vira um passo proprio (a pausa vira um atraso em segundos).
// O id de cada passo e o id do item, para os numeros de enviado/lido de cada mensagem.
export function expandirPassos(steps: PassoSeq[]): PassoSeq[] {
  const out: PassoSeq[] = []
  for (const s of steps || []) {
    if (!s || s.tipo !== 'mensagens') { if (s) out.push(s); continue }
    for (const it of (Array.isArray(s.itens) ? s.itens : [])) {
      if (it.tipo === 'pausa') out.push({ id: it.id, tipo: 'atraso', valor: Math.max(1, Math.round(Number(it.segundos) || 1)), unidade: 'segundos' })
      else out.push({ ...(it as any) })
    }
  }
  return out
}

// Quantos passos da lista simples existem ate o fim do bloco i (inclusive). Serve para casar step_index do motor com o bloco da tela.
export function fimExpandido(steps: PassoSeq[], i: number): number {
  let n = 0
  for (let k = 0; k <= i && k < steps.length; k++) {
    const s = steps[k]
    n += s && s.tipo === 'mensagens' ? (Array.isArray(s.itens) ? s.itens.length : 0) : 1
  }
  return n
}
