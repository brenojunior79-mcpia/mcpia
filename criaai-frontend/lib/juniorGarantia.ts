import { motivoDoPedido, reembolsoNaResposta } from '@/lib/juniorReembolso'

// GARANTIA DA COMPRA (ordem do Breno, 01/01/2027): o Junior nunca fala de garantia por conta propria. Se a pessoa perguntar, sao 30 dias.
// Antes ele dizia "garantia de 7 dias" para qualquer um e ate desmentiu quem viu os 30 dias no video. So a regra no texto das instrucoes
// nao basta, entao o sistema confere a resposta (acertarGarantia), no WhatsApp e no chat do site.
const DIAS = 30

// Regra que entra no fim das instrucoes, nos dois canais
export function regraGarantia(aluna: boolean): string {
  return '# GARANTIA DA COMPRA (PRIORIDADE MAXIMA, ORDEM DO BRENO 01/01/2027)\n'
    + 'Nunca fale de garantia por conta propria, nem para passar seguranca a quem tem medo de golpe. So quando a PROPRIA pessoa perguntar se a compra tem garantia, ou de quantos dias ela e, responda em uma frase: "Tem sim! São ' + DIAS + ' dias de garantia." '
    + 'Nunca diga 7 dias nem "garantia legal", mesmo que uma mensagem antiga desta conversa diga isso. Nao explique como pedir o dinheiro de volta e nao invente condicoes. '
    + 'Perguntar da garantia NAO e pedido de reembolso: nao use a marca [[REEMBOLSO]] (pedir o dinheiro de volta continua sendo). '
    + 'Garantia de VENDA, de GANHO ou de RESULTADO e outro assunto: isso ninguem garante, o resultado depende de cada um.'
    + (aluna ? ' Se ela perguntar da garantia do PLANO de IA ou dos creditos (e a SITUACAO dela permitir falar de planos), diga so que as condicoes estao escritas na tela de Planos. A garantia do produto que o aluno vende (o campo que ele preenche na Kiwify ou na Cakto) nao entra nesta regra.' : '')
}

function semAcento(t: string): string {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

// "Fundo de garantia" e garantia de venda ou de resultado nao sao a garantia da compra
const OUTRA_GARANTIA = /fundos?\s+de\s+garantia|garantias?\s+(que|dos?|das?|nos?|nas?|em|quanto|para|pra)\b|garantias?\s+de\s+(que|result|vend|ganh|lucr|retorn|fatur|sucess|emprego|funcion|aprov)|(previsao|referencia|estimativa)[^.!?]{0,25}garantia/
// O produto que o aluno vende: o prazo que ele coloca no cadastro, na pagina dele, para os clientes dele
const PRODUTO_DO_ALUNO = /\b(campo|coloc\w*|coloque\w*|preench\w*|defin\w*|escolh\w*|configur\w*|cadastr\w*|(meu|seu|do|no|um)\s+produto|(minha|sua)\s+pagina|pagina\s+de\s+vendas|checkout|compradores|clientes?|e-?books?)\b/
const DO_PLANO = /\b(plano|planos|assinatura|mensalidade|starter|premium|creditos?)\b/

const PRAZO = '(?:\\d{1,2}|sete|trinta)(?:\\s*\\([^)]*\\))?\\s+dias'
// A garantia da COMPRA numa frase sem acento: com prazo, "garantia legal" ou "tem garantia"
const FALA_DA_GARANTIA = new RegExp([
  'garantia\\b[^.!?\\n]{0,40}\\b' + PRAZO,
  '\\b' + PRAZO + '\\b[^.!?\\n]{0,30}\\bgarantia',
  'garantia\\s+(legal|total|incondicional|da\\s+(compra|hubla|mentoria)|de\\s+(satisfacao|reembolso|devolucao))',
  '(?<!\\b(nao|nem|sem)\\s+)\\b(tem|ter|temos|tera|oferece\\w*|com|damos|possui|inclui|existe|ha)\\s+(uma?\\s+|a\\s+|sua\\s+|nossa\\s+)?garantia\\b',
].join('|'))

function ehGarantiaDaCompra(frase: string): boolean {
  const t = semAcento(frase)
  return FALA_DA_GARANTIA.test(t) && !OUTRA_GARANTIA.test(t) && !PRODUTO_DO_ALUNO.test(t)
}

// A pessoa falou da garantia da compra? 'plano' = a do plano de IA ou dos creditos (a tela de Planos tem as condicoes escritas)
export function falouDaGarantia(fala: string): 'compra' | 'plano' | null {
  for (const frase of semAcento(fala).split(/[.!\n]+|(?<=\?)/)) {
    if (!/\bgarantia\b/.test(frase) || OUTRA_GARANTIA.test(frase) || PRODUTO_DO_ALUNO.test(frase)) continue
    return DO_PLANO.test(frase) && !/mentoria|curso/.test(frase) ? 'plano' : 'compra'
  }
  return null
}

// Pergunta direta ("tem garantia?", "qual a garantia?", "a garantia e de quantos dias?", "garantia de 30 dias, procede?"): merece resposta mesmo
// se o Junior esquecer. "Cade o documento dessa garantia" e "fico no aguardo da minha garantia" falam dela, mas nao sao essa pergunta.
function perguntaDireta(fala: string): boolean {
  return semAcento(fala).split(/[.!\n]+|(?<=\?)/).some(function(f) {
    if (falouDaGarantia(f) !== 'compra') return false
    return /\b(tem|tenho|teria|tera|existe|ha|da|dao|dar|possui|oferece\w*|qual|quais|quantos?)\b[^?]{0,30}\bgarantia\b/.test(f) || /\bgarantia\b[^?]{0,60}(\?|\bquantos?\b|\bprocede\b)/.test(f)
  })
}

function respostaDaGarantia(fala: string): string {
  return (/\b(tem|tenho|teria|tera|existe|ha|da|dao|dar|possui|oferece\w*|procede)\b/.test(semAcento(fala)) ? 'Tem sim! ' : '') + 'São ' + DIAS + ' dias de garantia.'
}

// Tira so o pedaco da garantia e deixa o resto da frase ("...plataforma segura, e tem garantia de 7 dias." > "...plataforma segura.")
const NUCLEO = '(?:' + PRAZO + '\\s+de\\s+)?(?:uma\\s+|a\\s+|sua\\s+|nossa\\s+)?garantia(?:\\s+(?:legal|total|incondicional))?(?:\\s+(?:de|por)\\s+' + PRAZO + ')?(?:\\s*\\([^)]*\\))?'
const DEPOIS_DE_E = new RegExp(',?\\s+(?:e|mas|al[eé]m\\s+de|mais|com)\\s+(?:(?:voc[eê]|ainda|tamb[eé]m|a\\s+compra)\\s+)*(?:(?:tem|ter|conta\\s+com|oferece|possui|h[aá]|com)\\s+)?(?:ainda\\s+|tamb[eé]m\\s+)?' + NUCLEO + '(?=\\s*(?:[.,;!?]|$|e\\s|[^\\w\\sÀ-ÿ]))', 'gi')
const NO_MEIO_DA_LISTA = new RegExp(',\\s*' + NUCLEO + '(?=\\s*,|\\s+e\\s)', 'gi')
const ANTES_DE_E = new RegExp('((?:tem|com|oferece|inclui|possui)\\s+)' + NUCLEO + '\\s*(?:,|\\be\\b)\\s+(?=(?:o\\s+|a\\s+)?(?:acesso|suporte|aulas?|acompanhamento|tudo)\\b)', 'gi')

function semGarantia(frase: string): string {
  const t = frase.replace(ANTES_DE_E, '$1').replace(NO_MEIO_DA_LISTA, '').replace(DEPOIS_DE_E, '').trim()
  if (ehGarantiaDaCompra(t) || t === frase.trim()) return '' // nao deu para tirar so o pedaco: a frase inteira sai
  return t.replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).length < 3 ? '' : t
}

// "A garantia legal e de 7 dias" > "A garantia e de 30 dias"
function comPrazoCerto(frase: string): string {
  return frase
    .replace(new RegExp(PRAZO, 'gi'), DIAS + ' dias')
    .replace(/garantia\s+legal/gi, 'garantia')
    .replace(/\s*\([^)]*(direito|consumidor|lei)[^)]*\)/gi, '')
    .replace(/,?\s*(por lei|pela lei|conforme a lei|previst[ao] em lei)/gi, '')
    .replace(/^(\s*)na verdade,?\s*(\p{L})/iu, function(_m, e, l) { return e + l.toUpperCase() })
}

const SEM_NADA = 'A compra é pela Hubla, uma plataforma segura de pagamentos, e o suporte é individual pelo WhatsApp. 🙏'
const DEVOLVER = /reembols|estorn|devol(v|u)|dinheiro\s+de\s+volta|seu\s+dinheiro|arrepend/

// Confere a garantia na resposta do Junior, antes de ela sair.
//  deAgora = o que a pessoa escreveu e ainda nao foi respondido; recentes = as ultimas falas dela (inclui deAgora).
//  - ela nao perguntou: o pedaco da garantia sai da resposta;
//  - ela perguntou: 30 dias, sem falar de devolucao; se o Junior esqueceu de responder, a resposta entra no comeco.
export function acertarGarantia(texto: string, deAgora: string[], recentes: string[]): string {
  if (!texto) return texto
  const assuntos = recentes.slice(-8).concat(deAgora).map(falouDaGarantia)
  const perguntou = assuntos.indexOf('compra') >= 0
  const doPlano = assuntos.indexOf('plano') >= 0
  const pediuDinheiro = recentes.slice(-8).concat(deAgora).some(function(f) { return motivoDoPedido(f) !== null }) // vai para o Breno: nao mexe na marca
  const direta = pediuDinheiro ? undefined : deAgora.filter(perguntaDireta).pop()
  const tinha = ehGarantiaDaCompra(texto) || texto.split(/\n|(?<=[.!?])\s+/).some(ehGarantiaDaCompra)
  if (!tinha && !direta) return texto

  let saida = texto
  if (tinha) {
    let jaFalou = false
    saida = texto.split('\n').map(function(linha) {
      if (!linha.trim()) return linha
      const frases = linha.split(/(?<=[.!?])\s+/)
      const ficam = frases.map(function(f) {
        if (!ehGarantiaDaCompra(f)) return perguntou && DEVOLVER.test(semAcento(f)) && reembolsoNaResposta(f, false) !== 'pedido' ? '' : f
        if (doPlano && !perguntou) return 'As condições da garantia do plano estão escritas na tela de Planos.'
        if (!perguntou) return semGarantia(f)
        if (jaFalou) return semGarantia(f)
        jaFalou = true
        return DEVOLVER.test(semAcento(f)) ? 'São ' + DIAS + ' dias de garantia.' : comPrazoCerto(f)
      }).filter(function(f) { return f.trim() })
      return ficam.length ? ficam.join(' ') : '\u0000'
    }).filter(function(l) { return l !== '\u0000' }).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  }
  if (direta && !/\bgarantia\b/.test(semAcento(saida).replace(OUTRA_GARANTIA, ''))) {
    const resto = saida.split('[[REEMBOLSO]]').join('').split('[[HUMANO]]').join('').trim()
    return respostaDaGarantia(direta) + (resto ? '\n\n' + resto : '')
  }
  return saida.replace(/\[\[[^\]]*\]\]/g, '').trim() ? saida : tinha ? (SEM_NADA + ' ' + saida).trim() : saida
}

// O que a pessoa escreveu depois da ultima mensagem nossa (linhas do WhatsApp em ordem)
export function falasSemResposta(linhas: any[]): string[] {
  const out: string[] = []
  for (let i = (linhas || []).length - 1; i >= 0; i--) {
    const m = linhas[i]
    if (m.direction === 'in') out.unshift(String(m.body || ''))
    else if (m.type !== 'system') break
  }
  return out
}
