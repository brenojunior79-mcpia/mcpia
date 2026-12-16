// Pedido de reembolso (ordem do Breno): o Junior NUNCA fala de reembolso. Nada de perguntar o motivo, tentar convencer,
// "anotei o seu pedido", prazo ou sugerir reembolso. Quem cuida e o Breno, pessoalmente: o sistema passa a conversa para ele.
// Ordem do Breno (16/12/2026): vale igual para quem COMPROU 2 VEZES (cobranca em dobro) e para quem quer CANCELAR O PLANO MENSAL de IA.
// Nos tres casos o Junior so identifica: o sistema manda a resposta rapida "REEMBOLSO" e depois passa a conversa para o Breno
// (lib/waReembolsoAuto.ts), com uma nota dizendo qual e o caso. Nada de prazo, de confirmar reembolso ou cancelamento,
// de "anotei o seu pedido" nem de explicar como cancelar.
// Vale para o WhatsApp (lib/waIA.ts) e para o chat do site (app/api/chat e o robo app/api/chat/auto/run).
// Aqui fica so a deteccao, sem depender da IA: o que a pessoa escreveu, o que o Junior ja respondeu e o que ele ia responder.

function semAcento(t: string): string {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

export type MotivoPedido = 'reembolso' | 'compra_dupla' | 'cancelar_plano'

// Notas internas na conversa (a pessoa nao ve): dizem ao Breno qual e o caso.
export const AVISO_REEMBOLSO = '💰 A pessoa falou em reembolso. O assistente não respondeu de propósito: responda você.'
export const AVISO_COMPRA_DUPLA = '💰 A pessoa diz que comprou 2 vezes. O assistente não respondeu de propósito: responda você.'
export const AVISO_CANCELAR_PLANO = '💰 A pessoa quer cancelar o plano mensal de IA. O assistente não respondeu de propósito: responda você.'
const AVISOS: { motivo: MotivoPedido; texto: string }[] = [
  { motivo: 'reembolso', texto: AVISO_REEMBOLSO },
  { motivo: 'compra_dupla', texto: AVISO_COMPRA_DUPLA },
  { motivo: 'cancelar_plano', texto: AVISO_CANCELAR_PLANO },
]

export function avisoDoPedido(motivo: MotivoPedido): string {
  const a = AVISOS.find(function(x) { return x.motivo === motivo })
  return a ? a.texto : AVISO_REEMBOLSO
}

export function motivoDoAviso(texto: string): MotivoPedido | null {
  const a = AVISOS.find(function(x) { return x.texto === String(texto || '') })
  return a ? a.motivo : null
}

export function ehAvisoDePedido(texto: string): boolean {
  return motivoDoAviso(texto) !== null
}

// O que a PESSOA escreve quando quer o dinheiro de volta (texto sem acento e em minusculas).
// Inclui erros comuns de digitacao/transcricao de audio ("rembolso", "reenbolso", "extorno") e o arrependimento da compra.
const PARTES_REEMBOLSO = [
  're{1,2}[mn]?bo[lu]s',                                                    // reembolso, rembolso, reenbolso, reebolso, reembouso
  'e[sx]torn',                                                              // estorno, extorno
  'chargeback',
  'dinheiro\\s+de\\s+volta',
  '(devol\\w*|volta\\w*|restitu\\w*)\\s+(d[oa]s?\\s+)?(meu\\s+|o\\s+|a\\s+|o\\s+meu\\s+)?(dinheiro|valor|pagamento|compra)',
  'quero\\s+(o\\s+)?meu\\s+dinheiro',
  'cancel\\w*\\s+((a|as|o|os|minha|minhas|meu|meus|essa|esta|esse|este|sua)\\s+){0,2}(compra|cobranca|pagamento|mentoria|curso|inscricao|matricula|pedido)',
  '(?<!(nao|nunca|jamais)\\s+(me\\s+)?)arrepend(i|o|ido|ida|imento)\\b(?!\\s+(de\\s+|por\\s+)?nao\\b)', // "me arrependi da compra" (mas nao "nao me arrependi")
  'desist\\w*\\s+(d[aoe]\\s+|da\\s+minha\\s+|do\\s+meu\\s+)?(compra|curso|mentoria|inscricao)',
  'nao\\s+quero\\s+mais\\s+(a\\s+|o\\s+)?(mentoria|curso|compra|produto)',
  '(usar|acionar|pedir)\\s+(a\\s+)?garantia',
  'procon',
  '(denunc|reclam|abr|registr|coloc|bot|expo|vou\\s+no|vou\\s+pro)\\w*.{0,40}reclame\\s+aqui',  // ameaca; "fiz uma pesquisa no Reclame Aqui" (lead com duvida) nao conta
]
// "cancelar no cartao", "cancelamento no cartao", "cancelar a compra no cartao" (mas nao "cancelei aquele cartao", que e troca de cartao)
const CANCELA_NO_CARTAO = 'cancel\\w*\\s+((a|o)\\s+(compra|valor|cobranca|pagamento|assinatura)\\s+)?(no|do|pelo|na)\\s+(meu\\s+|minha\\s+)?cartao'
const REEMBOLSO_FORTE_RE = new RegExp(PARTES_REEMBOLSO.join('|'))
const REEMBOLSO_RE = new RegExp(PARTES_REEMBOLSO.concat([CANCELA_NO_CARTAO]).join('|'))

// COMPROU 2 VEZES / foi cobrado em dobro. So o que JA aconteceu: "vou ser cobrado em dobro se trocar de plano?" e duvida de troca de
// plano e nao conta; "paguei em 2 vezes" e parcelamento e tambem nao conta. As palavras do meio nao atravessam virgula nem outro verbo
// no passado ("comprei o curso e assisti duas vezes" nao conta).
const PAGOU = '(comprei|compramos|comprou|paguei|pagamos|pagou|assinei|assinou|fui\\s+cobrad[oa]|foi\\s+cobrad[oa]|fomos\\s+cobrad[oa]s|me\\s+cobraram|cobraram|cobrou|debitaram|debitou|descontaram|descontou)'
const MEIO = '(\\s+(?![a-z]*(ei|ou)\\b)[^\\s,.;!?]+){0,3}?'
const DUAS_VEZES = '(?<!\\bem\\s+)\\b(duas\\s+vezes|2\\s+vezes)\\b'
const CHEGOU = '(passou|passaram|caiu|cairam|veio|vieram|saiu|sairam|entrou|entraram)'
const FUTURO = '(?<!\\b(vai|vou|vao|sera|seria|teria|pode|posso|vai\\s+ter|vou\\s+ter|pode\\s+ter|vai\\s+vir|pode\\s+vir|nao\\s+quero)\\s+([a-z]+\\s+)?)'
const COMPRA_DUPLA_RE = new RegExp([
  '\\b' + PAGOU + '\\b' + MEIO + '\\s+' + DUAS_VEZES,
  '\\b' + PAGOU + '\\b' + MEIO + '\\s+(em\\s+dobro|dobrad[oa]|duplicad[oa]|em\\s+duplicidade|repetid[oa])\\b',
  '\\bfiz\\s+(a\\s+|o\\s+|um\\s+|uma\\s+|minha\\s+|meu\\s+)?(compra|pagamento|pix|assinatura)' + MEIO + '\\s+' + DUAS_VEZES,
  '\\b(cobranca|pagamento|compra|valor|pix|debito|desconto)s?\\b[^,.;!?]{0,40}?\\b' + CHEGOU + '\\s+([a-z]+\\s+){0,2}?' + DUAS_VEZES,
  '\\b' + CHEGOU + '\\s+([a-z]+\\s+){0,2}?' + DUAS_VEZES + '(\\s+[a-z]+){0,3}?\\s+(no|na|do|da|pelo|pela)\\s+(meu\\s+|minha\\s+)?(cartao|conta|fatura|pix|banco|extrato)\\b',
  FUTURO + '\\b(compra|cobranca|pagamento|debito|desconto|assinatura)s?\\s+([a-z]+\\s+){0,2}?(duplicad[oa]s?|em\\s+duplicidade|em\\s+dobro|dobrad[oa]s?|repetid[oa]s?)\\b',
  FUTURO + '\\b(duas|2)\\s+(cobrancas|debitos|descontos)\\b',
].join('|'))
// Comprou de novo o que ja tinha e quer desfazer ("comprei novamente, cancele por favor", "cancele essa compra, eu ja tinha a Estrutura")
const REPETIU_COMPRA_RE = /\b(comprei|paguei|assinei)\s+(de\s+novo|novamente|outra\s+vez)\b.{0,80}\b(cancel|reembols|estorn|devolv)|\b(cancel|reembols|estorn|devolv)\w*.{0,80}\b(comprei|paguei|assinei)\s+(de\s+novo|novamente|outra\s+vez)\b|\bcancel\w*.{0,80}\bja\s+(tinha|havia|tenho)\b|\bja\s+(tinha|havia|tenho)\b.{0,80}\bcancel/

// Quer CANCELAR O PLANO mensal de IA (Starter, Pro ou Premium). Nao contam: "nao quero cancelar", a duvida de antes de assinar
// ("posso cancelar quando quiser?", "tem fidelidade?"), plano de outra coisa (Hostinger, Canva, Kiwify, internet, anuncio...) e o
// plano que caiu sozinho ("meu plano foi cancelado", que e problema de acesso).
const NAO_QUER = '(?<!\\b(nao\\s+(quero|vou|pretendo|preciso|desejo|penso\\s+em|e\\s+pra|e\\s+para|precisa)|nunca|jamais|sem)\\s+)'
const CANCELAR_PLANO_RE = new RegExp([
  NAO_QUER + '\\bcancel(ar|a|e|o|em|amos|ei|amento)\\s+((a|as|o|os|minha|minhas|meu|meus|essa|esta|esse|este|sua|seu|do|da|de|no|na)\\s+){0,2}(plano|planos|assinatura|mensalidade)\\b',
  '\\b(voce|vc|ja)\\s+cancelou\\s+((o|a|meu|minha)\\s+){0,2}(plano|assinatura|mensalidade)\\b',
  '\\b(plano|assinatura|mensalidade)\\b((?!\\b(nao|nunca|jamais|sem)\\b)[^,.;!?]){0,30}?\\bcancel(ar|a|e|o|em|amos|amento)\\b',
  NAO_QUER + '\\b(parar|interromper|suspender|desativar|encerrar|sair\\s+d[oa])\\s+((a|o|minha|meu|essa|esse|com\\s+a|com\\s+o)\\s+)?(assinatura|plano|mensalidade)\\b',
  '\\bnao\\s+quero\\s+mais\\s+((o|a|meu|minha|esse|essa)\\s+)?(plano|assinatura|mensalidade|pagar\\s+((o|a)\\s+)?(plano|mensalidade|assinatura)|ser\\s+cobrad)',
].join('|'))
// Frase sobre outra coisa (Hostinger, Kiwify, Facebook, anuncio, internet...): "o Facebook me cobrou duas vezes" ou "cancelar a
// assinatura da Hostinger" nao e caso nosso. Se for, o Junior percebe pela conversa e usa a marca [[REEMBOLSO]].
const OUTRA_COISA = /\b(hostinger|hospedagem|canva|kiwify|cakto|kaiross|hotmart|eduzz|monetizze|netflix|spotify|deezer|globoplay|chatgpt|openai|capcut|wordpress|elementor|dominios?|google|facebook|face|instagram|insta|meta|gerenciador|operadora|internet|amazon|youtube|tiktok|academia|seguro|saude|anuncios?|campanhas?|conjuntos?|pixel|trafego)\b/
// Duvida de quem ainda vai assinar ("posso cancelar quando quiser?", "tem fidelidade?", "se eu assinar, da pra cancelar depois?")...
const SO_DUVIDA = /quando\s+quiser|a\s+qualquer\s+(hora|momento|tempo)|fidelidade|\bse\s+eu\s+(assinar|comprar|pagar|fizer|pegar)\b|antes\s+de\s+(assinar|comprar|pagar)|cancel\w*\s+(\w+\s+){0,3}depois\b/
// ...a nao ser que a pessoa diga que quer mesmo ("quero cancelar o plano, nao tem fidelidade ne?")
const QUER_MESMO = /\b(quero|queria|preciso|gostaria|desejo)\s+(\w+\s+)?cancel/

// Alguma frase bate com o padrao sem falar de outra coisa?
function algumaFrase(t: string, re: RegExp): boolean {
  return t.split(/[.!?\n]+/).some(function(f) { return re.test(f) && !OUTRA_COISA.test(f) })
}

function querCancelarPlano(t: string): boolean {
  if (SO_DUVIDA.test(t) && !QUER_MESMO.test(t)) return false // duvida antes de assinar nao e pedido (se for, o Junior usa a marca)
  return algumaFrase(t, CANCELAR_PLANO_RE)
}

// Cancelamento ja pedido ou tentado ("como esta o andamento do cancelamento?", "pedi o cancelamento antes dos 7 dias", "tentei cancelar")
const CANCELAMENTO_EM_ANDAMENTO_RE = /\b(pedi|solicitei|fiz|aguardo|aguardando|esperando)\s+(o\s+|a\s+|meu\s+|minha\s+)?cancelamento\b|\b(andamento|situacao|status)\s+d[oa]\s+(meu\s+|minha\s+)?cancelamento\b|\b(tentei|tentando|tento)\s+(o\s+)?cancel(ar|amento)\b/
// Comprou e quer cancelar, sem dizer o que ("ja tem 20 dias que eu comprei esse curso, quero cancelar")
const COMPROU_E_CANCELA_RE = new RegExp('\\b(comprei|paguei|adquiri)\\b.{0,100}' + NAO_QUER + '\\bcancel(ar|a|e|em|amento)\\b|' + NAO_QUER + '\\bcancel(ar|a|e|em|amento)\\b.{0,100}\\b(comprei|paguei|adquiri)\\b')

// Qual caso a PESSOA trouxe: comprou 2 vezes, reembolso da mentoria ou cancelar o plano mensal (null = nenhum dos tres)
export function motivoDoPedido(texto: string): MotivoPedido | null {
  const t = semAcento(texto)
  if (algumaFrase(t, COMPRA_DUPLA_RE) || (REPETIU_COMPRA_RE.test(t) && !OUTRA_COISA.test(t))) return 'compra_dupla'
  if (REEMBOLSO_FORTE_RE.test(t)) return 'reembolso'
  if (querCancelarPlano(t)) return 'cancelar_plano'
  if (algumaFrase(t, CANCELAMENTO_EM_ANDAMENTO_RE)) return 'reembolso'
  if (COMPROU_E_CANCELA_RE.test(t) && !OUTRA_COISA.test(t)) return 'reembolso'
  if (REEMBOLSO_RE.test(t)) return 'reembolso'
  return null
}

// A pessoa trouxe um dos tres casos (reembolso, comprou 2 vezes ou cancelar o plano mensal)?
export function falouEmReembolso(texto: string): boolean {
  return motivoDoPedido(texto) !== null
}

// Marca que o Junior escreve quando percebe um desses pedidos e o sistema nao pegou (ex.: "quero meu repouso" no audio).
// Ela nunca chega na pessoa: o sistema manda a resposta rapida e passa a conversa para o Breno.
export const MARCA_REEMBOLSO = '[[REEMBOLSO]]'

// O Junior esta CUIDANDO de um pedido (anotar, registrar, perguntar o motivo, encaminhar, processar...): isso ele nunca faz
const CUIDANDO_DE_PEDIDO = /anot\w*|registr\w*|o\s+que\s+aconteceu|motivo\s+d[oa]|(prosseguir|seguir)\s+com\s+o\s+(seu\s+)?(pedido|reembols)|pedido\s+de\s+(reembols|estorn|devolu)|seu\s+reembols|encaminh\w*|processa(r|do|da|mento)/

// O Junior cuidando de CANCELAMENTO DO PLANO (explicar como cancela, dizer que anotou ou que cancelou) ou de COMPRA EM DOBRO.
// "Voce pode cancelar quando quiser" (duvida de quem vai assinar) nao conta.
const JUNIOR_CANCELA_PLANO = /pedido\s+de\s+cancelamento|cancelamento\s+d[oa]\s+(seu\s+|sua\s+)?(plano|assinatura)|(para|pra)\s+cancelar\s+(o\s+|a\s+|seu\s+|sua\s+)?(plano|assinatura)|\bcancelar\s+assinatura\b|(vou|vamos|posso|consigo)\s+cancelar\s+(o\s+|a\s+|seu\s+|sua\s+)?(plano|assinatura)|\bcancelei\s+(o\s+|a\s+|seu\s+|sua\s+)?(plano|assinatura)/
const JUNIOR_COMPRA_DUPLA = /(cobranca|compra|pagamento)s?\s+(duplicad|em\s+duplicidade)|(foi|fui)\s+cobrad[oa]\s+(duas\s+vezes|2\s+vezes|em\s+dobro)|(comprou|pagou)\s+(duas|2)\s+vezes/

// O que o JUNIOR escreveu (ou ia escrever) sobre reembolso:
//  'nada'   = nao falou de reembolso;
//  'citou'  = falou de reembolso/garantia por conta propria (ex.: "pode ser mais pratico solicitar o reembolso"): essas frases saem;
//  'pedido' = usou a marca [[REEMBOLSO]], esta cuidando de um pedido de reembolso, do cancelamento do plano ou de compra em dobro:
//             a resposta nao sai e a conversa vai para o Breno.
// aceitaGarantia: so para quem AINDA NAO comprou (lead do WhatsApp). Ai a propaganda da garantia ("a mentoria tem garantia de 7 dias,
// se nao gostar pode pedir o reembolso") pode, desde que nao seja cuidar de um pedido.
export function reembolsoNaResposta(texto: string, aceitaGarantia: boolean = false): 'nada' | 'citou' | 'pedido' {
  const t = semAcento(texto)
  if (t.indexOf('[[reembolso') >= 0) return 'pedido'
  if (JUNIOR_CANCELA_PLANO.test(t) || JUNIOR_COMPRA_DUPLA.test(t)) return 'pedido'
  const falou = REEMBOLSO_RE.test(t) || /cancelamento\s+da\s+(sua\s+)?(compra|mentoria)|garantia\s+de\s+(7|sete)\s+dias/.test(t)
  if (!falou) return 'nada'
  if (CUIDANDO_DE_PEDIDO.test(t)) return 'pedido'
  if (aceitaGarantia && /garantia/.test(t)) return 'nada'
  return 'citou'
}

// Qual caso o Junior estava tratando na resposta (para a nota da conversa)
export function motivoNaResposta(texto: string): MotivoPedido {
  const t = semAcento(texto)
  if (JUNIOR_COMPRA_DUPLA.test(t)) return 'compra_dupla'
  if (JUNIOR_CANCELA_PLANO.test(t)) return 'cancelar_plano'
  return 'reembolso'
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

// Resposta da pessoa a pergunta antiga "Cancelamento de que? Do plano mensal da plataforma ou da mentoria?" (o Junior nao pergunta mais
// isso desde 16/12/2026, mas conversas daquela epoca ainda podem estar abertas)
function respondeuQueECancelamentoDaCompra(texto: string): boolean {
  const t = semAcento(texto)
  const ambos = /\b(os\s+dois|dos\s+dois|ambos|ambas)\b|\btudo\b(?!\s+(bem|certo|ok|tranquilo|resolvido))/.test(t)
  if (/\b(plano|assinatura|mensal|mensalidade|starter|premium|plataforma)\b/.test(t)) return ambos
  return ambos || /\b(mentoria|curso|compra|black|express|produto|inscricao)\b/.test(t)
}

function respondeuQueEOPlano(texto: string): boolean {
  return /\b(plano|assinatura|mensal|mensalidade|starter|premium|plataforma)\b/.test(semAcento(texto))
}

export const JANELA_REEMBOLSO_MS = 72 * 3600 * 1000

// Uma fala da conversa, ja traduzida de cada canal:
// pessoa = aluno/lead; junior = resposta do assistente; equipe = resposta de gente (Breno/equipe); aviso = nota interna do sistema
export type FalaConversa = { quem: 'pessoa' | 'junior' | 'equipe' | 'aviso'; texto: string; em: string | number | Date }

// A conversa esta num desses pedidos (reembolso, comprou 2 vezes ou cancelar o plano)? Devolve qual, ou null.
// Olha so o trecho recente: depois da ultima resposta da equipe (o que veio antes o Breno ja cuidou), depois de quando o assistente
// foi religado nela (desde) e das ultimas 72 horas.
// Conta: a pessoa trazer o caso, o Junior ja ter falado disso (conversa antiga em andamento), a nota do caso ja estar na conversa,
// ou a pessoa responder a pergunta antiga "Cancelamento de que?".
export function pedidoNaConversa(falas: FalaConversa[], opts?: { desde?: number | null; aceitaGarantia?: boolean }): MotivoPedido | null {
  const limite = Math.max(Date.now() - JANELA_REEMBOLSO_MS, (opts && opts.desde) || 0)
  const aceitaGarantia = !!(opts && opts.aceitaGarantia)
  let pessoaDepois: string[] = [] // falas da pessoa logo depois da resposta do Junior que esta sendo olhada
  for (let i = falas.length - 1; i >= 0; i--) {
    const f = falas[i]
    const quando = new Date(f.em as any).getTime()
    if (quando && quando < limite) break
    if (f.quem === 'equipe') break
    const texto = String(f.texto || '')
    if (f.quem === 'aviso') { const m = motivoDoAviso(texto); if (m) return m; continue }
    if (f.quem === 'pessoa') {
      const m = motivoDoPedido(texto)
      if (m) return m
      pessoaDepois.push(texto)
      continue
    }
    if (assistenteFalouDeReembolso(texto, aceitaGarantia)) return motivoNaResposta(texto)
    if (/cancelamento\s+de\s+qu/.test(semAcento(texto))) {
      if (pessoaDepois.some(respondeuQueECancelamentoDaCompra)) return 'reembolso'
      if (pessoaDepois.some(respondeuQueEOPlano)) return 'cancelar_plano'
    }
    pessoaDepois = []
  }
  return null
}

export function conversaDeReembolso(falas: FalaConversa[], opts?: { desde?: number | null; aceitaGarantia?: boolean }): boolean {
  return pedidoNaConversa(falas, opts) !== null
}
