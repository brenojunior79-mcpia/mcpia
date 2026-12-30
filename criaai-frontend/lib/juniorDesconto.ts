// Desconto da mentoria (ordem do Breno, 15/12/2026): o desconto de R$ 197 so existe para quem GEROU um Pix ou teve o CARTAO
// RECUSADO na compra da mentoria (veja gerouPagamentoMentoria) E disse que nao vai conseguir pagar por causa de dinheiro.
// Uma pergunta so, ja com o valor ("Se eu te der um desconto por R$ 197, te ajudaria a fechar agora?"), e com o sim vai o link.
// Antes eram duas confirmacoes (a pergunta sem o valor e depois "Entao fica por R$ 197. Posso te mandar o link?"): a conversa que
// ja recebeu a pergunta antiga termina pelo caminho antigo.
// decidirDesconto so DECIDE o texto final quando o modelo escreveu o link cedo demais (ou nao mandou o link depois do sim). Ela olha a
// conversa inteira (inclusive a mensagem atual da pessoa, que e a resposta a ultima pergunta) e nunca repete uma pergunta que ja foi feita.

export const LINK_DESCONTO_ID = 'icnB8VD8AfKqIV1SHX3h'
export const LINK_DESCONTO = 'https://pay.hub.la/' + LINK_DESCONTO_ID
// Link normal da mentoria (R$ 297)
export const LINK_PAGAMENTO = 'https://pay.hub.la/GTKvY7Bjy0ouDG8CtPJg'
export const PERGUNTA_DESCONTO = 'Se eu te der um desconto por R$ 197, te ajudaria a fechar agora? 🙏'
// Caminho antigo (so para a conversa que ja recebeu a pergunta antiga, sem o valor)
export const CONFIRMA_DESCONTO = 'Então a mentoria fica por R$ 197. Posso te mandar o link para você garantir a sua vaga? 🙏'
// Depois do sim: o link sozinho numa linha (fica clicavel no WhatsApp)
export const MENSAGEM_LINK_DESCONTO = 'Aqui está o link com o desconto:\n\n' + LINK_DESCONTO + '\n\nAssim que finalizar o pagamento me avisa aqui 🙏'

const SIM = /(^|[^a-zà-ÿ])(sim|quero|pode|podem|manda|mande|mandar|claro|aceito|bora|vamos|com certeza|ajuda|ajudaria|interess\w*|topo|fechado|combinado|beleza|isso|ok|okay|por favor|gostaria)([^a-zà-ÿ]|$)/i
const NAO = /(^|[^a-zà-ÿ])(n[aã]o|nao|nunca|nada)([^a-zà-ÿ]|$)/i
const PERGUNTOU_DESCONTO = /promo|desconto|quanto|valor|como seria|qual o pre|que pre/i

function corpo(m: any): string { return String(m?.body || '').trim() }

// Pedido do link (caso Ivan, 13/11/2026): "Link", "Manda", "vai enviar?", "Link pra comprar", "Voce nao enviou o link",
// "Nao veio link" sao PEDIDOS do link, nao recusa (antes o "nao" fazia o sistema achar que a pessoa recusou e repetir a frase de saida).
const PEDIU_LINK = /link|manda|mande|envia|envie|enviar|enviou|veio|cad[eê]|comprar|compra|pagar|pagamento|garantir|vaga/i
// Emojis de "ok" / "sim"
const OK_EMOJI = /👍|🆗|✅|👌|🙌|🙏|❤️|😍|🥰/

export function recusou(txt: string): boolean { return !!txt && NAO.test(txt) && !PEDIU_LINK.test(txt) }

export function aceitou(txt: string): boolean {
  if (!txt) return false
  if (PEDIU_LINK.test(txt)) return true
  if (OK_EMOJI.test(txt) && !NAO.test(txt)) return true
  return SIM.test(txt) && !NAO.test(txt)
}

function limpar(texto: string): string {
  return texto
    .split(/\n{2,}/)
    // sai tambem o "Aqui esta o link:" que ficaria sem o link
    .filter(function(x) { return x.trim() && x.indexOf(LINK_DESCONTO_ID) < 0 && !/desconto|R\$\s?197|assim que (finalizar|concluir)|(aqui (est[aá]|vai)|segue|te mando|vou te mandar) o link|link\s*:\s*$/i.test(x) })
    .join('\n\n')
    .trim()
}

// "Sim" a pergunta do desconto. "Nao consigo pagar" / "nao tenho dinheiro nem pra isso" NAO e sim (o "pagar" fazia parecer pedido do link).
function disseSimAoDesconto(txt: string): boolean {
  if (!txt) return false
  if (NAO.test(txt) && falaDeDinheiro(txt)) return false
  return aceitou(txt)
}

// A pergunta do desconto (a nova, com o valor, e a antiga, sem o valor)
function ehPerguntaDesconto(txt: string): boolean {
  return /desconto/i.test(txt) && /(ajudaria|ajudar[aá]|ajuda).{0,40}(entrar|fechar)|(entrar|fechar) agora/i.test(txt)
}

// linhasAsc: mensagens da conversa em ordem cronologica, JA incluindo a mensagem atual da pessoa (a ultima 'in').
export function decidirDesconto(textoModelo: string, linhasAsc: any[], primeiro: string): string {
  const temLink = textoModelo.indexOf(LINK_DESCONTO_ID) >= 0
  const l = linhasAsc.filter(function(m) { return m.type !== 'system' })
  let iUltIn = -1
  for (let k = l.length - 1; k >= 0; k--) { if (l[k].direction === 'in') { iUltIn = k; break } }
  const atual = iUltIn >= 0 ? corpo(l[iUltIn]).replace(/^\[audio transcrito\]\s*/i, '') : ''

  // ultima pergunta do desconto
  let iPerg = -1
  for (let k = l.length - 1; k >= 0; k--) { if (l[k].direction === 'out' && ehPerguntaDesconto(corpo(l[k]))) { iPerg = k; break } }
  const respondeuDepois = function(i: number) { return i >= 0 && iUltIn > i }

  // Caminho de hoje: a pergunta ja trouxe o valor (R$ 197). Com o sim, o link sai na hora (sem segunda confirmacao).
  if (iPerg >= 0 && /197/.test(corpo(l[iPerg]))) {
    const linkJaFoi = l.slice(iPerg + 1).some(function(m) { return m.direction === 'out' && corpo(m).indexOf(LINK_DESCONTO_ID) >= 0 })
    if (linkJaFoi) return textoModelo // ja recebeu o link (ex.: pediu de novo): segue normal
    if (respondeuDepois(iPerg) && disseSimAoDesconto(atual)) {
      if (temLink) return textoModelo
      // Disse sim junto com uma pergunta ("sim, mas da pra parcelar?") ou numa mensagem longa: segue a resposta do modelo, que responde a duvida.
      if (atual.indexOf('?') >= 0 && textoModelo.trim()) return textoModelo
      // Disse sim (curto) ou pediu o link e o modelo esqueceu o link: manda o link.
      if (atual.length <= 60 || /link|manda|mande|envia|envie/i.test(atual)) return MENSAGEM_LINK_DESCONTO
      return textoModelo
    }
    return temLink ? semLinkNemRepeticao(textoModelo, primeiro, linhasAsc) : textoModelo
  }
  if (!temLink) return textoModelo

  // 1) Ainda nao perguntou se o desconto ajudaria: faz a pergunta (so a pergunta, sem link)
  if (iPerg < 0) return PERGUNTA_DESCONTO
  // Caminho antigo: pergunta sem o valor. Confirma o valor e so depois manda o link.
  let iVal = -1
  for (let k = l.length - 1; k > iPerg; k--) { if (l[k].direction === 'out' && /197/.test(corpo(l[k])) && /link/i.test(corpo(l[k]))) { iVal = k; break } }
  // 2) Ja perguntou, mas ainda nao confirmou o valor
  if (iVal < 0) {
    if (respondeuDepois(iPerg) && (aceitou(atual) || PERGUNTOU_DESCONTO.test(atual))) return CONFIRMA_DESCONTO
    return semLinkNemRepeticao(textoModelo, primeiro, linhasAsc)
  }
  // 3) Ja confirmou o valor: o link so sai se a pessoa aceitou agora
  if (respondeuDepois(iVal) && aceitou(atual)) return textoModelo
  return semLinkNemRepeticao(textoModelo, primeiro, linhasAsc)
}

function semLinkNemRepeticao(texto: string, primeiro: string, linhasAsc: any[]): string {
  const sobra = limpar(texto)
  if (sobra) return sobra
  // A frase de saida so vai UMA vez na conversa. Se ja foi, nao manda nada (nunca repete).
  const jaFoi = (linhasAsc || []).some(function(m: any) { return m.direction !== 'in' && /Quando fizer sentido pra voc/i.test(corpo(m)) })
  if (jaFoi) return ''
  return 'Entendo' + (primeiro && primeiro !== 'voce' ? ', ' + primeiro : '') + '. Quando fizer sentido pra você, é só me chamar aqui 🙏'
}


// ---------- Trava "so oferece desconto quando a pessoa falar de falta de dinheiro" (ordem do Breno, 05/12/2026) ----------
// Caso Rosangela: ela so perguntou "e voce mesmo?" e o Junior ja ofereceu desconto. O desconto so pode aparecer se a PESSOA
// falou de dinheiro curto, de valor alto, de nao ter o valor total ou perguntou por desconto. Se nao falou, qualquer trecho de desconto sai da resposta.
// 15/12/2026: "sem saldo", "sem limite", "nao vou conseguir pagar", desempregada e "quando receber" tambem contam (caso Marcelo:
// "estou sem saldo no momento"). Pergunta de parcelamento NAO conta (e duvida de pagamento: as parcelas aparecem na pagina de pagamento).
// "sem" e "nao" so contam como palavra inteira ("semana que vem tenho dinheiro" nao e falta de dinheiro); "cara" so como "ta cara", "achei cara".
const FALTA_DINHEIRO = /(?:^|[^a-zà-ÿ])(sem|n[aã]o\s+(tenho|tem|t[oô]|estou|to|consigo|posso|dou|vou\s+conseguir|vou\s+ter)|falta|faltando|zerad\w*|quebrad\w*|dif[ií]cil)\s+[^.?!\n]{0,28}(dinheiro|grana|valor|condi[cç]|pagar|bolso|din|saldo|limite)|dinheiro\s+(t[aá]|est[aá]|anda|ta)\s+(curto|apertad\w*|escasso)|\b(caro|pesa|pesado|apertad[oa]|barato|baratinho|desconto|promo[cç][aã]o|abater|abaixar|diminuir|reduzir|valor total|mais em conta|desempregad[oa]|sem emprego|sem trabalho|quando (eu )?receber)\b|(?:^|\s)(t[aá]|est[aá]|muito|meio|bem|[eé]|achei|ficou|fica)\s+(muito\s+)?cara\b/i

// Falta de dinheiro DITA COM CLAREZA (caso Josiel, 16/12/2026): "fui pagar meu saudo nao deu" e "Sim faltou dinheiro" nao contavam,
// entao a trava segurou o desconto e mandou "Posso te ajudar com alguma duvida sobre a mentoria?", repetindo a pergunta do fluxo.
// Conferida com as mensagens reais do numero de Recuperacao (45 dias). Conta: faltou dinheiro, o saldo/limite nao deu, sem dinheiro/saldo/
// limite/condicoes, nao tenho o valor/como pagar, saldo insuficiente, limite estourado, apertado(a), grana curta, dificuldade/problema
// financeiro, desempregado(a), dividas, esperando receber o salario, "ta caro" e pedido de desconto.
// NAO conta: "nao deu certo", "agora nao da" (pode ser falta de tempo), pedido de dinheiro de volta, "perdi/gastei dinheiro", "ganhar
// dinheiro", "falta alguma coisa", "nao tenho cartao", "mudar minha realidade financeira", "meu caro", pergunta ("e caro?", "nao tem o
// valor?"), "sem dinheiro pra anuncio", "sem saldo no celular", "limite de portfolio", "estou com o celular quebrado".
// Serve para liberar o desconto (junto com FALTA_DINHEIRO) e para mandar a pergunta do desconto na hora (perguntaDescontoNaHora).
const PARTES_DINHEIRO_CLARO: RegExp[] = [
  // sem dinheiro / saldo / limite / condicoes / o valor (sem dinheiro "pra anuncio", sem saldo "no celular", sem condicoes "de estudar" nao contam)
  /(?:^|[^a-zà-ÿ0-9])sem\s+(?:o\s+|a\s+|esse\s+|essa\s+|este\s+|esta\s+|todo\s+o\s+|toda\s+a\s+|meu\s+|minha\s+|nenhum\s+|nenhuma\s+|muito\s+|mais\s+)?(?:dinheiro|grana|saldo|limite|condi[cç](?:[aã]o|[oõ]es)|recursos?|cr[eé]dito\s+no\s+cart[aã]o|valor|money)(?![a-zà-ÿ])(?!\s+(?:no|do|de|da|pra|para|p\/)\s+(?:o\s+|os\s+|a\s+|meu\s+|minha\s+|investir\s+(?:em|no|nos|na)\s+)?(?:celular|telefone|chip|internet|dados|an[uú]nci|tr[aá]fego|impulsion|sa[uú]de|estudar|assistir|aprender|mexer))/,
  // nao tenho / tinha / tive / estou com ... dinheiro, saldo, limite, o valor, condicoes, como pagar ("nao tenho como pagar no pix" e duvida de forma de pagamento)
  /(?:^|[^a-zà-ÿ0-9])(?:n[aã]o|n)\s+(?:tenho|t[oô]|to|tava|tinha|tive|estou|estava|teria|terei|ter|vou\s+ter|estou\s+tendo|t[oô]\s+tendo|estou\s+com|t[oô]\s+com|to\s+com|estava\s+com|estou\s+em|t[oô]\s+em)\s+(?:(?:o|a|esse|essa|este|esta|todo|toda|nem|mais|nenhum|nenhuma|muito|muita|um|uma|meu|minha|ainda|agora|hoje)\s+){0,3}(?:dinheiro|grana|saldo|limite|valor|condi[cç](?:[aã]o|[oõ]es)|recursos?|money|como\s+(?:pagar|comprar)(?!\s+(?:com|no|na|pelo|pela|via|por|em)\s))(?![a-zà-ÿ])(?!\s+(?:no|do|de|da|pra|para|p\/)\s+(?:o\s+|os\s+|a\s+|meu\s+|minha\s+|investir\s+(?:em|no|nos|na)\s+)?(?:celular|telefone|chip|internet|dados|an[uú]nci|tr[aá]fego|impulsion|sa[uú]de|estudar|assistir|aprender|mexer))/,
  // "nao tem dinheiro / saldo" (sem "o valor": "nao tem o valor?" e pergunta do preco)
  /(?:^|[^a-zà-ÿ0-9])(?:n[aã]o|n)\s+(?:tem|t[eê]m)\s+(?:(?:o|a|nem|mais|nenhum|nenhuma|muito|muita|um|uma|ainda|agora|hoje)\s+){0,3}(?:dinheiro|grana|saldo|limite|condi[cç](?:[aã]o|[oõ]es)|recursos?|money)(?![a-zà-ÿ])(?!\s+(?:no|do|de|da|pra|para|p\/)\s+(?:o\s+|os\s+|a\s+|meu\s+|minha\s+|investir\s+(?:em|no|nos|na)\s+)?(?:celular|telefone|chip|internet|dados|an[uú]nci|tr[aá]fego|impulsion|sa[uú]de|estudar|assistir|aprender|mexer))/,
  /(?:^|[^a-zà-ÿ0-9])(?:esse|este|o|todo\s+o|todo\s+esse)\s+(?:valor|dinheiro)\s+(?:eu\s+)?(?:n[aã]o|n)\s+(?:tenho|tinha|vou\s+ter)(?![a-zà-ÿ])(?!\s+(?:certeza|ideia|id[eé]ia|no[cç][aã]o))/,
  /(?:^|[^a-zà-ÿ0-9])(?:s[oó]\s+tenho|tenho\s+s[oó]|s[oó]\s+(?:estou|t[oô]|to)\s+com|(?:estou|t[oô]|to)\s+(?:s[oó]\s+com|com\s+s[oó])|(?:o\s+)?valor\s+que\s+(?:eu\s+)?tenho\s+(?:[eé]\s+)?s[oó])\s+(?:uns\s+|umas\s+)?(?:R\$\s*\d|\d+,\d{2}|\d+\s*(?:reais|real|conto|pila)(?![a-zà-ÿ]))/,
  // "nao tenho 297,00", "nem tenho 300 reais" ("nao tenho 10 reais por dia pra anuncio" nao conta)
  /(?:^|[^a-zà-ÿ0-9])(?:n[aã]o|n|nem)\s+(?:eu\s+)?(?:tenho|estou\s+com|t[oô]\s+com|to\s+com)\s+(?:(?:os|esses|nem|aqui|agora|hoje|mais)\s+){0,3}(?:R\$\s*\d[\d.]*(?:,\d{1,2})?|\d[\d.]*,\d{2}|\d[\d.]*\s*(?:reais|real|conto|pila)(?![a-zà-ÿ]))(?!\s*(?:reais\s+)?(?:por\s+dia|(?:pra|para|p\/)\s+(?:o\s+|os\s+)?an[uú]nci))/,
  // "nao tenho cartao nem dinheiro"
  /(?:^|[^a-zà-ÿ0-9])nem\s+(?:de\s+)?(?:o\s+)?(?:dinheiro|grana|saldo|limite)(?![a-zà-ÿ])/,
  // "nao consegui o valor", "nao consigo dinheiro" ("nao consigo o dinheiro de volta" nao conta)
  /(?:^|[^a-zà-ÿ0-9])(?:n[aã]o|n)\s+(?:consegui|conseguir|consigo|vou\s+conseguir)\s+(?:(?:o|esse|este|todo\s+o)\s+)?(?:valor|dinheiro)(?![a-zà-ÿ])(?!\s+de\s+volta)/,
  // faltou dinheiro, falta de grana/recursos, "me falta o financeiro", "faltou 50 reais" ("o que falta pra ganhar dinheiro" nao conta)
  /(?:^|[^a-zà-ÿ0-9])falt[a-z]*\s+(?:(?!ganh|fazer|faz\s|investir|aplicar|gastar)[^\s.?!,;]+\s+){0,3}?(?:dinheiro|grana|saldo|limite|money|recursos?|financeir[a-z]*|capital|reais)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])falt[a-z]*\s+(?:s[oó]\s+|uns\s+|umas\s+|apenas\s+|mais\s+)?(?:R\$\s*\d|\d+(?:[.,]\d+)?\s*(?:reais|real|conto|pila)(?![a-zà-ÿ]))/,
  // o saldo (o "saudo") / limite / dinheiro nao deu, nao da, nao cobriu ("nao deu certo" nao conta)
  /(?:^|[^a-zà-ÿ0-9])(?:dinheiro|grana|saldo|sa[uú]do|limite|sal[aá]rio|condi[cç](?:[aã]o|[oõ]es))\s+(?:[^\s.?!,;]+\s+){0,3}?(?:n[aã]o|n)\s+(?:deu|d[aá]|dava|daria|vai\s+dar|cobriu|cobre|alcan[cç]ou|alcan[cç]a|bateu|foi\s+suficiente|[eé]\s+suficiente|vai\s+sobr[a-z]*|sobrou|passou)(?![a-zà-ÿ])(?!\s+(?:certo|em\s+nada|resultado))/,
  /(?:^|[^a-zà-ÿ0-9])valor\s+(?:[^\s.?!,;]+\s+){0,2}?(?:n[aã]o|n)\s+(?:deu|d[aá]|dava|vai\s+dar|cabe|coube)(?![a-zà-ÿ])(?!\s+(?:certo|em\s+nada|resultado|pra\s+(?:parcelar|dividir)|para\s+(?:parcelar|dividir)))/,
  /(?:^|[^a-zà-ÿ0-9])n[aã]o\s+(?:deu|d[aá]|dava|vai\s+dar)\s+(?:o\s+|a\s+|meu\s+|minha\s+){0,2}(?:dinheiro|grana|saldo|limite)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:dinheiro|grana|saldo)\s+(?:desse|der)(?![a-zà-ÿ])/,
  /(?:saldo|limite|fundos?|dinheiro|cr[eé]dito)\s+(?:[^\s.?!,;]+\s+)?insuficientes?/,
  // acabou o dinheiro, estourei o limite, limite do cartao estourado, salario comprometido, usei todo o limite, cartao no limite
  /(?:^|[^a-zà-ÿ0-9])(?:acab(?:ou|ei|aram|ando)|estour(?:ou|ei|ado|ada)|zer(?:ou|ei))\s+(?:o\s+|a\s+|meu\s+|minha\s+|todo\s+o\s+|toda\s+a\s+){0,2}(?:dinheiro|grana|saldo|limite|reserva|sal[aá]rio)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:dinheiro|grana|saldo|limite|reserva|sal[aá]rio)\s+(?:[^\s.?!,;]+\s+){0,4}?(?:acabou|acabando|estourou|estourad[oa]|zerou|zerad[oa]|comprometid[oa]|no\s+vermelho)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:us(?:ei|ou)|gastei)\s+(?:todo\s+|toda\s+)?(?:o\s+|a\s+|meu\s+|minha\s+)?limite(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:cart[aã]o|conta)\s+(?:[^\s.?!,;]+\s+){0,2}?(?:est[aá]|t[aá]|ta)\s+no\s+limite(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:estou|t[oô]|to|fiquei|estamos|t[aá]|est[aá])\s+(?:no\s+vermelho|negativad[oa]s?)/,
  // to apertado(a), quebrado, zerado, liso, duro ("apertado de tempo" e "estou com o celular quebrado" nao contam)
  /(?:^|[^a-zà-ÿ0-9])(?:t[oô]|to|tou|estou|ando|fiquei|estamos|tamo|tamos)\s+(?:(?!com\s|de\s)[^\s.?!,;]+\s+){0,2}?(?:apertad[oa]s?|quebrad[oa]s?|zerad[oa]s?|lis[oa]s?|dur[oa]s?|garrad[oa]s?|agarrad[oa]s?)(?![a-zà-ÿ])(?!\s+(?:de|com|no|na|em)\s+(?:o\s+|a\s+|os\s+|as\s+|meu\s+|minha\s+)?(?:tempo|hor[aá]rio|servi[cç]o|trabalho|prazo|cansa|sono|dor))/,
  /(?:^|[^a-zà-ÿ0-9])(?:dinheiro|grana)\s+(?:[^\s.?!,;]+\s+)?(?:curt[oa]|apertad[oa]|escass[oa]|apert(?:ou|ando)|apetou|pouc[oa])(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:tenho|t[oô]\s+com|to\s+com|estou\s+com|ando\s+com|fiquei\s+com|sobrou|sobra)\s+(?:muito\s+|bem\s+|s[oó]\s+)?(?:pouco\s+dinheiro|pouca\s+grana|pouco\s+saldo)/,
  /(?:^|[^a-zà-ÿ0-9])(?:estou|t[oô]|to|fiquei|ficamos|estamos)\s+(?:no\s+|a\s+)?zero(?=\s*(?:$|[.!,;]|no\s+banco|na\s+conta|de\s+dinheiro|de\s+grana))/,
  // dificuldade / problema / crise / aperto / questao / motivo financeiro ("liberdade/realidade/vida financeira" nao conta)
  /(?:^|[^a-zà-ÿ0-9])(?:dificuldades?|problemas?|crises?|apertos?|apertad[oa]s?|quest(?:[aã]o|[oõ]es)|motivos?|raz(?:[aã]o|[oõ]es)|imprevistos?|complica[cç](?:[aã]o|[oõ]es))\s+(?:[^\s.?!,;]+\s+)?financeir[a-z]*/,
  /(?:^|[^a-zà-ÿ0-9])n[aã]o\s+(?:estou|t[oô]|to|ando|estamos)\s+(?:(?:muito|nada|t[aã]o|bem)\s+){0,2}(?:bem|legal|boa|bom)\s+(?:no\s+|de\s+|com\s+o\s+|na\s+parte\s+)?financeir[a-z]*/,
  /(?:^|[^a-zà-ÿ0-9])(?:por|de)\s+(?:condi[cç](?:[aã]o|[oõ]es)|quest(?:[aã]o|[oõ]es))\s+financeir/,
  /financeir[a-z]*\s+(?:[^\s.?!,;]+\s+)?(?:dif[ií]cil|complicad[oa]|apertad[oa]|ruim|p[eé]ssim[oa]|abalad[oa]|fraco)(?![a-zà-ÿ])/,
  /dif[ií]cil[\s,]+(?:[^\s.?!,;]+\s+)?financeir/,
  /(?:^|[.!?\n])\s*(?:a\s+|minha\s+|pela\s+|por\s+|[eé]\s+)?situa[cç][aã]o\s+financeira\s*(?:[.!]|\n|$)/,
  /situa[cç][aã]o\s+financeira\s+(?:[^\s.?!,;]+\s+)?(?:dif[ií]cil|complicad[oa]|apertad[oa]|ruim|delicad[oa]|p[eé]ssima)(?![a-zà-ÿ])/,
  /situa[cç][aã]o\s+financeira\s+(?:[^\s.?!,;]+\s+)?n[aã]o\s+(?:est[aá]|t[aá]|anda|[eé])\s+(?:muito\s+|nada\s+)?(?:boa|bem|legal|f[aá]cil)(?![a-zà-ÿ])/,
  // desempregado(a), dividas
  /(?:^|[^a-zà-ÿ0-9])(?:desempregad[oa]s?|sem\s+emprego|sem\s+trabalh(?:o|ar)|perdi\s+(?:o\s+|meu\s+)?emprego|fui\s+demitid[oa]|desmonetizad[oa])/,
  /(?:^|[^a-zà-ÿ0-9])(?:(?:super)?endividad[oa]s?|(?:super)?individad[oa]s?|d[ií]vidas?\s+(?:pendentes?|atrasad[oa]s?|acumulad[oa]s?)|(?:cheio|cheia|atolad[oa])\s+de\s+d[ií]vidas?|com\s+(?:muitas\s+|umas\s+|v[aá]rias\s+)?d[ií]vidas)/,
  // esperando receber / o salario / entrar dinheiro; "quando eu receber" (receber o link, o acesso, a comissao... nao conta)
  /(?:^|[^a-zà-ÿ0-9])(?:esperando|aguardando|esperar|aguardar|espero|aguardo)\s+(?:(?:pra|para|o|a|meu|minha|eu)\s+){0,3}(?:receber(?!\s+(?:o\s+|a\s+|os\s+|as\s+|meu\s+|minha\s+|seu\s+|sua\s+)?(?:link|acesso|produto|material|e-?mail|c[oó]digo|aula|v[ií]deo|mensagem|comiss|login|senha|resposta|retorno|reembolso|estorno|devolu|confirma|pedido|compra|livro|e-?book|kit|encomenda|certificado|b[oô]nus))|recebimento|sal[aá]rio|dinheiro|d[eé]cimo|entrar\s+(?:o\s+|um\s+)?dinheiro|aparecer\s+(?:o\s+|um\s+)?dinheiro|cair\s+(?:o\s+|meu\s+)?(?:sal[aá]rio|dinheiro))/,
  /(?:^|[^a-zà-ÿ0-9])quando\s+(?:eu\s+)?receber(?!\s+(?:o\s+|a\s+|os\s+|as\s+|meu\s+|minha\s+|seu\s+|sua\s+)?(?:link|acesso|produto|material|e-?mail|c[oó]digo|aula|v[ií]deo|mensagem|comiss|login|senha|resposta|retorno|reembolso|estorno|devolu|venda|confirma|pedido|compra|livro|e-?book|kit|encomenda|certificado|b[oô]nus))/,
  /(?:^|[^a-zà-ÿ0-9])recebo\s+(?:s[oó]\s+)?amanh[aã](?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])recebo\s+(?:s[oó]\s+)?(?:(?:no|dia|na|semana|m[eê]s|o)\s+){1,2}(?:\d|que\s+vem|pr[oó]xim|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|dia)/,
  /(?:^|[^a-zà-ÿ0-9])(?:vou|vai)\s+receb(?:er|e)\s+(?:s[oó]\s+)?(?:(?:no|na|dia|semana|m[eê]s|o)\s+){1,2}(?:\d|que\s+vem|pr[oó]xim|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo|dia)/,
  /(?:^|[^a-zà-ÿ0-9])s[oó]\s+(?:[^\s.?!,;]+\s+){0,4}?(?:vou\s+ter|terei|tenho|recebo|vai\s+cair|cai)\s+(?:o\s+)?(?:dinheiro|grana|sal[aá]rio)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:n[aã]o|ainda\s+n[aã]o)\s+(?:entrou|caiu|recebi)\s+(?:o\s+|meu\s+|minha\s+){0,2}sal[aá]rio/,
  /(?:^|[^a-zà-ÿ0-9])nem\s+(?:entrou|caiu)\s+(?:o\s+|meu\s+|minha\s+){0,2}(?:sal[aá]rio|dinheiro|grana)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])sal[aá]rio\s+(?:[^\s.?!,;]+\s+){0,3}?n[aã]o\s+(?:caiu|entrou|saiu)(?![a-zà-ÿ])/,
  // achei / imaginei / pensei que tinha o valor (caso Elica: "eu imaginei ter o valor na conta, mas nao tinha"); falta inteirar o dinheiro; sem capital
  /(?:^|[^a-zà-ÿ0-9])(?:achei|achava|imaginei|imaginava|pensei|pensava|jurava|acreditei)\s+(?:que\s+)?(?:eu\s+)?(?:j[aá]\s+)?(?:tinha|tivesse|teria|ter)\s+(?:o\s+|esse\s+|todo\s+o\s+)?(?:dinheiro|grana|saldo|limite|valor)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:falta|preciso|precisando|tenho\s+que|tentando|tentar|quest[aã]o\s+de|esperando|vou)\s+(?:eu\s+|s[oó]\s+)?(?:inteirar|internar|completar|juntar)\s+(?:o\s+|esse\s+|todo\s+o\s+|mais\s+)?(?:dinheiro|grana|valor)(?![a-zà-ÿ])/,
  /(?:^|[^a-zà-ÿ0-9])(?:(?:n[aã]o|n)\s+tenho|sem)\s+(?:o\s+|esse\s+|nenhum\s+)?capital(?![a-zà-ÿ])(?!\s+(?:de\s+giro|pra|para)\s)/,
]
// "Ta caro", "achei caro", valor alto, "pesa no bolso" ("meu caro", "cara de golpe" e a pergunta "e caro?" nao contam). Separado desde 29/12/2026:
// achar caro nao e dizer que falta dinheiro, entao sozinho nao libera o desconto (veja faltaDeVerdade).
const PARTES_ACHA_CARO: RegExp[] = [
  /(?:^|[^a-zà-ÿ0-9])(?:t[aá]|ta|est[aá]|muito|meio|bem|[eé]|achei|acho|ficou|fica|ficando|pouco|t[aã]o|bastante)\s+(?:muito\s+|bem\s+|meio\s+|um\s+pouco\s+)?car[oa]s?(?![a-zà-ÿ])(?!\s+de\s)(?!\s*\?)/,
  /(?:^|[^a-zà-ÿ0-9])(?:valor|pre[cç]o)\s+(?:(?:t[aá]|ta|est[aá]|[eé]|ficou|fica|muito|bem|meio|bastante|t[aã]o|um\s+pouco|pra\s+mim|para\s+mim)\s+){1,2}(?:alto|salgado|pesad[oa]|puxad[oa])(?![a-zà-ÿ])(?!\s*\?)/,
  /(?:^|[^a-zà-ÿ0-9])(?:valor|pre[cç]o)\s+(?:(?:t[aá]|ta|est[aá]|[eé]|muito)\s+)?(?:pesa|pesando)(?![a-zà-ÿ])(?!\s*\?)/,
  /(?:^|[^a-zà-ÿ0-9])(?:pesa|pesou|pesando)\s+(?:no|pro|pra|para\s+o)\s+(?:meu\s+)?bolso/,
]
function juntarPartes(partes: RegExp[]): RegExp { return new RegExp(partes.map(function(r) { return r.source }).join('|'), 'i') }
const FALTA_CLARA = juntarPartes(PARTES_DINHEIRO_CLARO)
const ACHA_CARO = juntarPartes(PARTES_ACHA_CARO)
const DINHEIRO_CLARO = juntarPartes(PARTES_DINHEIRO_CLARO.concat(PARTES_ACHA_CARO))
// Pedido de desconto ou de preco menor ("faz um desconto", "consegue valor menor?", "baixa o valor"). Conta como falar de dinheiro, mas sozinho
// nao libera o desconto no vendedor (29/12/2026, veja faltaDeVerdade).
const DESCONTO_PEDIDO = /(?:^|[^a-zà-ÿ0-9])(?:desconto|abaixar\s+(?:o\s+|um\s+pouco\s+o\s+)?(?:valor|pre[cç]o)|(?:baixa|abaixa)\s+(?:o\s+)?(?:valor|pre[cç]o)|abater|diminuir\s+o\s+(?:valor|pre[cç]o)|mais\s+barat[oa]|baratinh[oa]|fazer\s+por\s+menos|faz\s+por\s+menos|(?:pre[cç]o|valor)\s+(?:um\s+pouco\s+|mais\s+)?(?:menor|melhor|especial|mais\s+baixo)|menor\s+(?:valor|pre[cç]o))/i

// Tira do texto o que parece falta de dinheiro mas nao e: "limite de portfolio/gastos" (so "limite do cartao/de credito/do pix" conta),
// "condicao especial", "nao e caro", "o valor nao e alto".
function paraDinheiro(texto: string): string {
  return String(texto || '')
    .replace(/limite\s+d[eoa]s?\s+(?!(?:(?:meu|minha|seu|sua)\s+)?(?:cr[eé]dito|cart|pix))(?:(?:meu|minha|seu|sua)\s+)?[a-zà-ÿ]+/gi, ' ')
    .replace(/condi[cç](?:[aã]o|[oõ]es)\s+especia[a-zà-ÿ]*/gi, ' ')
    .replace(/n[aã]o\s+(?:[eé]|t[aá]|ta|est[aá]|acho|achei|ficou|fica|seria|era)\s+(?:t[aã]o\s+|muito\s+|nada\s+)?(?:car[oa]s?|alto|salgado|pesad[oa]|puxad[oa])(?![a-zà-ÿ])/gi, ' ')
}

// A pessoa disse com clareza que falta dinheiro (exportada para os testes)
export function faltaDinheiroClara(texto: string): boolean { const t = paraDinheiro(texto); return DINHEIRO_CLARO.test(t) || DESCONTO_PEDIDO.test(t) }
function falaDeDinheiro(texto: string): boolean { const t = String(texto || ''); return FALTA_DINHEIRO.test(t) || faltaDinheiroClara(t) }

// ---------- SO QUEM NAO TEM O VALOR (ordem do Breno, 29/12/2026, caso Marcel) ----------
// Ele gerou o Pix e escreveu "estou com medo de pagar esse valor. So estou com 430,00 na conta, e vai me fazer falta depois". A mentoria custa
// R$ 297: ele tinha o valor, e o Junior ofereceu os R$ 197. Agora o desconto so sai para quem diz que tem pouco dinheiro ou que nao tem o valor
// total. Se a pessoa diz QUANTO tem, o sistema compara com o preco (vale mais que a leitura da IA). Achar caro, pedir desconto ou ter medo de
// pagar, sem dizer que falta dinheiro, nao libera.
const PRECO_MENTORIA = 297
const POR_EXTENSO: Record<string, number> = { trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000 }
const QUANTIA = '(R\\$\\s*)?(\\d{1,3}(?:\\.\\d{3})+|\\d+|' + Object.keys(POR_EXTENSO).join('|') + ')(,\\d{1,2})?(\\s*mil(?![a-zà-ÿ]))?(\\s*(?:reais|real|contos?|pilas?)(?![a-zà-ÿ]))?'
const ENTRE = '(?:(?:s[oó]|apenas|somente|uns|umas|aqui|agora|hoje|ainda|no|momento|na|conta|banco|pix|cart[aã]o|exatos|exatamente|quase|cerca|de|saldo|limite|guardad[oa]s?|livres?)\\s+){0,5}'
const TEM_QUANTIA = new RegExp('(^|[^a-zà-ÿ0-9])((?:n[aã]o|n|nem|nunca)\\s+(?:eu\\s+)?)?(?:(?:tenho|sobrou|sobraram|restou|restam|me\\s+resta)\\s+|(?:s[oó]\\s+)?tem\\s+|(?:estou|t[oô]|to|tou|fiquei|ando)\\s+(?:s[oó]\\s+)?com\\s+|saldo\\s+(?:(?:[eé]|est[aá]|t[aá])\\s+)?(?:de\\s+)?)' + ENTRE + QUANTIA + '(?=([^.!?\\n]{0,40}))', 'gi')
// "430 de divida", "500 pra receber", "300 dia 10", "430 pra pagar de luz", "500 seguidores": nao e dinheiro na mao
const NAO_E_NA_MAO = /^\s*(?:de|em|pra|para|p\/|a)\s+(?:(?:o|a|meu|minha|pagar|uma?)\s+){0,2}(?:d[ií]vidas?|contas?(?!\s+(?:corrente|banc))|boletos?|aluguel|parcelas?|fatura|receber|pagar|quitar|renda|sal[aá]rio|benef[ií]cio|aposentadoria)|negativ|por\s+(?:m[eê]s|dia|semana)|devendo|atrasad|(?:^|\s)dia\s+\d|amanh[aã]|que\s+vem|pr[oó]xim|quando/i
// Quanto a pessoa diz que tem agora (null = nao disse)
export function quantoTem(texto: string): number | null {
  let maior: number | null = null
  for (const m of Array.from(String(texto || '').matchAll(TEM_QUANTIA))) {
    const [, , negou, cifrao, bruto, centavos, mil, moeda, resto] = m
    if (negou || NAO_E_NA_MAO.test(resto || '')) continue
    // Sem R$, centavos ou "reais", so vale se a frase acaba ali ou fala da conta ("so tenho 430", "tenho 430 na conta"), nunca "tenho 500 seguidores"
    if (!cifrao && !centavos && !moeda && !/^\s*(?:$|[,;)]|(?:e|mas|mais|s[oó]|aqui|agora|hoje|livres?|guardad[oa]s?)(?![a-zà-ÿ])|(?:n[ao]|em|de)\s+(?:minha\s+|meu\s+)?(?:conta|banco|pix|cart[aã]o|carteira|saldo|limite))/i.test(resto || '')) continue
    const n = (POR_EXTENSO[bruto.toLowerCase()] || Number(bruto.replace(/\./g, ''))) * (mil ? 1000 : 1)
    if (isFinite(n) && (maior === null || n > maior)) maior = n
  }
  return maior
}
// O que ela disse agora mostra que ela tem o valor da mentoria? Vale a ultima quantia que ela contou.
function temOValor(falas: string[]): boolean {
  const q = falas.map(quantoTem).filter(function(v) { return v !== null }) as number[]
  return q.length > 0 && q[q.length - 1] >= PRECO_MENTORIA
}
// Tem pouco dinheiro ou nao tem o valor total. "Ta caro" e "faz um desconto" sozinhos nao contam.
const FALTA_MESMO = /(?:^|[^a-zà-ÿ])(sem|n[aã]o\s+(tenho|tem|t[oô]|estou|to|consigo|posso|dou|vou\s+conseguir|vou\s+ter)|falta|faltando|zerad\w*|quebrad\w*|dif[ií]cil)\s+[^.?!\n]{0,28}(dinheiro|grana|valor|condi[cç]|pagar|bolso|din|saldo|limite)|dinheiro\s+(t[aá]|est[aá]|anda|ta)\s+(curto|apertad\w*|escasso)|\b(apertad[oa]|desempregad[oa]|sem emprego|sem trabalho|quando (eu )?receber)\b/i
export function faltaDeVerdade(texto: string): boolean {
  const v = quantoTem(texto)
  if (v !== null && v >= PRECO_MENTORIA) return false
  if (v !== null && /(?:^|[^a-zà-ÿ])(?:s[oó]|apenas|somente)(?![a-zà-ÿ])/i.test(texto)) return true
  const t = paraDinheiro(texto)
  return FALTA_CLARA.test(t) || FALTA_MESMO.test(t)
}
// Achou caro ou pediu desconto, sem dizer que falta dinheiro
function soAchouCaro(falas: string[]): boolean {
  const t = paraDinheiro(falas.join('\n'))
  return ACHA_CARO.test(t) || DESCONTO_PEDIDO.test(t)
}

export function falouDeDinheiro(linhasAsc: any[]): boolean {
  return (linhasAsc || []).some(function(m: any) {
    return m && m.direction === 'in' && m.type !== 'system' && falaDeDinheiro(corpo(m))
  })
}

function jaOfereceuDesconto(linhasAsc: any[]): boolean {
  return (linhasAsc || []).some(function(m: any) { return m && m.direction !== 'in' && /desconto/i.test(corpo(m)) && /(ajudaria|ajudar[aá]|ajuda).{0,40}(entrar|fechar)|(entrar|fechar) agora|R\$\s?197/i.test(corpo(m)) })
}

// A resposta fala de desconto (ou do valor/link do desconto)?
export function falaDeDesconto(texto: string): boolean { return /desconto|R\$\s?197|icnB8VD8AfKqIV1SHX3h/i.test(texto || '') }

// ---------- HORA CERTA DO DESCONTO (ordem do Breno, 23/12/2026, caso Eneas) ----------
// Ele disse "no momento nao tem condicoes" (era a hora do desconto e o Junior so se despediu). Duas horas depois voltou, gerou outro Pix e disse
// "Quero continuar": ia pagar os R$ 297 e o Junior ofereceu os R$ 197 por causa da frase antiga. Agora, no vendedor, o desconto so sai em resposta
// a mensagem em que a pessoa diz que nao vai dar por causa de dinheiro. Quem diz que quer continuar ou pagar segue com os R$ 297.
// Desde 29/12/2026 (caso Marcel) "por causa de dinheiro" = tem pouco dinheiro ou nao tem o valor total (faltaDeVerdade e temOValor, acima).
const NEGA_PAGAR = /(?:^|[^a-zà-ÿ])(?:n[aã]o|n|nem|nunca)\s+(?:(?:eu|vou|quero|posso|consigo|pretendo|consegui|conseguir|tenho|tinha|como|mais|estou|t[oô]|to|d[aá]|deu)\s+)*(?:continuar|prosseguir|seguir|finalizar|concluir|terminar|pagar|comprar|entrar|participar|fechar|adquirir|fazer|quero|vou|posso|consigo|pretendo|consegui|recebi|caiu|entrou|tenho|d[aá])[^.,;!?\n]*/gi
const QUER_PAGAR = /(?:^|[^a-zà-ÿ])(?:(?:quero|vou|vamos|pretendo|desejo|gostaria\s+de|decidi|resolvi)\s+(?:(?:sim|mesmo|muito|agora|j[aá]|poder|querer|ent[aã]o|hoje)\s+){0,2}(?:continuar(?!\s+(?:pensando|tentando|procurando|olhando|vendo|orando|esperando|estudando|assistindo|aprendendo|perguntando|trabalhando|(?:o\s+)?meu\s+curso|(?:as|minhas)\s+aulas))|prosseguir|seguir\s+(?:em\s+frente|com)|dar\s+continuidade|finalizar|concluir|terminar|pagar|comprar|entrar(?!\s+(?:no|na|nos|nas|em|ao|pelo|pela)\s+(?:meu\s+|minha\s+|seu\s+|site|grupo|aplicativo|app|plataforma|conta|cakto|kiwify|face|insta|e-?mail|aula|live|link|zoom|painel))|participar|fechar|garantir|adquirir|me\s+inscrever|fazer\s+(?:(?:o|a|minha|meu|esse|essa)\s+)?(?:pagamento|pix|inscri[cç][aã]o|compra|mentoria))|como\s+(?:eu\s+)?(?:fa[cç]o|fasso)\s+(?:o|esse|meu)\s+(?:pagamento|pix)|como\s+(?:eu\s+)?(?:fa[cç]o|fasso)\s+(?:pra|para|p)\s+(?:pagar|comprar|continuar|finalizar|concluir|entrar(?!\s+(?:no|na|nos|nas|em|ao|pelo|pela)\s+(?:meu\s+|minha\s+|seu\s+|site|grupo|aplicativo|app|plataforma|conta|cakto|kiwify|face|insta|e-?mail|aula|live|link|zoom|painel))|participar)|(?:manda|mande|mandar|envia|envie|enviar|me\s+passa|me\s+passe)\s+(?:(?:o|a|aqui|esse|novamente|de\s+novo)\s+){0,2}(?:link|pix|chave)(?!\s+(?:do|da|pra|para|de)\s+(?:[^\s.?!,;]+\s+){0,4}?(?:grupo|aplicativo|app|plataforma|aulas?|live|acess[a-z]*|senha|p[aá]gina|site)))(?![a-zà-ÿ])/i
// Fala de outra compra (Estrutura Express, plano, anuncio) ou de parcela ja combinada: nao e a compra da mentoria
const OUTRA_COMPRA = /estrutura|express|(?:^|\s)planos?(?![a-zà-ÿ])|an[uú]nci|parcela|cr[eé]ditos/i
const PEDE_LINK_DEPOIS = /(?:depois|amanh[aã]|mais\s+tarde)\s+(?:(?:voc[eê]|vc|me)\s+){0,2}(?:manda|mande|envia|envie|passa)/i
const CONSEGUIU_DINHEIRO = /(?:^|[^a-zà-ÿ])(?:(?:consegui|arrumei|juntei|recebi|caiu|entrou|j[aá]\s+tenho|agora\s+(?:eu\s+)?tenho)\s+(?:(?:o|a|meu|todo|esse|as)\s+){0,2}(?:dinheiro|grana|valor|sal[aá]rio|condi[cç][oõ]es)|agora\s+(?:eu\s+)?(?:d[aá]|vai\s+dar|posso|consigo)(?:\s+(?:pra|para))?(?:\s+eu)?\s+(?:pagar|comprar|continuar|fazer|entrar))(?![a-zà-ÿ])/i
const PAGA_DEPOIS = /amanh[aã]|depois|mais\s+tarde|(?:semana|m[eê]s|ano)\s+que\s+vem|pr[oó]xim[oa]|(?:^|\s)dia\s+\d|quando|assim\s+que|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo/i

// Quer continuar a compra ou pagar? Pergunta ("posso pagar no Pix?") e duvida, nao decisao; "como faco para pagar?" e decisao.
function querPagar(texto: string): boolean {
  if (OUTRA_COMPRA.test(String(texto || ''))) return false
  const t = String(texto || '').replace(NEGA_PAGAR, ' ')
  const semPergunta = t.replace(/[^.?!\n]*\?/g, function(q) { return /como\s+(?:eu\s+)?(?:fa[cç]o|fasso)|link|chave/i.test(q) ? q : ' ' })
  return QUER_PAGAR.test(semPergunta) || CONSEGUIU_DINHEIRO.test(semPergunta)
}
// ---------- LEITURA PELO SENTIDO (27/12/2026, caso Elica; a IA fica em lib/juniorLeituraDesconto.ts) ----------
// A lista de frases sempre deixa alguem de fora. Quando ela nao reconhece o que a pessoa disse, a IA le e o resultado fica guardado na propria
// mensagem (so na memoria, nao vai para o banco): dai em diante todas as regras do desconto abaixo seguem essa leitura.
export type LeituraDesconto = 'falta_dinheiro' | 'quer_pagar' | 'outro'
function ultimaDaPessoa(linhasAsc: any[]): any {
  const l = (linhasAsc || []).filter(function(m: any) { return m && m.type !== 'system' })
  const u = l[l.length - 1]
  return u && u.direction === 'in' ? u : null
}
export function guardarLeitura(linhasAsc: any[], leitura: LeituraDesconto | ''): void {
  const u = ultimaDaPessoa(linhasAsc)
  if (u && leitura) u.leituraDesconto = leitura
}
function leituraGuardada(linhasAsc: any[]): LeituraDesconto | '' { return ultimaDaPessoa(linhasAsc)?.leituraDesconto || '' }

// Vale a pena pedir a leitura? So para quem pode receber o desconto, ainda nao recebeu a oferta e disse algo que a lista de frases nao resolve.
// Nao pede em so cumprimento ou "ok", em pedido de devolucao, em conversa com outra oferta, nem para quem disse curto e claro que quer pagar.
const SO_CUMPRIMENTO = /^(?:[^a-zà-ÿ0-9]|(?:oi+|ol[aá]|bom|boa|dia|tarde|noite|a|paz|do|de|senhor|jesus|deus|am[eé]m|gl[oó]ria|tudo|bem|sim|ok|okay|certo|t[aá]|obrigad[oa]|irm[aã]o|breno|j[uú]nior|voc[eê]|vc|e)(?![a-zà-ÿ0-9]))*$/i
export function precisaLerDesconto(linhasAsc: any[], liberado: boolean): boolean {
  if (!liberado || jaOfereceuDesconto(linhasAsc) || temOutraOferta(linhasAsc)) return false
  const juntas = falasAtuais(linhasAsc).join('\n')
  if (!juntas || SO_CUMPRIMENTO.test(juntas) || FALA_DE_DEVOLUCAO.test(juntas) || OUTRA_OFERTA.test(juntas)) return false
  if (temOValor(falasAtuais(linhasAsc))) return false // a conta ja respondeu
  if (perguntaDescontoNaHora('', linhasAsc, true) === PERGUNTA_DESCONTO) return false
  return !(querPagarAgora(linhasAsc) === 'agora' && juntas.length <= 45 && !/dinheiro|grana|valor|saldo|limite|receb|sal[aá]rio|junta|inteira/i.test(juntas))
}
// A conversa como a IA le: ate 10 mensagens de antes e, separadas, as que a pessoa mandou agora
export function conversaParaLeitura(linhasAsc: any[]): string {
  const agora = falasAtuais(linhasAsc)
  if (!agora.length) return ''
  const l = (linhasAsc || []).slice(0, comecoDoAgora(linhasAsc)).filter(function(m: any) { return m && m.type !== 'system' })
  const antes = l.filter(function(m: any) { return corpo(m) }).slice(-10).map(function(m: any) { return (m.direction === 'in' ? 'PESSOA: ' : 'NOS: ') + corpo(m).replace(/\s+/g, ' ').slice(0, 300) })
  return (antes.length ? 'ANTES:\n' + antes.join('\n') + '\n\n' : '') + 'AGORA:\n' + agora.map(function(t) { return 'PESSOA: ' + t.replace(/\s+/g, ' ').slice(0, 700) }).join('\n')
}

// A pessoa disse AGORA (desde a nossa ultima mensagem) que nao vai dar por causa de dinheiro, e nao decidiu pagar logo depois?
export function dinheiroAgora(linhasAsc: any[]): boolean {
  const f = falasAtuais(linhasAsc)
  if (temOValor(f)) return false // disse quanto tem, e da para pagar (vale mais que a leitura da IA)
  const lida = leituraGuardada(linhasAsc)
  if (lida) return lida === 'falta_dinheiro'
  let i = -1
  f.forEach(function(t, k) { if (faltaDeVerdade(t) && !CONSEGUIU_DINHEIRO.test(t.replace(NEGA_PAGAR, ' '))) i = k })
  return i >= 0 && !f.slice(i + 1).some(querPagar)
}
// A pessoa disse AGORA que quer continuar a compra ou pagar ('depois' = marcou para outro dia)?
export function querPagarAgora(linhasAsc: any[]): '' | 'agora' | 'depois' {
  if (dinheiroAgora(linhasAsc)) return ''
  const f = falasAtuais(linhasAsc).filter(querPagar)
  if (!f.length) return ''
  const pedeLink = f.some(function(t) { return /(?:manda|mande|mandar|envia|envie|enviar|passa|passe)[^.?!\n]{0,20}(?:link|pix|chave)/i.test(t) && !PEDE_LINK_DEPOIS.test(t) })
  return !pedeLink && f.some(function(t) { return PAGA_DEPOIS.test(t) }) ? 'depois' : 'agora'
}
// A equipe ofereceu outro valor ou cupom nesta conversa (ex.: "cupom de 97 reais")? Ai o link de R$ 297 nao sai sozinho.
function temOutraOferta(linhasAsc: any[]): boolean {
  return (linhasAsc || []).some(function(m: any) { return m && m.direction !== 'in' && m.type !== 'system' && /cupo[mn]|(?:^|\s)por\s+(?:s[oó]\s+|apenas\s+)?R\$\s*(?!(?:197|297)(?![0-9]))\d{2,4}(?![0-9])/i.test(corpo(m)) })
}
// Para quem quer continuar: o valor normal e o link normal
export const MENSAGEM_LINK_NORMAL = 'O valor da mentoria é R$ 297, no Pix ou no cartão. É só concluir por aqui:\n\n' + LINK_PAGAMENTO + '\n\nAssim que finalizar o pagamento me avisa aqui 🙏'

// Linha das instrucoes do vendedor com o momento da conversa (a frase de agora vale mais que a de antes)
export function linhaMomentoDesconto(linhasAsc: any[], liberado: boolean): string {
  if (jaOfereceuDesconto(linhasAsc) || temOutraOferta(linhasAsc)) return ''
  if (liberado && leituraGuardada(linhasAsc) === 'falta_dinheiro') return 'MOMENTO DA CONVERSA (PRIORIDADE MAXIMA): ela acabou de dizer que falta dinheiro para comprar AGORA. Esta e a hora do desconto. Se ela tambem perguntou alguma coisa, responda antes em UMA frase curta. Termine a mensagem com esta pergunta, exatamente assim: "' + PERGUNTA_DESCONTO + '" Nao se despeca, nao diga "quando estiver pronta me chame" e nao mande link nenhum nesta mensagem.'
  const q = querPagarAgora(linhasAsc)
  if (q === 'agora') return 'MOMENTO DA CONVERSA (PRIORIDADE MAXIMA): ela acabou de dizer que quer continuar a compra ou pagar. O valor e o normal, R$ 297: NAO fale de desconto nem de R$ 197, mesmo que antes ela tenha dito que estava sem dinheiro. Mande nesta mensagem o link ' + LINK_PAGAMENTO + ' (so o link, sozinho na linha) e diga "Assim que finalizar o pagamento me avisa aqui 🙏". Se ela tambem fez uma pergunta, responda antes em uma frase. (So se ela estiver falando de outra coisa, como entrar no aplicativo, no grupo ou nas aulas, ou disser que ja pagou, siga as outras regras.)'
  if (q === 'depois') return 'MOMENTO DA CONVERSA (PRIORIDADE MAXIMA): ela disse que vai pagar em outro momento. O valor e o normal, R$ 297: NAO fale de desconto nem de R$ 197. Aceite com carinho em uma frase, sem insistir.'
  const falas = falasAtuais(linhasAsc)
  if (temOValor(falas)) return 'MOMENTO DA CONVERSA (PRIORIDADE MAXIMA): ela contou quanto tem, e da para pagar a mentoria (R$ 297). O que segura e o medo ou a duvida, NAO a falta de dinheiro. NAO ofereca outro valor e nao escreva a palavra "desconto" nem R$ 197. Acolha o receio em UMA frase curta e responda com UMA ou duas coisas da secao OBJECOES ou da mentoria que tirem esse receio (ex.: paga uma vez so, acesso vitalicio, garantia de 7 dias, suporte individual). Sem pressionar, sem prometer ganho e sem dizer que ela "tem o dinheiro". Se fizer uma pergunta, que seja sobre o receio dela.'
  if (!dinheiroAgora(linhasAsc) && soAchouCaro(falas)) return 'MOMENTO DA CONVERSA (PRIORIDADE MAXIMA): ela achou caro ou pediu um valor menor, mas NAO disse que falta dinheiro. NAO ofereca outro valor e nao escreva a palavra "desconto" nem R$ 197. Diga com carinho que o valor e R$ 297, pago uma vez so, com acesso vitalicio, e pergunte se ela consegue pagar esse valor agora. Se ela tambem perguntou outra coisa, responda antes em uma frase.'
  if (liberado && !dinheiroAgora(linhasAsc) && falouDeDinheiro(linhasAsc)) return 'MOMENTO DA CONVERSA (PRIORIDADE MAXIMA): ela falou de falta de dinheiro antes, mas nao agora. NAO ofereca desconto nesta mensagem: responda so o que ela disse agora. O desconto so entra se ela disser de novo que nao vai dar para pagar.'
  return ''
}

// O desconto pode aparecer nesta conversa? Sim se a oferta ja foi feita antes (continua de onde parou) ou se a pessoa pode receber
// o desconto (liberado = gerou Pix ou teve o cartao recusado na mentoria) E falou de falta de dinheiro. soAgora (vendedor): a falta de
// dinheiro tem que estar no que ela disse agora, nao numa mensagem antiga.
export function descontoPermitido(linhasAsc: any[], liberado: boolean, soAgora: boolean = false): boolean {
  return jaOfereceuDesconto(linhasAsc) || (liberado && (soAgora ? dinheiroAgora(linhasAsc) : falouDeDinheiro(linhasAsc)))
}

// "Duvida nenhuma", "nao tenho duvida", "nao e duvida": a pessoa ja disse que nao tem duvida
const SEM_DUVIDA = /d[uú]vida\s+nenhuma|nenhuma\s+d[uú]vida|sem\s+d[uú]vidas?|n[aã]o\s+(?:tenho|tem|ficou|tive)\s+(?:nenhuma\s+)?d[uú]vidas?|n[aã]o\s+[eé]\s+d[uú]vida/i

const VALOR_NORMAL = 'O valor da mentoria é R$ 297, pago uma vez só, com acesso vitalício e garantia de 7 dias 🙏'

// Tira da resposta qualquer parte de desconto quando o desconto nao e permitido. Se a conversa ja estava no meio da oferta, nao mexe.
// (O WhatsApp pede antes outra resposta ao modelo; isto e so a ultima trava.) Se nada sobrar, uma frase que nao repete a conversa:
//  - a pessoa quer continuar ou pagar (soAgora, vendedor): o valor normal e o link normal;
//  - a pessoa falou de dinheiro (mas o desconto nao e para ela): acolhe e deixa a porta aberta, uma vez so;
//  - "Posso te ajudar com alguma duvida sobre a mentoria?" so se nenhuma mensagem nossa ja falou de duvida (caso Josiel: o fluxo ja tinha
//    perguntado "Ficou alguma duvida?") e a pessoa nao disse que nao tem duvida;
//  - senao, nada (a equipe fica sabendo).
export function barrarDescontoSemPedido(texto: string, linhasAsc: any[], liberado: boolean = false, soAgora: boolean = false): string {
  if (!texto) return texto
  if (!falaDeDesconto(texto)) return texto
  if (descontoPermitido(linhasAsc, liberado, soAgora)) return texto
  if (soAgora && querPagarAgora(linhasAsc) === 'agora' && !temOutraOferta(linhasAsc)) return MENSAGEM_LINK_NORMAL
  const sobra = limpar(texto)
  if (sobra) return sobra
  const ja = function(re: RegExp) { return (linhasAsc || []).some(function(m: any) { return m && m.direction !== 'in' && re.test(corpo(m)) }) }
  if (soAgora && !dinheiroAgora(linhasAsc) && (temOValor(falasAtuais(linhasAsc)) || soAchouCaro(falasAtuais(linhasAsc)))) return ja(/pago uma vez s[oó], com acesso/i) ? '' : VALOR_NORMAL
  if (falouDeDinheiro(linhasAsc)) return ja(/Quando fizer sentido pra voc/i) ? '' : 'Entendo. Quando fizer sentido pra você, é só me chamar aqui 🙏'
  const disseSemDuvida = (linhasAsc || []).some(function(m: any) { return m && m.direction === 'in' && SEM_DUVIDA.test(corpo(m)) })
  if (!ja(/d[uú]vida/i) && !disseSemDuvida) return 'Posso te ajudar com alguma dúvida sobre a mentoria? 🙏'
  return ''
}

// ---------- Pergunta do desconto NA HORA (caso Josiel, 16/12/2026) ----------
// Quem pode receber o desconto (gerou Pix ou teve o cartao recusado) e ACABOU de dizer que faltou dinheiro recebe a pergunta do desconto
// nesta resposta, em vez de o Junior perguntar de novo se teve problema no pagamento ou se ficou duvida. Nao vale quando: o modelo ja
// falou de desconto (ou a oferta ja foi feita), a resposta tem marca de acao ou outro link (o link normal da mentoria pode), a pessoa pediu
// o link, falou de reembolso ou cancelamento, citou outra oferta (o cupom de 97 de um disparo, "desconto de 200") ou fez outra pergunta
// que o modelo precisa responder ("aceita boleto?").
const FALA_DE_DEVOLUCAO = /reembols|estorn|devolu|devolv|dinheiro\s+de\s+volta|de\s+volta\s+(?:o\s+|meu\s+)?dinheiro|cancel/i
const OUTRA_OFERTA = /cupo[mn]|culpom|(?:desconto|valor|pre[cç]o|oferta|promo[cç][aã]o)\s+(?:[^\s.?!,;]+\s+){0,3}?(?:R\$\s*|\$\s*)?(?!(?:197|297)(?![0-9]))\d{2,4}(?![0-9])|(?:^|[^a-zà-ÿ])por\s+(?:s[oó]\s+|apenas\s+)?(?:R\$\s*|\$\s*)?(?!(?:197|297)(?![0-9]))\d{2,4}(?![0-9])/i
const PEDIU_O_LINK = /(?:^|[^a-zà-ÿ])(?:link|me\s+manda|mande|me\s+envia|envie|reenvia|manda\s+de\s+novo)(?![a-zà-ÿ])/i
const PERGUNTA_DE_PRECO = /desconto|valor|pre[cç]o|car[oa]|barat|abaix|quanto|promo|R\$/i

// Onde comeca o "agora" da pessoa: depois da nossa ultima mensagem. Aviso do sistema nao conta como mensagem nossa.
// Na primeira resposta do Junior depois do fluxo, as mensagens automaticas do fluxo tambem nao contam (27/12/2026, caso Leonardo): ele escreveu
// "estou esperando entrar o dinheiro", o fluxo mandou "Ficou alguma duvida?" no mesmo minuto e a frase ficava para tras, sem resposta.
// Ai o "agora" comeca no modelo que abriu o fluxo ("esta ai?").
const FLUXO_PASSOU = /o fluxo passou a conversa/i
function comecoDoAgora(linhasAsc: any[]): number {
  const l = linhasAsc || []
  let i = l.length
  while (i > 0 && (!l[i - 1] || l[i - 1].type === 'system' || l[i - 1].direction === 'in')) i--
  if (i === 0) return 0
  if (!l.slice(i).some(function(m: any) { return m && m.type === 'system' && FLUXO_PASSOU.test(corpo(m)) })) return i
  for (let k = i - 1; k >= 0; k--) {
    const m = l[k]
    if (!m || m.type === 'system' || m.direction === 'in') continue
    if (m.sent_by) return i // alguem da equipe escreveu no meio: vale a mensagem dela
    if (m.type === 'template') return k + 1
  }
  return i
}
// Mensagens da pessoa no "agora" dela
function falasAtuais(linhasAsc: any[]): string[] {
  return (linhasAsc || []).slice(comecoDoAgora(linhasAsc)).filter(function(m: any) { return m && m.type !== 'system' && m.direction === 'in' })
    .map(function(m: any) { return corpo(m).replace(/^\[audio transcrito\]\s*/i, '') }).filter(Boolean)
}

// Toda pergunta ("?") precisa ser curta e sobre desconto, valor ou preco. Outra pergunta ("aceita boleto?") o modelo responde.
function soPerguntaDePreco(texto: string): boolean {
  const perguntas = String(texto || '').match(/[^.?!\n]*\?/g) || []
  return perguntas.every(function(q) { const t = q.trim(); return t.length <= 60 && PERGUNTA_DE_PRECO.test(t) })
}

export function perguntaDescontoNaHora(texto: string, linhasAsc: any[], liberado: boolean): string {
  if (!liberado) return texto
  const t = String(texto || '')
  if (falaDeDesconto(t) || /\[\[(?!(?:FIM|PARTE)\]\])/i.test(t) || /https?:\/\//i.test(t.split(LINK_PAGAMENTO).join(''))) return texto
  if (jaOfereceuDesconto(linhasAsc)) return texto
  const atuais = falasAtuais(linhasAsc)
  if (!atuais.length || !dinheiroAgora(linhasAsc)) return texto
  const juntas = atuais.join('\n')
  const limpo = paraDinheiro(juntas)
  const lida = leituraGuardada(linhasAsc) === 'falta_dinheiro'
  if (!lida && !FALTA_CLARA.test(limpo) && !atuais.some(function(f) { return quantoTem(f) !== null && faltaDeVerdade(f) })) return texto
  if (FALA_DE_DEVOLUCAO.test(juntas) || OUTRA_OFERTA.test(juntas)) return texto
  // "Me ajuda com um link promocional?" pede desconto, nao o link normal
  if (PEDIU_O_LINK.test(juntas) && !(lida && /promo|desconto/i.test(juntas))) return texto
  // Fez outra pergunta junto: a resposta do modelo fica e a pergunta do desconto entra no fim (so com a leitura confirmando a falta de dinheiro)
  if (!soPerguntaDePreco(juntas)) return lida ? comPerguntaDoDesconto(t) : texto
  return PERGUNTA_DESCONTO
}
// Tira da resposta o link normal, as perguntas e a despedida, e termina com a pergunta do desconto
function comPerguntaDoDesconto(texto: string): string {
  const fica = texto.replace(/\[\[(?:FIM|PARTE)\]\]/gi, '\n\n').split(/\n{2,}/).map(function(p) {
    if (/https?:\/\/|assim que (?:finalizar|concluir)|:\s*$/i.test(p)) return ''
    return (p.match(/[^.!?\n]+[.!?]*[^\S\n]*(?:[^a-zà-ÿ0-9.!?\n]+(?=\s|$))?|\n/gi) || []).filter(function(f) { return f.indexOf('?') < 0 && !/quando\s+(?:voc[eê]\s+|vc\s+)?(?:estiver|quiser|puder|sentir|fizer)|(?:[eé]\s+)?s[oó]\s+(?:me\s+)?chamar|disposi[cç][aã]o/i.test(f) }).join('').trim()
  }).filter(function(p) { return /[a-zà-ÿ]/i.test(p) })
  return fica.concat([PERGUNTA_DESCONTO]).join('\n\n')
}


// Quem perguntou como paga ou disse que quer continuar recebe o link nesta mensagem: o modelo as vezes so perguntava
// "Quer que eu te mande o link?" para quem ja tinha pedido para pagar (23/12/2026). So troca essa pergunta; o resto da resposta fica.
const PERGUNTA_DO_LINK = /[^.!?\n]*(?:quer|posso|gostaria|deseja|prefere)[^.!?\n]*(?:mand|envi|pass)[^.!?\n]*link[^.!?\n]*\?/i
export function linkNaHora(texto: string, linhasAsc: any[]): string {
  const t = String(texto || '')
  if (!PERGUNTA_DO_LINK.test(t) || /https?:\/\//i.test(t) || /\[\[(?!(?:FIM|PARTE)\]\])/i.test(t)) return texto
  if (querPagarAgora(linhasAsc) !== 'agora' || jaOfereceuDesconto(linhasAsc) || temOutraOferta(linhasAsc)) return texto
  const p = t.match(PERGUNTA_DO_LINK) as RegExpMatchArray
  const antes = t.slice(0, p.index).replace(/ +$/, ''), depois = t.slice(Number(p.index) + p[0].length)
  const espaco = antes && !antes.endsWith('\n') && !p[0].startsWith('\n') ? ' ' : ''
  return (antes + espaco + 'É só concluir por aqui:\n\n' + LINK_PAGAMENTO + '\n\nAssim que finalizar o pagamento me avisa aqui 🙏' + depois).trim()
}

// ---------- Quem pode receber o desconto (ordem do Breno, 15/12/2026) ----------
// So quem GEROU um Pix (ou boleto) ou teve o CARTAO RECUSADO na compra da MENTORIA. Carrinho abandonado sozinho (so preencheu os
// dados, sem gerar pagamento) NAO libera. Fonte: o fluxo "Pendente" do numero de Recuperacao (wa_seq_runs guarda o evento da Hubla
// e o metodo, pelo telefone) e, pelo e-mail desses fluxos, os eventos da Hubla (o mesmo fluxo nao abre de novo em 24 h, entao o Pix
// gerado logo depois do carrinho abandonado so aparece em hubla_events).
const DIAS_DESCONTO = 60
function semAcentoMin(s: string): string { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() }
function ehMentoria(produto: any): boolean { const p = semAcentoMin(produto); return !p || p.indexOf('mentoria') >= 0 || p.indexOf('prospero') >= 0 }
function variantesWa(wa: string): string[] {
  const d = String(wa || '').replace(/\D/g, '')
  const m = d.match(/^55(\d{2})(9?)(\d{8})$/)
  if (!m) return d ? [d] : []
  return ['55' + m[1] + '9' + m[3], '55' + m[1] + m[3]]
}
export async function gerouPagamentoMentoria(db: any, waId: string): Promise<boolean> {
  try {
    const vars = variantesWa(waId)
    if (!vars.length) return false
    const desde = new Date(Date.now() - DIAS_DESCONTO * 86400000).toISOString()
    const r = await db.from('wa_seq_runs').select('event_type, email, data').in('wa_id', vars).eq('is_test', false).gte('created_at', desde).order('created_at', { ascending: false }).limit(30)
    const emails: string[] = []
    for (const x of (r.data || []) as any[]) {
      if (!ehMentoria(x.data && x.data.produto)) continue
      if (x.event_type === 'invoice.created' || x.event_type === 'invoice.payment_failed') return true
      const e = String(x.email || '').trim().toLowerCase()
      if (e && emails.indexOf(e) < 0) emails.push(e)
    }
    if (!emails.length) return false
    // Eventos da Hubla pelo e-mail (sem plano = nao e compra de plano da plataforma)
    const h = await db.from('hubla_events').select('id').eq('provider', 'hubla').in('email', emails).in('event_type', ['invoice.created', 'invoice.payment_failed']).is('plano', null).gte('created_at', desde).limit(1)
    return ((h.data || []) as any[]).length > 0
  } catch (e) {
    console.error('[desconto] gerouPagamentoMentoria:', String((e as any)?.message || e).slice(0, 120))
    return false
  }
}
