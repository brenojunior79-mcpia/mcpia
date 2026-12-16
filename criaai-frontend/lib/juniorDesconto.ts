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
  if (NAO.test(txt) && FALTA_DINHEIRO.test(txt)) return false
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

export function falouDeDinheiro(linhasAsc: any[]): boolean {
  return (linhasAsc || []).some(function(m: any) {
    return m && m.direction === 'in' && m.type !== 'system' && FALTA_DINHEIRO.test(corpo(m))
  })
}

function jaOfereceuDesconto(linhasAsc: any[]): boolean {
  return (linhasAsc || []).some(function(m: any) { return m && m.direction !== 'in' && /desconto/i.test(corpo(m)) && /(ajudaria|ajudar[aá]|ajuda).{0,40}(entrar|fechar)|(entrar|fechar) agora|R\$\s?197/i.test(corpo(m)) })
}

// A resposta fala de desconto (ou do valor/link do desconto)?
export function falaDeDesconto(texto: string): boolean { return /desconto|R\$\s?197|icnB8VD8AfKqIV1SHX3h/i.test(texto || '') }

// O desconto pode aparecer nesta conversa? Sim se a oferta ja foi feita antes (continua de onde parou) ou se a pessoa pode receber
// o desconto (liberado = gerou Pix ou teve o cartao recusado na mentoria) E falou de falta de dinheiro.
export function descontoPermitido(linhasAsc: any[], liberado: boolean): boolean {
  return jaOfereceuDesconto(linhasAsc) || (liberado && falouDeDinheiro(linhasAsc))
}

// Tira da resposta qualquer parte de desconto quando o desconto nao e permitido. Se a conversa ja estava no meio da oferta, nao mexe.
// (O WhatsApp pede antes outra resposta ao modelo; isto e so a ultima trava.) Se nada sobrar, uma frase neutra que nao repete a conversa:
// antes era sempre "Posso te ajudar com alguma duvida sobre a mentoria?", que se repetia e deixava a pessoa sem resposta.
export function barrarDescontoSemPedido(texto: string, linhasAsc: any[], liberado: boolean = false): string {
  if (!texto) return texto
  if (!falaDeDesconto(texto)) return texto
  if (descontoPermitido(linhasAsc, liberado)) return texto
  const sobra = limpar(texto)
  if (sobra) return sobra
  const ja = function(re: RegExp) { return (linhasAsc || []).some(function(m: any) { return m && m.direction !== 'in' && re.test(corpo(m)) }) }
  if (!ja(/Posso te ajudar com alguma d[uú]vida sobre a mentoria/i)) return 'Posso te ajudar com alguma dúvida sobre a mentoria? 🙏'
  if (!ja(/o que ficou de d[uú]vida pra voc/i)) return 'Me conta o que ficou de dúvida pra você, que eu te explico 🙏'
  return ''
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
