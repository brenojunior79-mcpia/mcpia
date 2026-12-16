// Horario de atendimento: configuracao e conta de "esta aberto agora?"
export type Dia = { on: boolean; start: string; end: string }
export type Horario = {
  away_enabled: boolean
  away_message: string
  cooldown_hours: number
  tz: string
  days: Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', Dia>
}
export const DIAS: { k: keyof Horario['days']; nome: string }[] = [
  { k: 'mon', nome: 'Segunda' }, { k: 'tue', nome: 'Terça' }, { k: 'wed', nome: 'Quarta' }, { k: 'thu', nome: 'Quinta' },
  { k: 'fri', nome: 'Sexta' }, { k: 'sat', nome: 'Sábado' }, { k: 'sun', nome: 'Domingo' },
]

export const PADRAO: Horario = {
  away_enabled: false,
  away_message: 'Olá! 👋 Nosso atendimento funciona de segunda a sexta, das 9h às 18h. Deixe sua mensagem aqui que responderemos assim que voltarmos. 🙏',
  cooldown_hours: 12,
  tz: 'America/Sao_Paulo',
  days: {
    mon: { on: true, start: '09:00', end: '18:00' }, tue: { on: true, start: '09:00', end: '18:00' }, wed: { on: true, start: '09:00', end: '18:00' },
    thu: { on: true, start: '09:00', end: '18:00' }, fri: { on: true, start: '09:00', end: '18:00' },
    sat: { on: false, start: '09:00', end: '13:00' }, sun: { on: false, start: '09:00', end: '13:00' },
  },
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

// Aceita qualquer coisa vinda do banco/tela e devolve uma configuracao valida
export function normalizar(input: any): Horario {
  const base: Horario = JSON.parse(JSON.stringify(PADRAO))
  if (!input || typeof input !== 'object') return base
  base.away_enabled = input.away_enabled === true
  if (typeof input.away_message === 'string') base.away_message = input.away_message.trim().slice(0, 1000)
  const c = Number(input.cooldown_hours)
  if (c >= 1 && c <= 72) base.cooldown_hours = Math.round(c)
  for (const d of DIAS) {
    const x = input.days && input.days[d.k]
    if (!x) continue
    base.days[d.k] = {
      on: x.on === true,
      start: HHMM.test(String(x.start)) ? String(x.start) : base.days[d.k].start,
      end: HHMM.test(String(x.end)) ? String(x.end) : base.days[d.k].end,
    }
  }
  return base
}

export function agoraNoFuso(tz: string, d: Date = new Date()): { dia: keyof Horario['days']; hm: string } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d)
  const wd = (parts.find(function(p) { return p.type === 'weekday' })?.value || 'Mon').slice(0, 3).toLowerCase() as keyof Horario['days']
  let h = parts.find(function(p) { return p.type === 'hour' })?.value || '00'
  if (h === '24') h = '00'
  const m = parts.find(function(p) { return p.type === 'minute' })?.value || '00'
  return { dia: wd, hm: h.padStart(2, '0') + ':' + m.padStart(2, '0') }
}

export function abertoAgora(h: Horario, d: Date = new Date()): boolean {
  const n = agoraNoFuso(h.tz, d)
  const dia = h.days[n.dia]
  return !!dia && dia.on && n.hm >= dia.start && n.hm < dia.end
}

// Horario por extenso para o Junior falar. Ex.: "segunda a sexta, das 9h às 18h; sábado, das 9h às 13h; domingo, sem atendimento"
function horaCurta(hm: string): string {
  const p = String(hm || '').split(':')
  return String(Number(p[0] || 0)) + 'h' + (p[1] && p[1] !== '00' ? p[1] : '')
}
export function horarioPorExtenso(h: Horario): string {
  const grupos: { dias: string[]; txt: string }[] = []
  for (const d of DIAS) {
    const x = h.days[d.k]
    const txt = x && x.on ? 'das ' + horaCurta(x.start) + ' às ' + horaCurta(x.end) : 'sem atendimento'
    const ult = grupos[grupos.length - 1]
    if (ult && ult.txt === txt) ult.dias.push(d.nome.toLowerCase()); else grupos.push({ dias: [d.nome.toLowerCase()], txt })
  }
  return grupos.map(function(g) { return (g.dias.length > 2 ? g.dias[0] + ' a ' + g.dias[g.dias.length - 1] : g.dias.join(' e ')) + ', ' + g.txt }).join('; ')
}

// Quando o atendimento abre de novo, por extenso: "hoje às 9h", "amanhã às 9h", "na segunda-feira às 9h", "no sábado às 9h"
export function proximaAbertura(h: Horario, d: Date = new Date()): string {
  const n = agoraNoFuso(h.tz, d)
  const i = Math.max(0, DIAS.findIndex(function(x) { return x.k === n.dia }))
  for (let k = 0; k <= 7; k++) {
    const dd = DIAS[(i + k) % 7]
    const x = h.days[dd.k]
    if (!x || !x.on) continue
    if (k === 0 && n.hm >= x.start) continue // hoje ja abriu
    const hora = horaCurta(x.start)
    if (k === 0) return 'hoje às ' + hora
    if (k === 1) return 'amanhã às ' + hora
    const nome = dd.nome.toLowerCase()
    return (dd.k === 'sat' || dd.k === 'sun' ? 'no ' + nome : 'na ' + nome + '-feira') + ' às ' + hora
  }
  return 'no próximo horário de atendimento'
}

// Linha do prompt do Junior (WhatsApp e chat do site) com o horario do WhatsApp configurado no painel,
// o mesmo do aviso automatico de fora do horario. Assim o que o Junior fala sempre bate com o painel.
// canal 'recuperacao': o numero de vendas responde 24 horas (ordem do Breno, 15/12/2026)
export async function linhaHorarioAtendimento(admin: any, canal: 'suporte' | 'recuperacao' = 'suporte'): Promise<string> {
  try {
    const st = await admin.from('wa_settings').select('value').eq('key', 'hours').maybeSingle()
    if (st.error) return ''
    const h = normalizar((st.data as any)?.value)
    const titulo = '# HORARIO DE ATENDIMENTO DO WHATSAPP (configurado no painel; vale mais que qualquer outro horario escrito na base)\n'
    if (canal === 'recuperacao') return titulo + 'Este WhatsApp (vendas) responde 24 horas, todos os dias. Suporte dos alunos no WhatsApp: ' + horarioPorExtenso(h) + ' (horario de Brasilia). Chat da plataforma (icone "Suporte 24H" no cantinho da tela): 24 horas, todos os dias. Use isso so para informar o horario, se perguntarem.'
    return titulo +
      'WhatsApp: ' + horarioPorExtenso(h) + ' (horario de Brasilia). Chat da plataforma (icone "Suporte 24H" no cantinho da tela): 24 horas, todos os dias. Use isso so para informar o horario, se perguntarem.'
  } catch (e) {
    return ''
  }
}
