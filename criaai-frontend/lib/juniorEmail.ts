// Conferencia de e-mail digitado errado (ex.: "@gmai.com" em vez de "@gmail.com"). Antes de liberar cadastro ou acesso,
// o Junior confere o dominio: se parece um erro de digitacao de um provedor conhecido, pergunta antes de liberar.

const DOMINIOS = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'yahoo.com.br', 'icloud.com', 'live.com', 'msn.com', 'uol.com.br', 'bol.com.br', 'terra.com.br', 'globo.com', 'ig.com.br', 'outlook.com.br', 'hotmail.com.br', 'protonmail.com']

function distancia(a: string, b: string): number {
  const m = a.length, n = b.length
  const d: number[][] = []
  for (let i = 0; i <= m; i++) { d[i] = [i]; for (let j = 1; j <= n; j++) d[i][j] = i === 0 ? j : 0 }
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[m][n]
}

// Devolve o e-mail corrigido quando o dominio parece erro de digitacao; null quando esta tudo bem (ou nao da para saber).
export function sugerirCorrecaoEmail(email: string): string | null {
  const e = String(email || '').trim().toLowerCase()
  const at = e.lastIndexOf('@')
  if (at < 1) return null
  const usuario = e.slice(0, at)
  const dominio = e.slice(at + 1)
  if (!dominio || DOMINIOS.indexOf(dominio) >= 0) return null
  let melhor = ''
  let menor = 99
  for (const d of DOMINIOS) {
    const dist = distancia(dominio, d)
    if (dist < menor) { menor = dist; melhor = d }
  }
  // 1 letra de diferenca (gmai.com, gmial.com, gmail.con, hotmial.com) ou 2 em dominio comprido; dominios curtos/diferentes demais ficam como estao
  if (menor === 1 || (menor === 2 && melhor.length >= 9 && dominio.length >= 8)) return usuario + '@' + melhor
  // terminacao digitada errada: gmail.co, gmail.cm, gmail.com.com
  if (/^(gmail|hotmail|outlook|yahoo|icloud)\.(co|cm|con|comm|om|coom)$/.test(dominio)) return usuario + '@' + dominio.split('.')[0] + '.com'
  if (/^(gmail|hotmail|outlook|yahoo|icloud)\.com\.com$/.test(dominio)) return usuario + '@' + dominio.split('.')[0] + '.com'
  return null
}

export function perguntaEmailSuspeito(escrito: string, sugerido: string): string {
  return 'Só pra confirmar: você escreveu ' + escrito + '. Não seria ' + sugerido + '? Me escreve o e-mail certo, que eu libero 🙏'
}

// ---------- LER O E-MAIL QUE A PESSOA ESCREVEU (caso Marcel, 29/12/2026) ----------
// Ele escreveu "Breno pode enviar no e-mail pessoal" e, embaixo, o e-mail. O sistema apagava todos os espacos da mensagem antes de procurar,
// grudou o texto no e-mail e gravou "brenopodeenviarnoe-mailpessoal..." na conta dele. Agora o e-mail e lido do jeito que foi escrito; so o
// espaco em volta do @ e do ".com" e tirado ("maria@ hotmail.com"). Se sobrar duvida, certeza = false, e ninguem troca o e-mail da conta.
// 01/01/2027: o teclado do celular poe um espaco sozinho depois do ponto ("maria. s.l@exemplo.com"), o sistema leu so o final e trocou o
// e-mail da conta por "s.l@exemplo.com". Agora o pedaco de antes conta (junto = true) e opcoes traz o e-mail com os pedacos colados.
export type EmailLido = { email: string; certeza: boolean; dois: boolean; opcoes: string[]; junto: boolean }
const EMAIL_ESCRITO = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
const PROVEDORES = '(?:gmail|hotmail|outlook|yahoo|icloud|live|msn|uol|bol|terra|globo|ig)'
const ARROBA_PROVEDOR = new RegExp('\\s*@\\s*(?=' + PROVEDORES + '\\s*\\.)', 'gi')
const ARROBA_ESPACO = /@\s+(?=[a-z0-9-]+\.(?:com|net|org|br)(?![a-z]))/gi
const PONTO_COM = new RegExp('@(' + PROVEDORES + ')\\s*\\.\\s*com(?![a-z])(?:\\s*\\.\\s*(br)(?![a-z]))?', 'gi')
// Palavras que costumam vir logo antes do e-mail. Qualquer outra palavra pode ser um pedaco dele ("cristianoramos 04071977@gmail.com").
const ANTES_DO_EMAIL = new Set(('a o e as os um uma ou com de da do das dos no na nos nas em por pelo pela para pra pro p que foi era seria sou eh esse este essa esta esses estes isso isto nesse neste desse deste ' +
  'aquele meu minha seu sua dele dela novo nova outro outra antigo atual certo correto errado mesmo email emails e-mail e-mails imail i-mail mail gmail hotmail outlook conta cpf cnpj tel telefone nome pix chave login ' +
  'usuario acesso cadastro cadastrado cadastrei cadastrar compra comprei plataforma site prospero cakto kiwify hubla usar uso usei usando usado digitei digitado coloquei colocar escrevi enviar envia envie manda mande ' +
  'mandar reenviar liberar libera libere trocar troca corrigir confirmar entrar entrei chegou novamente favor obrigado obrigada aqui ai la assim agora hoje primeiro segundo sim nao ok oi ola bom boa dia tarde noite tenho ' +
  'tem eu voce vc pessoal trabalho so tambem tb mim esposa esposo marido filho filha mae pai irmao irma breno junior amigo querido senhor ' +
  'consegui consigo entendi pronto perfeito verdade beleza blz claro tentei tentando errei amem gloria paz olha segue aguardo desculpa desculpe fiz entra funciona funcionou valeu tudo bem ainda agradeco ah opa eita certinho correta errada confere conferi').split(' '))

export function lerEmail(texto: string): EmailLido {
  const t = String(texto || '').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(ARROBA_PROVEDOR, '@').replace(ARROBA_ESPACO, '@').replace(PONTO_COM, function(_m, p, br) { return '@' + p + '.com' + (br ? '.br' : '') })
  const achados = Array.from(t.matchAll(EMAIL_ESCRITO))
  const opcoes: string[] = []
  for (const a of achados) { const e = a[0].toLowerCase().replace(/^[-.+%]+/, ''); if (e[0] !== '@' && opcoes.indexOf(e) < 0) opcoes.push(e) }
  if (!opcoes.length) return { email: '', certeza: true, dois: false, opcoes, junto: false }
  const dois = opcoes.length > 1
  let email = opcoes[0]
  const usuario = email.split('@')[0]
  // O que vem antes do e-mail na mesma linha, separado so por espaco
  const cru = achados[0][0].toLowerCase()
  const linha = t.slice(0, achados[0].index || 0).split('\n').pop() || ''
  const pedacos = /\s$/.test(linha) ? linha.trim().toLowerCase().split(/\s+/).filter(Boolean) : []
  const ehPedaco = function(p: string): boolean {
    const base = p.replace(/[._-]+$/, '')
    return /^[a-z0-9][a-z0-9._-]*$/.test(p) && !/^\d+$/.test(base) && !ANTES_DO_EMAIL.has(base)
  }
  const pedaco = pedacos.length > 0 && ehPedaco(pedacos[pedacos.length - 1])
  let colado = cru
  for (const p of pedacos.slice(-4).reverse()) {
    if (!/^[a-z0-9._%+-]+$/.test(p)) break
    colado = p + colado
    if (opcoes.indexOf(colado) < 0) opcoes.push(colado)
  }
  // A linha e so o e-mail, partido no ponto ("maria. s.l@exemplo.com", "maria .s.l@exemplo.com"): vale tudo junto
  const junto = !dois && pedaco && pedacos.length <= 4 && pedacos.every(ehPedaco) && pedacos.every(function(p, n) { return /[._-]$/.test(p) || /^[._-]/.test(n + 1 < pedacos.length ? pedacos[n + 1] : cru) })
  if (junto) email = pedacos.join('') + cru
  else if (pedaco && /^\d+$/.test(usuario)) email = pedacos[pedacos.length - 1] + cru // so numeros antes do @: a palavra de tras faz parte do e-mail
  return { email, certeza: !dois && !pedaco && usuario.replace(/[^a-z0-9]/g, '').length > 2, dois, opcoes, junto }
}
