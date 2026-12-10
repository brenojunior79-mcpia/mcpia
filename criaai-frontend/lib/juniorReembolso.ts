// Pedido de reembolso (ordem do Breno): o Junior NUNCA fala de reembolso. Nada de perguntar o motivo, tentar convencer,
// "anotei o seu pedido", prazo ou sugerir reembolso. Quem cuida e o Breno, pessoalmente: o sistema passa a conversa para ele.
// Vale para o WhatsApp (lib/waIA.ts) e para o chat do site (app/api/chat e o robo app/api/chat/auto/run).
// Aqui fica so a deteccao, sem depender da IA: o que a pessoa escreveu, o que o Junior ja respondeu e o que ele ia responder.

function semAcento(t: string): string {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

// O que a PESSOA escreve quando quer o dinheiro de volta (texto sem acento e em minusculas).
// Inclui erros comuns de digitacao/transcricao de audio ("rembolso", "reenbolso", "extorno") e o arrependimento da compra.
const REEMBOLSO_RE = new RegExp([
  're{1,2}[mn]?bo[lu]s',                                                    // reembolso, rembolso, reenbolso, reebolso, reembouso
  'e[sx]torn',                                                              // estorno, extorno
  'chargeback',
  'dinheiro\\s+de\\s+volta',
  '(devol\\w*|volta\\w*|restitu\\w*)\\s+(d[oa]s?\\s+)?(meu\\s+|o\\s+|a\\s+|o\\s+meu\\s+)?(dinheiro|valor|pagamento|compra)',
  'quero\\s+(o\\s+)?meu\\s+dinheiro',
  'cancel\\w*\\s+((a|as|o|os|minha|minhas|meu|meus|essa|esta|esse|este|sua)\\s+){0,2}(compra|cobranca|pagamento|mentoria|curso|inscricao|matricula|pedido)',
  'cancel\\w*.{0,60}cartao|cartao.{0,60}cancel',
  '(?<!(nao|nunca|jamais)\\s+(me\\s+)?)arrepend(i|o|ido|ida|imento)\\b(?!\\s+(de\\s+|por\\s+)?nao\\b)', // "me arrependi da compra" (mas nao "nao me arrependi")
  'desist\\w*\\s+(d[aoe]\\s+|da\\s+minha\\s+|do\\s+meu\\s+)?(compra|curso|mentoria|inscricao)',
  'nao\\s+quero\\s+mais\\s+(a\\s+|o\\s+)?(mentoria|curso|compra|produto)',
  '(usar|acionar|pedir)\\s+(a\\s+)?garantia',
  'procon',
  '(denunc|reclam|abr|registr|coloc|bot|expo|vou\\s+no|vou\\s+pro)\\w*.{0,40}reclame\\s+aqui',  // ameaca; "fiz uma pesquisa no Reclame Aqui" (lead com duvida) nao conta
].join('|'))

export function falouEmReembolso(texto: string): boolean {
  return REEMBOLSO_RE.test(semAcento(texto))
}

// Marca que o Junior escreve quando percebe um pedido de reembolso que o sistema nao pegou (ex.: "quero meu repouso" no audio).
// Ela nunca chega na pessoa: o sistema passa a conversa para o Breno.
export const MARCA_REEMBOLSO = '[[REEMBOLSO]]'

// O Junior esta CUIDANDO de um pedido (anotar, registrar, perguntar o motivo, encaminhar, processar...): isso ele nunca faz
const CUIDANDO_DE_PEDIDO = /anot\w*|registr\w*|o\s+que\s+aconteceu|motivo\s+d[oa]|(prosseguir|seguir)\s+com\s+o\s+(seu\s+)?(pedido|reembols)|pedido\s+de\s+(reembols|estorn|devolu)|seu\s+reembols|encaminh\w*|processa(r|do|da|mento)/

// O que o JUNIOR escreveu (ou ia escrever) sobre reembolso:
//  'nada'   = nao falou de reembolso;
//  'citou'  = falou de reembolso/garantia por conta propria (ex.: "pode ser mais pratico solicitar o reembolso"): essas frases saem;
//  'pedido' = usou a marca [[REEMBOLSO]] ou esta cuidando de um pedido: a resposta nao sai e a conversa vai para o Breno.
// aceitaGarantia: so para quem AINDA NAO comprou (lead do WhatsApp). Ai a propaganda da garantia ("a mentoria tem garantia de 7 dias,
// se nao gostar pode pedir o reembolso") pode, desde que nao seja cuidar de um pedido.
export function reembolsoNaResposta(texto: string, aceitaGarantia: boolean = false): 'nada' | 'citou' | 'pedido' {
  const t = semAcento(texto)
  if (t.indexOf('[[reembolso') >= 0) return 'pedido'
  const falou = REEMBOLSO_RE.test(t) || /cancelamento\s+da\s+(sua\s+)?(compra|mentoria)|garantia\s+de\s+(7|sete)\s+dias/.test(t)
  if (!falou) return 'nada'
  if (CUIDANDO_DE_PEDIDO.test(t)) return 'pedido'
  if (aceitaGarantia && /garantia/.test(t)) return 'nada'
  return 'citou'
}

export function assistenteFalouDeReembolso(texto: string, aceitaGarantia: boolean = false): boolean {
  return reembolsoNaResposta(texto, aceitaGarantia) !== 'nada'
}

// Tira da resposta as frases que falam de reembolso, garantia ou dinheiro de volta (o resto da resposta continua igual)
export function tirarFrasesDeReembolso(texto: string): string {
  return String(texto || '').split('\n').map(function(linha) {
    return linha.split(/(?<=[.!?])\s+/).filter(function(f) {
      const t = semAcento(f)
      return !(REEMBOLSO_RE.test(t) || /garantia|reembols|estorn|devolu\w*\s+(d[oa]\s+)?(seu\s+)?(dinheiro|valor)/.test(t))
    }).join(' ')
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

// Resposta da pessoa a pergunta "Cancelamento de que? Do plano mensal da plataforma ou da mentoria?": se for da compra, e reembolso
function respondeuQueECancelamentoDaCompra(texto: string): boolean {
  const t = semAcento(texto)
  const ambos = /\b(os\s+dois|dos\s+dois|ambos|ambas)\b|\btudo\b(?!\s+(bem|certo|ok|tranquilo|resolvido))/.test(t)
  if (/\b(plano|assinatura|mensal|mensalidade|starter|premium|plataforma)\b/.test(t)) return ambos
  return ambos || /\b(mentoria|curso|compra|black|express|produto|inscricao)\b/.test(t)
}

export const JANELA_REEMBOLSO_MS = 72 * 3600 * 1000

// Uma fala da conversa, ja traduzida de cada canal:
// pessoa = aluno/lead; junior = resposta do assistente; equipe = resposta de gente (Breno/equipe); aviso = nota interna do sistema
export type FalaConversa = { quem: 'pessoa' | 'junior' | 'equipe' | 'aviso'; texto: string; em: string | number | Date }

// A conversa esta num pedido de reembolso? Olha so o trecho recente: depois da ultima resposta da equipe (o que veio antes o Breno
// ja cuidou), depois de quando o assistente foi religado nela (desde) e das ultimas 72 horas.
// Conta: a pessoa falar em reembolso, o Junior ja ter falado de reembolso (conversa antiga em andamento), o aviso de reembolso
// ja estar na conversa, ou a pessoa responder "da mentoria" a pergunta "Cancelamento de que?".
export function conversaDeReembolso(falas: FalaConversa[], opts?: { desde?: number | null; aceitaGarantia?: boolean }): boolean {
  const limite = Math.max(Date.now() - JANELA_REEMBOLSO_MS, (opts && opts.desde) || 0)
  const aceitaGarantia = !!(opts && opts.aceitaGarantia)
  let pessoaDepois: string[] = [] // falas da pessoa logo depois da resposta do Junior que esta sendo olhada
  for (let i = falas.length - 1; i >= 0; i--) {
    const f = falas[i]
    const quando = new Date(f.em as any).getTime()
    if (quando && quando < limite) break
    if (f.quem === 'equipe') break
    const texto = String(f.texto || '')
    if (f.quem === 'aviso') { if (texto === AVISO_REEMBOLSO) return true; continue }
    if (f.quem === 'pessoa') {
      if (falouEmReembolso(texto)) return true
      pessoaDepois.push(texto)
      continue
    }
    if (assistenteFalouDeReembolso(texto, aceitaGarantia)) return true
    if (/cancelamento\s+de\s+qu/.test(semAcento(texto)) && pessoaDepois.some(respondeuQueECancelamentoDaCompra)) return true
    pessoaDepois = []
  }
  return false
}

export const AVISO_REEMBOLSO = '💰 A pessoa falou em reembolso. O assistente não respondeu de propósito: responda você.'
