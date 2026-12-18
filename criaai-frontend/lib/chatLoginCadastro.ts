// Chat do Junior na TELA DE LOGIN: liberar o cadastro ali mesmo (ordem do Breno, 18/12/2026).
// Fluxo: quando o login ou o cadastro da erro, o chat abre sozinho e pergunta "Voce ja comprou a Mentoria Cristao Prospero?".
// - Sim: pede o e-mail e o SISTEMA libera o cadastro (cadastro_liberados), com o aviso "aguarde 20 segundos".
// - Nao: manda o link de pagamento (R$ 297). Depois da compra pela Hubla a conta e criada sozinha e o acesso chega por e-mail.
// Quem ja tem conta e mandado para "Entrar". Freio: no maximo LIMITE_POR_IP liberacoes por aparelho/rede a cada 24 horas.
import { LINK_PAGAMENTO } from '@/lib/juniorDesconto'

export const PERGUNTA_COMPROU = 'Você já comprou a Mentoria Cristão Próspero?'
export const ABERTURA_ERRO = 'Vi que você está com problema para entrar. 🙏 Eu te ajudo agora. Me diga: ' + PERGUNTA_COMPROU
export const PEDE_EMAIL = 'Que bom! 🙏 Me envie aqui o e-mail que você usou na compra, que eu vou liberar o seu cadastro agora.'
export const AGUARDE = 'Aguarde 20 segundos, estou fazendo o seu cadastro... ⏳'
export const ESPERA_MS = 20000
const LIMITE_POR_IP = 3

type Msg = { role: 'user' | 'assistant'; content: string }
export type RespostaLogin = { replies: string[]; esperaMs?: number }

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i

function norm(t: string): string {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function emailDoTexto(t: string): string {
  const m = String(t || '').match(EMAIL_RE)
  return m ? m[0].toLowerCase().replace(/\.+$/, '') : ''
}

// Resposta a pergunta "ja comprou?". O "nao" vem antes porque "ainda nao comprei" tem "comprei".
export function respostaCompra(t: string): 'sim' | 'nao' | '' {
  const s = ' ' + norm(t).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' '
  if (/ (nao|naum|nunca|ainda nao|n) /.test(s)) return 'nao'
  if (/ (sim|s|ss|sim sim|ja|comprei|ja comprei|paguei|ja paguei|isso|claro|com certeza|positivo|uhum|aham|yes|tenho|fiz|ja fiz|ja sou aluna?|sou aluna?) /.test(s)) return 'sim'
  return ''
}

function perguntouCompra(c: string): boolean { return norm(c).includes(norm(PERGUNTA_COMPROU)) }
function pediuEmail(c: string): boolean { return c === PEDE_EMAIL || /me envie aqui o e-mail/i.test(c) }
function mandouLink(c: string): boolean { return c.includes(LINK_PAGAMENTO) }

const liberacoesPorIp = new Map<string, number[]>()
function podeLiberar(ip: string): boolean {
  const agora = Date.now()
  const lista = (liberacoesPorIp.get(ip) || []).filter(function(t) { return agora - t < 24 * 60 * 60 * 1000 })
  liberacoesPorIp.set(ip, lista)
  if (liberacoesPorIp.size > 5000) liberacoesPorIp.clear()
  return lista.length < LIMITE_POR_IP
}
function marcarLiberacao(ip: string) {
  const lista = liberacoesPorIp.get(ip) || []
  lista.push(Date.now())
  liberacoesPorIp.set(ip, lista)
}

function dataBR(): string {
  return new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

async function jaTemConta(db: any, email: string): Promise<boolean> {
  const r = await db.from('profiles').select('id').ilike('email', email).limit(1)
  return !!(r.data && r.data.length)
}

function textoLiberado(email: string): string {
  return 'Pronto! ✅ O seu cadastro foi liberado.\n\nAgora toque em "Criar conta" e preencha com este e-mail: ' + email + '\n\nPode criar a sua conta que vai dar certo. 🙏'
}

function textoJaTemConta(email: string): string {
  return 'O e-mail ' + email + ' já tem conta aqui ✅\n\nToque em "Entrar" e use esse e-mail com a sua senha. Se não lembrar a senha, toque em "Esqueci minha senha" e olhe o seu e-mail (também no spam).'
}

export function textoNaoComprou(): string {
  return 'Sem problema! 🙏 A Mentoria Cristão Próspero é R$ 297, pago uma vez só. Você garante a sua vaga aqui:\n' + LINK_PAGAMENTO + '\n\nAssim que o pagamento for aprovado, o seu acesso é liberado na hora e chega no seu e-mail o login e a senha.'
}

async function liberar(db: any, email: string, ip: string): Promise<RespostaLogin> {
  if (await jaTemConta(db, email)) return { replies: [textoJaTemConta(email)] }
  const pode = await db.rpc('email_pode_cadastrar', { p_email: email })
  if (!pode.error && pode.data === true) return { replies: [AGUARDE, textoLiberado(email)], esperaMs: ESPERA_MS }
  if (!podeLiberar(ip)) return { replies: ['Você já liberou alguns e-mails por aqui hoje. Para liberar outro, fale com a nossa equipe no WhatsApp: ' + LINK_SUPORTE] }
  const ins = await db.from('cadastro_liberados').insert({ email, nota: 'Liberado pelo Júnior (chat do login) em ' + dataBR() })
  if (ins.error) {
    console.error('[chat login] liberar cadastro:', ins.error.message)
    return { replies: ['Não consegui liberar agora. Fale com a nossa equipe no WhatsApp que eles resolvem rapidinho: ' + LINK_SUPORTE] }
  }
  marcarLiberacao(ip)
  return { replies: [AGUARDE, textoLiberado(email)], esperaMs: ESPERA_MS }
}

export const LINK_SUPORTE = 'https://wa.me/553791348869?text=' + encodeURIComponent('Olá, estou com dúvida para criar minha conta na Plataforma do Cristão Próspero')

// Decide a resposta pelo fluxo do cadastro. Devolve null quando a mensagem nao e desse fluxo (ai responde a IA).
export async function fluxoCadastroLogin(db: any, msgs: Msg[], ip: string): Promise<RespostaLogin | null> {
  const ultima = msgs[msgs.length - 1]
  if (!ultima || ultima.role !== 'user') return null
  const assistentes = msgs.filter(function(m) { return m.role === 'assistant' })
  const anterior = assistentes.length ? assistentes[assistentes.length - 1].content : ''

  // Ultima pergunta sobre a compra e a resposta da pessoa a ela
  let idxPergunta = -1
  for (let i = msgs.length - 1; i >= 0; i--) { if (msgs[i].role === 'assistant' && perguntouCompra(msgs[i].content)) { idxPergunta = i; break } }
  let disse: 'sim' | 'nao' | '' = ''
  if (idxPergunta >= 0) {
    for (let i = idxPergunta + 1; i < msgs.length; i++) {
      if (msgs[i].role !== 'user') continue
      const r = respostaCompra(msgs[i].content)
      if (r) { disse = r; break }
      if (emailDoTexto(msgs[i].content)) { disse = 'sim'; break }
    }
  }

  const email = emailDoTexto(ultima.content)
  if (email) {
    // Disse que nao comprou (recebeu o link): so libera se a compra ja aparece no sistema
    if (disse === 'nao' || assistentes.some(function(m) { return mandouLink(m.content) })) {
      if (await jaTemConta(db, email)) return { replies: [textoJaTemConta(email)] }
      const pode = await db.rpc('email_pode_cadastrar', { p_email: email })
      if (!pode.error && pode.data === true) return { replies: [AGUARDE, textoLiberado(email)], esperaMs: ESPERA_MS }
      return { replies: ['Ainda não encontrei a compra com o e-mail ' + email + '. Assim que o pagamento for aprovado, o seu acesso chega no seu e-mail com o login e a senha. 🙏'] }
    }
    if (disse === 'sim' || pediuEmail(anterior)) return liberar(db, email, ip)
    // Mandou o e-mail sem a pergunta: pergunta primeiro
    return { replies: ['Obrigado! 🙏 Antes de liberar, me diga: ' + PERGUNTA_COMPROU] }
  }

  if (perguntouCompra(anterior)) {
    const r = respostaCompra(ultima.content)
    if (r === 'nao') return { replies: [textoNaoComprou()] }
    if (r === 'sim') {
      // Se ja mandou o e-mail antes, libera direto
      for (let i = msgs.length - 2; i >= 0; i--) {
        if (msgs[i].role !== 'user') continue
        const e = emailDoTexto(msgs[i].content)
        if (e) return liberar(db, e, ip)
      }
      return { replies: [PEDE_EMAIL] }
    }
    return { replies: ['Só para eu te ajudar certinho: ' + PERGUNTA_COMPROU + ' Responda sim ou não. 🙏'] }
  }

  if (pediuEmail(anterior)) return { replies: ['Me envie o e-mail que você usou na compra, escrito completo (exemplo: maria@gmail.com). 🙏'] }
  return null
}
