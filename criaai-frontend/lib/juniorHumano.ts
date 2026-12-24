// Tira das respostas do Junior o jeito de "robo/IA" (ordem do Breno): frases de enfeite, abertura de "Perfeito!", "Fico feliz em saber...",
// "Estou aqui para ajudar", "Qualquer duvida...", "Parece que voce esta compartilhando...", despedidas repetidas e emojis demais.
// Funciona frase por frase; se sobrar nada, devolve o texto original (nunca deixa a resposta vazia).

// (ordem do Breno: o passo a passo termina no proprio passo, sem pedir para a pessoa avisar)
const AVISOS: string[] = ['']

function hash(s: string): number { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h }

// Pedido para a pessoa avisar que fez o passo (varia as palavras em vez de repetir sempre a mesma frase)
export function pedidoDeAviso(seed: string): string { return AVISOS[hash(String(seed || '')) % AVISOS.length] }

const REMOVER_SEMPRE: RegExp[] = [
  /^(fico|ficamos)\s+(muito\s+|t[aã]o\s+)?feliz/i,
  /^que\s+bom(\s+que|\s+saber)?\b/i,
  /^(estou|estarei|continuo|ficarei|sigo)\s+(aqui|por\s+aqui|[àa]\s+disposi[cç][aã]o|pronto|pronta|dispon[ií]vel)/i,
  /^(qualquer\s+d[uú]vida|se\s+(precisar|tiver|surgir|quiser|ficar)|caso\s+(precise|tenha|surja))\b/i,
  /^(espero\s+(ter\s+)?ajudado|conte\s+comigo|pode\s+(contar\s+comigo|me\s+chamar\s+quando\s+quiser)|fico\s+[àa]\s+disposi)/i,
  /^parece\s+que\s+(voc[eê]|vc)\s+est[aá]\s+(compartilhando|me\s+(enviando|mandando|passando))/i,
  // "Como posso te ajudar?" sozinho e permitido (saudacao da regra 24); sai so o "Como posso te ajudar com ..." de robo
  /^(como|em\s+que)\s+posso\s+(te\s+)?ajudar\s+(com|em|hoje\s+com)\b/i,
  /^posso\s+ajudar\s+(com|em)\s+algo/i,
  /^vamos\s+(juntos|resolver\s+isso|tentar\s+(outra\s+abordagem|resolver\s+isso)|lá|la)\b/i,
  /^(sem\s+problemas?|um\s+momento,?\s+por\s+favor|por\s+nada|de\s+nada)\b/i,
  /^(compreendo|entendo\s+(que|sua|perfeitamente|sim)|entendi,?\s+obrigad[oa]\s+por\s+me\s+contar)/i,
  /^(claro,?\s+vou\s+te\s+ajudar|ótima\s+pergunta|otima\s+pergunta|boa\s+pergunta|com\s+certeza!?$)/i,
  /^(at[eé]\s+(mais|logo)|tenha\s+um\s+(ótimo|bom|otimo)|um\s+abra[cç]o)/i,
  /^aqui\s+est[aã]o\s+algumas\s+sugest/i,
  /^agora\s+siga\s+(este|esse|estes|esses)\s+passos?/i,
  /\b(estarei|estou)\s+(aqui|por\s+aqui)\s+(para|pra|se|quando)\b/i,
  /^am(a|ã)nh(a|ã)\s+estarei/i,
]

// Aberturas de robo que muitas vezes vem coladas com a instrucao ("Obrigada por compartilhar, agora toque em X.").
// Ordem do Breno (15/12/2026): pessoa de verdade nao agradece cada print nem pede desculpa "pela confusao" toda hora.
// Sai so a abertura (ate a primeira virgula, dois-pontos ou travessao); se a frase for so isso, sai a frase inteira.
const ABERTURAS_FRASE: RegExp[] = [
  /^(muito\s+)?(obrigad[oa]|agrade[cç]o|valeu)\s+(por|pela|pelo)\s+(me\s+)?(ter\s+)?(a\s+|o\s+|sua\s+|seu\s+|essa\s+|esse\s+)?(imagem|print|foto|captura|envi|compartilh|mandar|informa|detalhe|explica|paci[eê]ncia|retorno|mensagem|audio|[aá]udio)/i,
  /^(vi|recebi|olhei)\s+(a|o|sua|seu)\s+(imagem|print|foto|captura)\b/i,
  /^(?:(?:ah|opa|ops|oops|nossa|poxa|eita)[,!.]?\s+)?(?:me\s+)?(?:desculp\w*|perd[aã]o|perdoe|sinto\s+muito|pe[cç]o\s+desculpas?)\b[^.!?\n]{0,40}(?:confus|mal[- ]entendid|transtorno|inconvenien|demora|engano|equivoc)/i,
  /^(eu\s+)?(entendo|compreendo)\s+(a\s+|o\s+)?(sua\s+|seu\s+)?(frustra|preocupa|d[uú]vida|situa|desconforto|chateac|irrita|ang[uú]stia)/i,
  /^entendi\s+(a\s+|o\s+)?(sua\s+|seu\s+)?(preocupa|frustra|d[uú]vida|situa|confus)/i,
]
// Tira a abertura de robo do comeco da frase. Devolve '' quando a frase era so a abertura.
function semAberturaDeRobo(frase: string): string {
  let x = String(frase || '').trim()
  for (let volta = 0; volta < 2; volta++) {
    const solto = x.replace(EMOJI_QUALQUER, '').trim()
    if (!ABERTURAS_FRASE.some(function(r) { return r.test(solto) })) return x
    const m = x.match(/^[^,;:\u2013\u2014!]{2,140}?(?:[,;:\u2013\u2014!]|\s-\s)\s*(.+)$/)
    if (!m || m[1].replace(EMOJI_QUALQUER, '').trim().length < 8) return ''
    x = m[1].trim()
    x = x.charAt(0).toUpperCase() + x.slice(1)
  }
  return x
}

// So depois da primeira mensagem da conversa
const REMOVER_SE_JA_FALOU: RegExp[] = [
  /^deus\s+aben[cç]oe/i,
  /^a\s+paz\s+do\s+senhor/i,
]

// Abertura de interjecao no comeco da resposta ("Perfeito, ...", "Otimo! ...", "Entendi, Elza. ...")
const ABERTURA = /^(?:[Pp]erfeito|[ÓóOo]timo|[Ee]xcelente|[Mm]aravilha|[Cc]erto|[Cc]ombinado|[Ee]ntendi|[Ee]ntendido|[Bb]eleza|[Ss]how)\s*(?:[,.!:]\s*|\s+-\s+)(?:[A-ZÀ-Ú][a-zà-ú]+\s*[,.!]\s*)?/

const EMOJIS_ENFEITE = /\u2728|\uD83C\uDF89|\uD83C\uDF8A|\uD83C\uDF1F|\uD83D\uDCAB|\uD83E\uDD73|\uD83D\uDE80|\uD83D\uDCAA|\uD83C\uDF08|\uD83D\uDD25|\uD83D\uDC4F/g
const EMOJI_QUALQUER = /[☀-➿]|[\uD83C-\uD83E][\uDC00-\uDFFF]/g

const PAGAMENTO = /pagament|pagar|pagou|assin(ar|atura|ou)|e-?mail|compra|link/i
const PEDIDO_AVISO: RegExp[] = [
  /\bme\s+(avis[ae]|conta|fala|diz|chama)\b[^.!?\n]{0,50}\b(quando|assim\s+que|depois\s+que|se\s+(deu|funcionou|conseguiu|der|abriu|apareceu)|que\s+(fez|fizer|terminou|conseguiu|conseguir))/i,
  /\b(quando|assim\s+que|depois\s+que)\b[^.!?\n]{0,50}\b(fizer|terminar|concluir|abrir|clicar|chegar|entrar|conseguir|fez|terminou|estiver\s+l[aá])\b[^.!?\n]{0,50}\bme\s+(avis|conta|fala|diz)/i,
  /^(consegue|conseguiu|conseguem)\s+fazer\s*\??$/i,
  /^(fez|conseguiu|deu\s+certo)\s*\?\s*(me\s+(conta|avisa|diz|fala))?\.?$/i,
  /^me\s+(avis[ae]|conta|fala|diz)\.?$/i,
  /\bque\s+eu\s+te\s+(ajudo|ajudar|mando|passo|oriento)\b[^.!?\n]{0,50}\b(continuar|pr[oó]ximo|confirmar|seguir)/i,
]
export function ehPedidoDeAviso(frase: string): boolean {
  const f = String(frase || '').trim()
  if (!f || PAGAMENTO.test(f)) return false
  return PEDIDO_AVISO.some(function(r) { return r.test(f) })
}

function frases(linha: string): string[] {
  return linha.split(/(?<=[.!?…])\s+/).filter(function(f) { return f.trim() })
}

export function humanizarResposta(texto: string, opts?: { jaFalou?: boolean; jaPerguntouDasAulas?: boolean; primeiroNome?: string }): string {
  const original = String(texto || '')
  try {
    const jaFalou = !!(opts && opts.jaFalou)
    const jaPerg = !!(opts && opts.jaPerguntouDasAulas)
    let t = original
    // 1) "Quando fizer isso, me avise aqui que eu te mando o proximo passo": varia as palavras
    t = t.replace(/(?:Quando|Assim que)\s+(?:voc[eê]\s+)?fizer\s+isso,?\s+me\s+avis[ae]\s+(?:aqui\s+)?que\s+eu\s+te\s+mando\s+o\s+pr[oó]ximo\s+passo\.?/gi, '')
    // 2) frase por frase
    const linhas = t.split('\n')
    let primeira = true
    const saida: string[] = []
    for (const linha of linhas) {
      if (!linha.trim() || /\[\[[A-Z_]+/.test(linha) || /https?:\/\//i.test(linha) && frases(linha).length === 1) { saida.push(linha); if (linha.trim()) primeira = false; continue }
      const mantidas: string[] = []
      let tirou = false
      // "1. Acesse X." vira uma frase so (antes o "1." ficava sozinho quando a frase do passo era cortada)
      const fs0 = frases(linha)
      const fsJ: string[] = []
      for (let k = 0; k < fs0.length; k++) {
        if (/^\s*\d{1,2}\s*[.)\-]\s*$/.test(fs0[k]) && k + 1 < fs0.length) { fsJ.push(fs0[k].trim() + ' ' + fs0[k + 1].trim()); k++ }
        else fsJ.push(fs0[k])
      }
      for (let f of fsJ) {
        const ehPasso = /^\s*\d{1,2}\s*[.)\-]\s+\S/.test(f)
        if (ehPasso) {
          // Passo numerado nunca some inteiro: so sai o "me avise quando fizer" do fim
          const semAviso = tirarPedidoDeAvisoDoPasso(f.trim())
          if (semAviso.replace(/^\s*\d{1,2}\s*[.)\-]\s*/, '').trim().length >= 4) mantidas.push(semAviso)
          else tirou = true
          continue
        }
        {
          const semAb = semAberturaDeRobo(f)
          if (!semAb) { tirou = true; continue }
          f = semAb
        }
        const x = f.trim()
        const solto = x.replace(EMOJI_QUALQUER, '').trim()
        if (!solto) { if (!tirou) mantidas.push(x); continue }
        if (REMOVER_SEMPRE.some(function(r) { return r.test(solto) })) { tirou = true; continue }
        if (ehPedidoDeAviso(solto)) { tirou = true; continue }
        if (jaFalou && REMOVER_SE_JA_FALOU.some(function(r) { return r.test(solto) })) { tirou = true; continue }
        if (jaPerg && /(como\s+(est[aã]o|est[aá])\s+(indo\s+)?(as\s+aulas|a\s+plataforma)|(como\s+)?voc[eê]\s+est[aá]\s+indo\s+(l[aá]\s+)?na\s+plataforma|j[aá]\s+conseguiu\s+acessar)/i.test(solto)) continue
        if (/^no\s+entanto,?\s+posso\s+ajudar\s+apenas/i.test(solto)) { mantidas.push('Isso foge do que eu consigo te ajudar por aqui. Se for sobre a mentoria, pode falar.'); continue }
        {
          const semParece = f.trim().replace(/^(?:(?:eu\s+)?vejo\s+que|pelo\s+que\s+(?:vejo|vi|aparece)(?:\s+(?:na|no)\s+(?:sua\s+|seu\s+)?(?:imagem|print|foto|tela))?|parece\s+que|pela\s+(?:imagem|foto)|pelo\s+print|na\s+(?:imagem|foto)\s+que\s+voc[eê]\s+(?:mandou|enviou))\s*,?\s+/i, '')
          if (semParece !== f.trim() && semParece.length >= 8) f = semParece.charAt(0).toUpperCase() + semParece.slice(1)
        }
        if (primeira && mantidas.length === 0) {
          const semAbertura = x.replace(ABERTURA, '')
          if (semAbertura !== x) { if (!semAbertura.replace(EMOJI_QUALQUER, '').trim()) { tirou = true; continue }; f = semAbertura.charAt(0).toUpperCase() + semAbertura.slice(1) }
        }
        mantidas.push(f.trim())
      }
      if (mantidas.length) { saida.push(mantidas.join(' ')); primeira = false }
    }
    t = umaPerguntaSo(saida.join('\n').replace(/\n{3,}/g, '\n\n').trim())
    // 3) emojis: sem os de enfeite e no maximo 2 por mensagem
    t = t.replace(EMOJIS_ENFEITE, '')
    let n = 0
    t = t.replace(EMOJI_QUALQUER, function(m) { n++; return n > 2 ? '' : m })
    t = t.replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:!?])/g, '$1').replace(/ +\n/g, '\n').replace(/^\s*[,.;:!]\s*/, '').trim()
    // Sobrou so enfeite / nada: mantem o original para nao mandar mensagem vazia
    if (t.replace(EMOJI_QUALQUER, '').replace(/\s/g, '').length < 3) return /como\s+posso\s+(te\s+)?ajudar|parece\s+que\s+(voc[eê]|vc)/i.test(original) ? 'Me conta melhor o que você precisa?' : /^\s*(de\s+nada|por\s+nada)|fico\s+(muito\s+)?feliz/i.test(original) ? 'Imagina! 🙏' : /^\s*que\s+bom/i.test(original) ? 'Boa! 🙏' : original
    return t
  } catch (e) {
    console.error('[humano]', e)
    return original
  }
}

// Nome ou tratamento solto no comeco da resposta, sobra de uma frase cortada pelos filtros (casos reais: "Adriana.\n\nA mensagem indica...",
// "Irmã.\n\nVocê mencionou...", "Irmão. Se eu conseguir..."). Tira so quando vem seguido de PONTO: "Adriana, me conta..." continua igual.
export function semNomeSoltoNoComeco(texto: string, nome?: string): string {
  const t = String(texto || '')
  try {
    const palavras = ['irm[aã]o?', 'querid[oa]', 'amad[oa]', 'amig[oa]', 'minha', 'meu']
    const prim = String(nome || '').trim().split(/\s+/)[0] || ''
    if (prim.length >= 2 && !/^voc[eê]$/i.test(prim)) palavras.push(prim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    const re = new RegExp('^\\s*(?:(?:' + palavras.join('|') + ')\\s+){0,2}(?:' + palavras.join('|') + ')\\s*\\.\\s+(?=\\S)', 'iu')
    const r = t.replace(re, '')
    if (r === t || r.replace(EMOJI_QUALQUER, '').trim().length < 3) return t
    return r.charAt(0).toUpperCase() + r.slice(1)
  } catch (e) { return t }
}

// Tira a saudacao do comeco ("Bom dia! 🙏 Fico..." vira "Fico...") quando o Junior ja falou com a pessoa hoje (lib/waIA.ts).
// So poe maiuscula quando tirou a saudacao, e nunca num link (caso Josiel, 16/12/2026: o link do desconto saiu como "Https://pay.hub.la/...",
// porque a primeira letra virava maiuscula mesmo sem tirar nada).
export function semSaudacao(t: string): string {
  const s = String(t || '')
  const r = s.replace(/^\s*(?:A paz do Senhor|Bom dia|Boa tarde|Boa noite|Ol[aá]|Oi)(?:\s*,?\s*[A-Za-zÀ-ÿ]+)?\s*[!,.]+\s*(?:[☀-➿\uD800-\uDFFF️]\s*)*/, '')
  if (!r || r === s) return t
  return /^https?:\/\//i.test(r) ? r : r.charAt(0).toUpperCase() + r.slice(1)
}

// Regra de estilo para o prompt do modelo (o filtro acima e a rede de seguranca)
export const REGRA_ESTILO_HUMANO = `JEITO DE PESSOA, NAO DE ROBO (PRIORIDADE MAXIMA): escreva como uma pessoa de verdade no WhatsApp. NUNCA use estas frases de IA nem parecidas: "Fico feliz em saber...", "Que bom que...", "Que bom!", "Estou aqui para ajudar", "Estarei aqui para te ajudar", "Qualquer duvida, estou a disposicao", "Pode me chamar quando quiser", "Espero ter ajudado", "Conte comigo", "Vamos juntos", "Vamos resolver isso", "Vamos la", "Sem problemas", "Claro, vou te ajudar", "Com certeza!", "Otima pergunta", "Compreendo", "Entendi, obrigado por me contar", "Parece que voce esta compartilhando...", "Como posso te ajudar com..." (so "Como posso te ajudar?" sozinho, na saudacao da regra 24, e permitido), "Um momento, por favor", "Ate mais", "Aqui estao algumas sugestoes". Nao abra a resposta com "Perfeito!", "Otimo!", "Entendi!", "Certo!" nem com o nome da pessoa (excecao: a saudacao da regra 24, "Ola, Nome, tudo bem? Como posso te ajudar?", quando a pessoa so cumprimentou). Va direto ao assunto (responda o que ela disse e mande o proximo passo ou a pergunta). Nao se despeca em toda mensagem e nao repita "Deus abencoe" nem "A paz do Senhor" depois da primeira mensagem. Nao repita uma pergunta que ja fez (ex.: "como estao indo as aulas?"). No maximo 1 emoji por mensagem e nunca emoji de festa (✨🎉🚀💪). Nao peca para a pessoa avisar que fez o passo; mande so o passo. NAO REPITA: nunca mande de novo uma pergunta, oferta ou frase que voce ja mandou nesta conversa (por exemplo a mesma oferta de desconto). Releia o que a pessoa acabou de dizer e responda a ISSO. Se ela contou um problema (doenca, cirurgia, sem dinheiro, sem condicoes, afastada do trabalho, familia doente), acolha em uma frase humana (por exemplo desejando melhoras) e deixe a porta aberta ("quando voce estiver melhor, e so me chamar"), sem insistir na oferta.`

// Uma pergunta por mensagem (regras 20 e 44): se vierem duas ou mais perguntas, fica so a primeira.
// Pergunta = frase terminada em "?" (o "?" dentro de link nao conta).
export function umaPerguntaSo(texto: string): string {
  const t = String(texto || '')
  try {
    const ehPergunta = function(fr: string) {
      const x = fr.replace(EMOJI_QUALQUER, '').trim()
      return /\?\)?\s*$/.test(x) && !/,\s*(certo|n[eé]|ok|t[aá]|tudo\s+bem|combinado)\s*\?\)?\s*$/i.test(x)
    }
    const dependeDaPergunta = /^(assim|dessa\s+forma|desse\s+jeito|com\s+isso|sabendo\s+disso|isso\s+(vai\s+)?(me\s+)?ajud)/i
    const generica = /em\s+qu(e|al)\s+(etapa|tela|parte|passo|ponto)|onde\s+voc[eê]\s+(est[aá]|parou)/i
    const linhas = t.split('\n')
    const todas: string[] = []
    linhas.forEach(function(linha) { if (linha.trim() && !/\[\[[A-Z_]+/.test(linha)) frases(linha).forEach(function(fr) { if (ehPergunta(fr)) todas.push(fr.trim()) }) })
    if (todas.length < 2) return t
    // Fica a primeira pergunta especifica; "em qual etapa/tela voce esta?" so fica se nao houver outra
    const fica = todas.find(function(p) { return !generica.test(p) }) || todas[0]
    let usada = false
    let acabouDeTirar = false
    const saida = linhas.map(function(linha) {
      if (!linha.trim() || /\[\[[A-Z_]+/.test(linha)) return linha
      const ficam: string[] = []
      for (const fr of frases(linha)) {
        if (ehPergunta(fr)) {
          if (usada || fr.trim() !== fica) { acabouDeTirar = true; continue }
          usada = true
        } else if (acabouDeTirar && dependeDaPergunta.test(fr.trim())) { acabouDeTirar = false; continue }
        acabouDeTirar = false
        ficam.push(fr.trim())
      }
      return ficam.join(' ')
    })
    const r = saida.join('\n').replace(/\n{3,}/g, '\n\n').trim()
    return r.replace(EMOJI_QUALQUER, '').replace(/\s/g, '').length >= 3 ? r : t
  } catch (e) { return t }
}

// Tira so o pedaco "e me avise quando estiver la" / ", quando fizer me conta" de dentro de um passo (o passo continua).
export function tirarPedidoDeAvisoDoPasso(frase: string): string {
  const f = String(frase || '')
  if (PAGAMENTO.test(f)) return f
  const r = f
    .replace(/\s*(?:,|;|\be\b)?\s*(?:depois\s+)?me\s+(?:avis[ae]|conta|fala|diz|chama)\b[^.!?\n]*([.!?]?)\s*$/i, '$1')
    .replace(/\s*(?:,|;|\be\b)?\s*(?:quando|assim\s+que|depois\s+que)\b[^.!?\n]{0,60}\bme\s+(?:avis|conta|fala|diz)\w*[^.!?\n]*([.!?]?)\s*$/i, '$1')
    .trim()
  return /[.!?:]$/.test(r) ? r : r + '.'
}

// Resposta quebrada pelos filtros (casos reais de 15/12/2026): "Siga estes passos:" sem os passos, "Isso pode acontecer por algumas razoes. 1."
export function respostaQuebrada(texto: string): boolean {
  const t = String(texto || '').replace(/\[\[[^\]]*\]\]/g, ' ').replace(EMOJI_QUALQUER, '').trim()
  if (!t) return false
  if (/:\s*$/.test(t)) return true
  if (/(^|\n|\s)\d{1,2}\s*[.)\-]?\s*$/.test(t)) return true
  if (/(^|\n)\s*\d{1,2}\s*[.)\-]?\s*(\n|$)/.test(t)) return true
  return false
}

// Conserta o que der: tira o numero solto e a ultima linha que so anuncia uma lista ("Siga estes passos:").
// Devolve '' quando nao sobra nada que preste (quem chama pede outra resposta ou avisa a equipe).
export function consertarQuebrada(texto: string): string {
  const marcas = (String(texto || '').match(/\[\[[^\]]*\]\]/g) || [])
  let t = String(texto || '').replace(/\[\[[^\]]*\]\]/g, ' ')
  for (let i = 0; i < 4; i++) {
    const antes = t
    t = t.replace(/(^|\n)\s*\d{1,2}\s*[.)\-]?\s*(?=\n|$)/g, '$1')
    t = t.replace(/\s+\d{1,2}\s*[.)\-]?\s*$/, '')
    t = t.replace(/(^|\n|[.!?]\s+)[^.!?\n]*:\s*$/, '$1')
    t = t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (t === antes) break
  }
  if (t.replace(EMOJI_QUALQUER, '').replace(/\s/g, '').length < 15) return ''
  return (t + (marcas.length ? ' ' + marcas.join(' ') : '')).trim()
}

// ---- Anti-repeticao: o Junior nao manda de novo o que ja mandou na conversa ----
function tokens(s: string): string[] {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\[\[[^\]]*\]\]/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(function(w) { return w.length > 2 })
}
function parecidos(a: string[], b: string[]): boolean {
  if (a.length < 3 || b.length < 3) return false
  const A: Record<string, boolean> = {}; const B: Record<string, boolean> = {}
  a.forEach(function(w) { A[w] = true }); b.forEach(function(w) { B[w] = true })
  let inter = 0; const ka = Object.keys(A); const kb = Object.keys(B)
  ka.forEach(function(w) { if (B[w]) inter++ })
  const uniao = ka.length + kb.length - inter
  return uniao > 0 && inter / uniao >= 0.75
}

// A pessoa nao entendeu ou pediu de novo ("??", "que passos?", "nao entendi", "nao veio o link")? Ai repetir (com calma) e o certo.
export function pessoaPediuDeNovo(mensagensNovas: string[]): boolean {
  const t = (mensagensNovas || []).join(' \n ').trim()
  if (!t) return false
  return /^[\s?!.]+$/.test(t) || /n[aã]o\s+entendi|n[aã]o\s+(veio|chegou|apareceu|mandou)|que(ais)?\s+passos?|qual\s+passo|como\s+assim|cad[eê]|oi\s*\?|repete|de\s+novo|explica\s+(melhor|de\s+novo|direito)|n[aã]o\s+t[oô]\s+entendendo|n[aã]o\s+estou\s+entendendo|onde\s+(est[aá]|fica|t[aá])\s+(o|a|os|as)\s/i.test(t)
}

// Tira do texto os paragrafos que repetem algo que o assistente ja disse. todoRepetido = nada novo sobrou.
export function tirarRepetido(texto: string, anteriores: string[]): { texto: string; todoRepetido: boolean; repetiu: boolean } {
  try {
    const marcas = (String(texto || '').match(/\[\[[^\]]*\]\]/g) || [])
    const prev = anteriores.map(tokens).filter(function(t) { return t.length >= 3 })
    const paragrafos = String(texto || '').split(/\n{2,}/)
    const novos: string[] = []
    let repetiu = false
    for (const p of paragrafos) {
      const tp = tokens(p)
      if (tp.length >= 3 && prev.some(function(t) { return parecidos(tp, t) })) { repetiu = true; continue }
      novos.push(p.replace(/\[\[[^\]]*\]\]/g, '').trim())
    }
    const sobra = novos.filter(function(p) { return p }).join('\n\n').trim()
    if (!repetiu) return { texto: texto, todoRepetido: false, repetiu: false }
    // Caso real (15/12/2026): sobrava so "Siga estes passos:" e os passos sumiam. Se o que sobra termina em dois-pontos
    // (ou e so uma introducao curta), manda a resposta inteira: repetir e melhor do que mandar pela metade.
    if (sobra && (/:\s*$/.test(sobra) || (sobra.length < 60 && /passo|segue|seguinte|assim|isso|link/i.test(sobra)))) return { texto: texto, todoRepetido: false, repetiu: false }
    if (!sobra) return { texto: '', todoRepetido: true, repetiu: true }
    return { texto: (sobra + (marcas.length ? ' ' + marcas.join(' ') : '')).trim(), todoRepetido: false, repetiu: true }
  } catch (e) {
    return { texto: texto, todoRepetido: false, repetiu: false }
  }
}
