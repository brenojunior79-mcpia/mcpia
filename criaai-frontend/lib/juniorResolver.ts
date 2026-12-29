// O JUNIOR NAO "ANOTA PEDIDO": ELE RESOLVE (ordem do Breno, 29/12/2026, caso Edmilson: "Nao tem que ficar anotando pedido nada, nao.
// Tem que resolver o problema da pessoa. Nunca mais ele tem que falar isso.").
// Antes, quando o Junior travava ([[HUMANO]]) ou os filtros deixavam a resposta vazia, o sistema escrevia "Anotei o seu pedido aqui." e, no
// WhatsApp, ainda desligava o assistente: a pessoa ficava falando sozinha. Agora:
//  1. travou = uma IA mais cuidadosa le a conversa e a base de novo e escreve uma saida de verdade (outro caminho, a verdade sobre o que nao
//     da para fazer, ou UMA pergunta especifica) e o assistente continua ligado na conversa;
//  2. nenhuma mensagem com "anotei", "registrei", "deixei registrado" ou "vou anotar" sai (trava na saida do WhatsApp e do chat do site);
//  3. so vai para o Breno o que depende dele (premio, grupo VIP, conferir pagamento, oferta que o Junior nao tem), dizendo isso com clareza.
import { MODELO_CORRETOR, RESPOSTA_PREMIO, prometePagarPessoa, revisarResposta, type FalaRevisor } from '@/lib/juniorRevisor'
import { MODELO_FORTE } from '@/lib/modelosIA'
import { reembolsoNaResposta } from '@/lib/juniorReembolso'
import { respostaQuebrada, tirarRepetido } from '@/lib/juniorHumano'

function semAcento(s: string): string { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() }

// Textos fixos: o que depende do Breno e dito assim (nunca "anotei" nem "deixei registrado")
export const BRENO_CONFERE = 'Quem confere agora é o próprio Breno, e a resposta vem por aqui mesmo. 🙏'
export const BRENO_LIBERA = 'Quem libera agora é o próprio Breno, e a resposta vem por aqui mesmo. 🙏'
export const RESPOSTA_VIP = 'Quem coloca você no grupo VIP é o próprio Breno, e a resposta vem por aqui mesmo. 🙏'
export const BRENO_JA_SABE = 'O Breno já foi avisado do seu caso. Assim que ele responder, a mensagem aparece aqui nesta conversa. 🙏'

// ---------- Trava: o Junior dizendo que anotou, registrou ou deixou separado ----------
// So a PRIMEIRA pessoa do Junior. "Anote a sua senha", "o Pixel registra a visita" e "as vendas ficam registradas no Facebook" podem.
const COISA = '(pedido|caso|solicitac\\w*|situac\\w*|problema|duvida|mensagem|recado|reclamac\\w*|relato|dificuldade|sugest\\w*|isso|tudo|aqui)'
const ANOTOU: RegExp[] = [
  /\b(anotei|anotamos|registrei|registramos)\b/,
  /^\W*((ta|esta|ja|tudo|bem)\s+)*anotad[oa]s?\b/,
  /^\W*((ta|esta|ja|tudo|bem)\s+)*registrad[oa]s?(\s+aqui)?\W*$/,
  /\b(vou|irei|vamos|posso|preciso|quero|deixa\s+eu|deixe\s+eu)\s+(ja\s+)?(anotar|deixar\s+(\S+\s+){0,6}(anotad|registrad)[oa])/,
  new RegExp('\\b(vou|irei|vamos|posso|preciso|quero|para\\s+eu|pra\\s+eu|deixa\\s+eu)\\s+(ja\\s+)?registrar\\s+(\\S+\\s+){0,3}' + COISA + '\\b'),
  /\b(estou|to|estamos)\s+(anotando|registrando)\b/,
  // "antes de registrar seu pedido", "eu anoto seu pedido", "posso fazer e anotar seu interesse"
  new RegExp('\\b(anotar|anoto|anotarei|registrar|registro|registrarei)\\s+(o\\s+|a\\s+)?(seu|sua|esse|essa|este|esta)\\s+(\\S+\\s+)?(' + COISA + '|interesse)\\b'),
  /\b(farei|vou\s+fazer|faco)\s+(o|um)\s+registro\b/,
  /\b(deixei|deixo|deixamos|fica|ficou|ficara)\s+(\S+\s+){0,6}anotad[oa]s?\b/,
  new RegExp('\\b(deixei|deixo|deixamos)\\s+(\\S+\\s+){0,6}registrad[oa]s?\\b'),
  new RegExp('\\b(para|pra)\\s+(eu\\s+)?deixar\\s+(\\S+\\s+){0,6}registrad[oa]s?\\b'),
  new RegExp('\\b(seu|sua|o|a)\\s+' + COISA + '\\s+(ja\\s+)?(foi|fica|ficou|esta|ta)\\s+(\\S+\\s+){0,2}(anotad|registrad)[oa]\\b'),
  /\bdeixei\s+(a\s+sua|o\s+seu|sua|seu)\s+\S+\s+separad[oa]\b/,
]
export function fraseDeAnotar(frase: string): boolean {
  const t = semAcento(frase).replace(/\s+/g, ' ').trim()
  return !!t && ANOTOU.some(function(r) { return r.test(t) })
}
function pedacos(linha: string): string[] { return linha.split(/(?<=[.!?…])\s+/).filter(function(f) { return f.trim() }) }
export function dizQueAnotou(texto: string): boolean {
  return String(texto || '').split('\n').some(function(l) { return pedacos(l).some(fraseDeAnotar) })
}
// Tira so essas frases e deixa o resto como esta. Se sobrar so um pedaco solto ("Entendo." ou um emoji), devolve ''.
export function tirarAnotacao(texto: string): string {
  if (!dizQueAnotou(texto)) return String(texto || '')
  const t = String(texto || '').split('\n').map(function(l) {
    const ps = pedacos(l)
    const ok = ps.filter(function(f) { return !fraseDeAnotar(f) })
    return ok.length === ps.length ? l : ok.join(' ')
  }).join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  const letras = t.replace(/\[\[[^\]]*\]\]/g, '').replace(/[^A-Za-zÀ-ÿ]/g, '').length
  return letras >= 25 || /\?|https?:/.test(t) ? t : ''
}

// ---------- O que depende mesmo do Breno ----------
// So nesses assuntos o Junior passa a conversa (e diz que quem cuida e o Breno). O resto ele resolve.
export function assuntoDoBreno(rascunho: string, falasDaPessoa: string[]): 'vip' | 'premio' | 'outro' | '' {
  const f = semAcento((falasDaPessoa || []).slice(-4).join(' \n ')), r = semAcento(rascunho)
  if (/\bvip\b/.test(f) || (/\bvip\b/.test(r) && /grupo/.test(r))) return 'vip'
  if (/premio|sorteio/.test(f) && !/ranking/.test(f)) return 'premio'
  // O proprio Junior explicou que e com o Breno (pagamento a conferir, oferta sem link)
  if (/\bbreno\b/.test(r) && /(quem\s+(confere|libera|cuida|manda|passa)|e\s+com\s+o\s+(proprio\s+)?breno)/.test(r) && /(pagamento|comprovante|pix|oferta|cupom|link|valor|compra|liber|confere)/.test(r)) return 'outro'
  return ''
}

// ---------- A instrucao de quem travou ----------
export const INSTRUCAO_RESOLVER = `# RESOLVA AGORA (PRIORIDADE MAXIMA, ORDEM DO BRENO 29/12/2026: vale mais que qualquer regra acima)
Voce travou nesta conversa e ia desistir, dizendo que "anotou o pedido". Isso NAO EXISTE: ninguem vai pegar esse pedido depois. Quem resolve e VOCE, NESTA mensagem.
Pense em silencio, antes de escrever:
1. O que esta pessoa quer CONSEGUIR (o objetivo dela, nao so a ultima frase) e onde ela parou? "Oi", "e agora?", "voce vai fazer o que?", "cade voce" = ela esta esperando a solucao do que ficou aberto na conversa: responda a ISSO.
2. O que voce ja mandou e nao funcionou? Nada disso serve de novo, nem com outras palavras.
3. Escolha UMA saida, nesta ordem:
 a) A base tem outro caminho para o mesmo objetivo (o link direto, pelo navegador em vez do aplicativo, outro menu, uma etapa que faltou antes)? Mande esse caminho em 1 a 3 passos completos, com o nome exato do botao e o link inteiro.
 b) A etapa em que ela travou pode ficar para depois? Diga isso em uma frase e mande o que ela faz agora para avancar no caminho dela.
 c) O que ela pede nao existe, nao esta liberado para ela ou a mentoria nao faz desse jeito? Diga a verdade com carinho, em uma frase, e diga o que da para fazer no lugar, com o primeiro passo.
 d) Falta mesmo uma informacao para nao chutar? Faca UMA pergunta especifica, que ainda nao foi feita nesta conversa, dizendo o que voce precisa saber. Se ela ainda nao mandou a tela onde travou, peca o print dessa tela.
 e) EXCECAO, so o proprio Breno faz: conferir um pagamento que o sistema nao achou quando ela JA mandou o comprovante, colocar no grupo VIP do Premium, premio. Diga em uma frase que quem cuida disso e o proprio Breno e que a resposta vem por aqui mesmo.
4. Ela esta irritada, cansada ou achando que ficou sozinha? Comece com UMA frase curta e verdadeira ("Você tem razão, eu devia ter te respondido antes.") e ja mande a saida.
PROIBIDO: "anotei", "anotado", "registrei", "deixei registrado", "vou anotar", "vou verificar", "aguarde", "um momento", falar em atendente, equipe ou suporte, repetir orientacao que ja foi dada, inventar menu, botao, preco ou prazo, e usar a marca [[HUMANO]].
Continuam valendo: nao falar de reembolso, nao prometer resultado, nao falar de planos quando a SITUACAO desta pessoa manda esconder.
Escreva so a mensagem para a pessoa: curta, simples, direto na saida.`

export type PedidoResolver = {
  gerar: (instrucao: string, modelo: string) => Promise<string>     // chama o Junior com a base e a conversa inteiras + esta instrucao
  arrumar?: (texto: string) => string                                // limpeza de sempre do canal (links, passos, frases proibidas)
  serve?: (texto: string) => boolean                                 // travas do canal (ex.: nada de link de aluno para quem nao e aluna)
  falas: FalaRevisor[]; anteriores: string[]; situacao?: string; imagens?: any[]
  limite?: number                                                    // ate quando pode tentar (Date.now() + ...)
  revisar?: typeof revisarResposta                                   // so para teste
}

// Escreve a saida. Tenta duas vezes (a segunda com o modelo mais cuidadoso, sabendo o erro). Devolve '' se nenhuma prestar.
export async function resolverDeVerdade(p: PedidoResolver): Promise<string> {
  const limite = p.limite || Date.now() + 45000
  const revisar = p.revisar || revisarResposta
  let instrucao = INSTRUCAO_RESOLVER
  let guardada = ''
  for (let i = 0; i < 2; i++) {
    if (Date.now() > limite - 12000) break
    let t = ''
    try { t = String(await p.gerar(instrucao, i === 0 ? MODELO_CORRETOR : MODELO_FORTE) || '').trim() } catch (e) { t = '' }
    const cru = t
    if (t) t = tirarAnotacao(t.replace(/\[\[\s*(HUMANO|FIM)\s*\]\]/gi, ' ').trim())
    // Uma marca do sistema (liberar cadastro, consultar compra, assinatura, Express) e uma saida de verdade: segue como esta
    if (/^\s*\[\[(LIBERAR_CADASTRO|CONSULTAR_COMPRA|VERIFICAR_ASSINATURA|LIBERAR_EXPRESS)[^\]]*\]\]\s*$/i.test(t)) return t.trim()
    if (t && p.arrumar) t = tirarAnotacao(String(p.arrumar(t) || '').trim())
    let erro = ''
    if (!t) erro = 'voce nao trouxe saida nenhuma (ou so disse que anotou).'
    else if (tirarRepetido(t, p.anteriores).todoRepetido) erro = 'isso voce JA mandou nesta conversa.'
    else if (respostaQuebrada(t)) erro = 'a mensagem ficou pela metade.'
    else if (prometePagarPessoa(t)) erro = 'voce prometeu premio, Pix ou dinheiro.'
    else if (reembolsoNaResposta(t, false) !== 'nada') erro = 'voce falou de reembolso ou cancelamento.'
    else if (p.serve && !p.serve(t)) erro = 'essa mensagem fala de algo que esta pessoa nao pode receber.'
    if (!erro) {
      if (Date.now() > limite - 6000) return t
      const rev = await revisar({ falas: p.falas, rascunho: t, situacao: p.situacao, imagens: p.imagens })
      if (rev.aprovado) return t
      // Inventou ou contrariou um fato: nao serve nem de reserva. Outro erro (ex.: "repete"): so sai se a segunda tentativa nao vier melhor.
      if (!/INVENTOU|FATO_ERRADO|REEMBOLSO|TELA_ERRADA|JA_PAGOU|JA_E_ALUNA/.test(rev.erro) && !guardada) guardada = t
      erro = (rev.explicacao || rev.erro) + (rev.corrigir && !/\[\[/.test(rev.corrigir) ? ' O que precisa ter: ' + rev.corrigir : '')
    }
    instrucao = INSTRUCAO_RESOLVER + '\n\nVOCE TENTOU ESTA MENSAGEM E ELA NAO SERVE: "' + (t || cru).replace(/\s+/g, ' ').slice(0, 700) + '"\nPOR QUE: ' + erro + '\nEscreva outra, sem esse erro.'
  }
  return guardada
}

// O rascunho veio com [[HUMANO]] (desistiu) ou dizendo que anotou: decide o que sai de verdade.
// humano = depende do Breno (a conversa vai para ele); travou = precisou de outra saida; falhou = nem assim saiu coisa boa (o Breno fica sabendo).
export type Destravado = { texto: string; humano: boolean; travou: boolean; falhou: boolean }
function temSaida(t: string): boolean { return /https?:|["“][^"”\n]{3,}["”]|\?|(^|\n)\s*1\s*[.)]/.test(t) }
export async function destravar(rascunho: string, p: PedidoResolver): Promise<Destravado> {
  const limpo = tirarAnotacao(String(rascunho || '').replace(/\[\[\s*HUMANO\s*\]\]/gi, ' ').replace(/[ \t]{2,}/g, ' ').trim())
  const novo = function(t: string): boolean { return !!t && !tirarRepetido(t, p.anteriores).todoRepetido }
  const falasDela = p.falas.filter(function(f) { return f.quem === 'PESSOA' }).map(function(f) { return f.texto })
  const assunto = assuntoDoBreno(rascunho, falasDela)
  if (assunto) {
    const base = assunto === 'vip' ? RESPOSTA_VIP : assunto === 'premio' ? RESPOSTA_PREMIO : (limpo || BRENO_CONFERE)
    const t = [base, BRENO_JA_SABE].find(novo)
    if (t) return { texto: t, humano: true, travou: false, falhou: false }
  }
  // Ja trazia o passo, o link ou a pergunta certa e so colocou a marca por habito: sai a mensagem, sem a marca
  if (limpo && temSaida(limpo) && novo(limpo)) return { texto: limpo, humano: false, travou: false, falhou: false }
  const r = await resolverDeVerdade(p)
  if (r) return { texto: r, humano: assuntoDoBreno(r, []) !== '', travou: true, falhou: false }
  return { texto: perguntaDeSeguranca(p.anteriores), humano: false, travou: true, falhou: true }
}

// Trava final das duas saidas (WhatsApp e chat do site): "anotei", "registrei" e parecidos nunca chegam na pessoa, venham de onde vierem.
export function semAnotacao(texto: string, anteriores: string[], humano: boolean): string {
  if (!dizQueAnotou(texto)) return texto
  return tirarAnotacao(texto) || (humano ? BRENO_CONFERE : perguntaDeSeguranca(anteriores) || 'Me conta em qual parte você parou, que a gente continua daí.')
}

// O que saiu foi so "Como posso te ajudar?" para quem ja disse o que queria (caso "Vc e um golpe?": os filtros tiravam a parte boa e sobrava isso)
export function soOferecAjuda(texto: string): boolean {
  const t = semAcento(texto).replace(/[^a-z\s?]/g, ' ').replace(/\s+/g, ' ').trim()
  return /^((oi+|ola|opa|a paz do senhor|bom dia|boa tarde|boa noite|claro|entendi|entendo|calma)\s+(\w+\s+)?)?(me (conta|diz|fala)\s+)?(em que|no que|como)\s+(eu\s+)?posso\s+(te\s+)?ajudar(\s+(voce|hoje|agora))?\s*\??$/.test(t)
}

// Ultimo recurso (IA fora do ar ou nenhuma tentativa serviu): UMA pergunta que faz a conversa andar e que ainda nao foi feita. '' = ja usou todas.
const PERGUNTAS = [
  'Me conta uma coisa para eu te passar o caminho certo: em qual tela você está agora e o que aparece escrito nela?',
  'Vamos por partes. O que você quer conseguir fazer primeiro?',
  'Me manda um print da tela em que você parou, que eu te digo onde tocar.',
]
export function perguntaDeSeguranca(anteriores: string[]): string {
  return PERGUNTAS.find(function(q) { return !tirarRepetido(q, anteriores).todoRepetido }) || ''
}

// Nota interna (a pessoa nao ve) para a conversa em que ele travou e continuou sozinho: o Breno sabe onde vale dar uma olhada
export const AVISO_TRAVADO = '🔎 Esta pessoa estava travada no mesmo ponto. O assistente tentou outro caminho e continua ligado. Se puder, dê uma olhada.'
