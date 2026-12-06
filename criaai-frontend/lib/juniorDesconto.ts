// Trava do desconto da mentoria (ordem do Breno): o link de R$ 197 so sai depois de DUAS confirmacoes da pessoa
// (1: "o desconto ajudaria?" -> sim; 2: "fica R$ 197, posso mandar o link?" -> sim).
// Esta funcao so DECIDE o texto final quando o modelo escreveu o link cedo demais. Ela olha a conversa inteira (inclusive a mensagem
// atual da pessoa, que e a resposta a ultima pergunta) e nunca repete uma pergunta que ja foi feita.

export const LINK_DESCONTO_ID = 'icnB8VD8AfKqIV1SHX3h'
export const PERGUNTA_DESCONTO = 'Se eu conseguir um desconto para você, isso te ajudaria a entrar agora? 🙏'
export const CONFIRMA_DESCONTO = 'Então a mentoria fica por R$ 197. Posso te mandar o link para você garantir a sua vaga? 🙏'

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
    .filter(function(x) { return x.trim() && x.indexOf(LINK_DESCONTO_ID) < 0 && !/desconto|R\$\s?197|assim que (finalizar|concluir)/i.test(x) })
    .join('\n\n')
    .trim()
}

// linhasAsc: mensagens da conversa em ordem cronologica, JA incluindo a mensagem atual da pessoa (a ultima 'in').
export function decidirDesconto(textoModelo: string, linhasAsc: any[], primeiro: string): string {
  if (textoModelo.indexOf(LINK_DESCONTO_ID) < 0) return textoModelo
  const l = linhasAsc.filter(function(m) { return m.type !== 'system' })
  let iUltIn = -1
  for (let k = l.length - 1; k >= 0; k--) { if (l[k].direction === 'in') { iUltIn = k; break } }
  const atual = iUltIn >= 0 ? corpo(l[iUltIn]).replace(/^\[audio transcrito\]\s*/i, '') : ''

  // ultima pergunta "o desconto ajudaria?" e ultima confirmacao do valor "fica R$ 197, posso mandar o link?"
  let iPerg = -1
  for (let k = l.length - 1; k >= 0; k--) { if (l[k].direction === 'out' && /desconto/i.test(corpo(l[k])) && /(ajudaria|ajudar[aá]|ajuda).{0,40}entrar|entrar agora/i.test(corpo(l[k]))) { iPerg = k; break } }
  let iVal = -1
  if (iPerg >= 0) { for (let k = l.length - 1; k > iPerg; k--) { if (l[k].direction === 'out' && /197/.test(corpo(l[k])) && /link/i.test(corpo(l[k]))) { iVal = k; break } } }
  const respondeuDepois = function(i: number) { return i >= 0 && iUltIn > i }

  // 1) Ainda nao perguntou se o desconto ajudaria: faz a pergunta (so a pergunta, sem link)
  if (iPerg < 0) return PERGUNTA_DESCONTO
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
const FALTA_DINHEIRO = /(sem|n[aã]o\s+(tenho|tem|t[oô]|estou|to|consigo|posso|dou)|falta|faltando|zerad\w*|quebrad\w*|dif[ií]cil)\s+[^.?!\n]{0,28}(dinheiro|grana|valor|condi[cç]|pagar|bolso|din)|dinheiro\s+(t[aá]|est[aá]|anda|ta)\s+(curto|apertad\w*|escasso)|\b(caro|cara|pesa|pesado|apertad[oa]|barato|baratinho|desconto|promo[cç][aã]o|abater|abaixar|diminuir|reduzir|parcel\w+|valor total|mais em conta)\b/i

export function falouDeDinheiro(linhasAsc: any[]): boolean {
  return (linhasAsc || []).some(function(m: any) {
    return m && m.direction === 'in' && m.type !== 'system' && FALTA_DINHEIRO.test(corpo(m))
  })
}

function jaOfereceuDesconto(linhasAsc: any[]): boolean {
  return (linhasAsc || []).some(function(m: any) { return m && m.direction !== 'in' && /desconto/i.test(corpo(m)) && /(ajudaria|ajudar[aá]|ajuda).{0,40}entrar|entrar agora|R\$\s?197/i.test(corpo(m)) })
}

// Tira da resposta qualquer parte de desconto quando a pessoa NAO falou de dinheiro. Se a conversa ja estava no meio da oferta, nao mexe.
export function barrarDescontoSemPedido(texto: string, linhasAsc: any[]): string {
  if (!texto) return texto
  if (!/desconto|R\$\s?197|icnB8VD8AfKqIV1SHX3h/i.test(texto)) return texto
  if (falouDeDinheiro(linhasAsc) || jaOfereceuDesconto(linhasAsc)) return texto
  const sobra = limpar(texto)
  return sobra || 'Posso te ajudar com alguma dúvida sobre a mentoria? 🙏'
}
