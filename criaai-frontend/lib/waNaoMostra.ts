// Mensagens que o WhatsApp NAO entrega para o nosso sistema (caso de 26/12/2026: a pessoa mandou a chave Pix e apareceu
// "[Tipo de mensagem não suportado: unsupported]"). A Meta so avisa que chegou "algo" (type = unsupported, codigo 131051) e as vezes
// diz o tipo (unsupported.type); o conteudo nunca vem, entao nao da para recuperar.
// Quase sempre esse aviso vem junto com varias fotos mandadas de uma vez: as fotos chegam normal e o aviso sobra (nao e mensagem perdida).
// Referencia: developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/unsupported

const INICIO = '⚠️ Mensagem que o WhatsApp não mostra aqui'
const INICIO_ANTIGO = '[Tipo de mensagem não suportado'
const PEDIDO = 'Peça para a pessoa escrever em texto ou mandar um print.'

export const PREVIA_NAO_MOSTRA = '⚠️ Mensagem que não aparece aqui'

const NOMES: Record<string, string> = {
  edit: 'a pessoa editou uma mensagem',
  poll_creation: 'enquete',
  poll_update: 'voto em enquete',
  group_invite: 'convite de grupo',
  gif: 'GIF',
  pin: 'a pessoa fixou uma mensagem',
  keep_in_chat: 'a pessoa guardou uma mensagem',
  reaction: 'reação com emoji',
}
// Nao sao mensagens novas: sozinhas, nao pedem resposta
const SEM_RESPOSTA = ['edit', 'poll_update', 'pin', 'keep_in_chat', 'reaction']

// Texto que fica guardado na conversa (aparece no painel do Atendimento)
export function textoNaoMostra(m: any): string {
  const t = String(m?.type || '')
  const sub = String((t === 'unsupported' ? m?.unsupported?.type : t) || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40)
  const cod = String(m?.errors?.[0]?.code || '').replace(/\D/g, '').slice(0, 8)
  const detalhe = NOMES[sub] || (sub ? 'tipo ' + sub : cod ? 'código ' + cod : '')
  return INICIO + (detalhe ? ' (' + detalhe + ')' : '') + '. ' + PEDIDO
}

export function ehNaoMostra(body: any): boolean {
  const b = String(body || '')
  return b.indexOf(INICIO) === 0 || b.indexOf(INICIO_ANTIGO) === 0
}

// As mensagens antigas ficaram guardadas com o texto tecnico: no painel aparecem com o texto novo
export function corpoVisivel(body: any): string {
  const b = String(body || '')
  return b.indexOf(INICIO_ANTIGO) === 0 ? INICIO + '. ' + PEDIDO : b
}

// Edicao, reacao, mensagem fixada...: nao e pergunta nem pedido
export function dispensaResposta(body: any): boolean {
  const b = String(body || '')
  return b.indexOf(INICIO) === 0 && SEM_RESPOSTA.some(function(k) { return b.indexOf('(' + NOMES[k] + ')') > 0 })
}

type Linha = { direction?: string; type?: string; body?: string | null; created_at?: string }

// O aviso que sobra quando a pessoa manda varias fotos/videos de uma vez (2 ou mais, de 6 segundos antes a 20 depois)
export function sobraDeFotos(linhas: Linha[], m: Linha): boolean {
  if (m.direction !== 'in' || !ehNaoMostra(m.body)) return false
  const t = new Date(String(m.created_at)).getTime()
  return linhas.filter(function(x) {
    if (x.direction !== 'in' || (x.type !== 'image' && x.type !== 'video')) return false
    const d = new Date(String(x.created_at)).getTime() - t
    return d >= -6000 && d <= 20000
  }).length >= 2
}

// Painel: tira os avisos que sobraram das fotos (as fotos estao logo ao lado)
export function semSobras<T extends Linha>(linhas: T[]): T[] {
  return linhas.some(function(m) { return ehNaoMostra(m.body) }) ? linhas.filter(function(m) { return !sobraDeFotos(linhas, m) }) : linhas
}

// O que o Junior e o fiscal leem no lugar do aviso (o texto do painel e para a equipe, nao e fala da pessoa)
export const PARA_IA_FOTOS = '[fotos enviadas juntas]'
export const PARA_IA_PERDIDA = '[mensagem que nao apareceu aqui]'
export const AVISO_IA_PERDIDA = '[AVISO DO SISTEMA, nao e fala da pessoa: a ultima mensagem dela NAO apareceu aqui, porque o WhatsApp nao mostra esse tipo de mensagem. Nao invente o que era e nao diga que deu erro. Responda primeiro ao que ela escreveu antes. Depois, em uma frase, peca que ela escreva de novo em texto o que mandou por ultimo.]'
export function paraIA<T extends Linha>(linhas: T[]): T[] {
  if (!linhas.some(function(m) { return m.direction === 'in' && ehNaoMostra(m.body) })) return linhas
  return linhas.map(function(m) { return m.direction === 'in' && ehNaoMostra(m.body) ? { ...m, body: sobraDeFotos(linhas, m) ? PARA_IA_FOTOS : PARA_IA_PERDIDA } : m })
}

// Resposta pronta do Junior quando so chegou a mensagem que nao aparece
export const PEDE_TEXTO = 'Sua última mensagem não apareceu aqui para mim 😅 Pode escrever de novo, em texto?'
export const PEDE_PRINT = 'Ainda não consegui ver. Pode me mandar um print (foto da tela)?'

// O que o Junior faz com a ultima mensagem, que nao aparece:
//  'normal'  = ela escreveu ou mandou outra coisa antes, ainda sem resposta: responde isso e pede para reenviar
//  'calado'  = a equipe esta conversando com ela, ou foi so uma edicao/reacao
//  'texto' / 'print' = pede para escrever de novo (na segunda vez, um print); 'equipe' = ja pediu duas vezes
export function oQueFazer(linhas: (Linha & { sent_by?: string | null })[], ultima: Linha, agora: number): 'normal' | 'calado' | 'texto' | 'print' | 'equipe' {
  let pendente = false
  for (let i = linhas.length - 1; i >= 0; i--) {
    const m = linhas[i]
    if (m.type === 'system') continue
    if (m.direction === 'out') break
    if (!ehNaoMostra(m.body)) { pendente = true; break }
  }
  if (pendente) return 'normal'
  if (dispensaResposta(ultima.body)) return 'calado'
  const recente = function(m: Linha, horas: number): boolean { return agora - new Date(String(m.created_at)).getTime() < horas * 3600000 }
  if (linhas.some(function(m) { return m.direction === 'out' && m.type !== 'system' && !!m.sent_by && recente(m, 2) })) return 'calado'
  const pediu = function(t: string): boolean { return linhas.some(function(m) { return m.direction === 'out' && String(m.body || '').indexOf(t) >= 0 && recente(m, 24) }) }
  if (pediu(PEDE_PRINT)) return 'equipe'
  return pediu(PEDE_TEXTO) ? 'print' : 'texto'
}
