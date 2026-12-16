import { sugerirCorrecaoEmail, perguntaEmailSuspeito } from '@/lib/juniorEmail'
// Liberacao de cadastro pelo Junior (WhatsApp).
// Quando a pessoa manda o print da tela de cadastro com o aviso "Nao encontramos uma compra com esse e-mail", o Junior pede o e-mail da compra
// e emite a marca [[LIBERAR_CADASTRO: e-mail]]. Quem libera e escreve a resposta e este arquivo (o sistema): coloca o e-mail em
// cadastro_liberados (a tela de cadastro e o banco passam a aceitar) e pede para a pessoa criar a conta de novo.

const MARCA_RE = /\[\[\s*LIBERAR_CADASTRO[^\]]*\]\]/i
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const MAX_LIBERACOES_POR_NUMERO = 3

export function pediuLiberarCadastro(texto: string): boolean {
  return MARCA_RE.test(String(texto || ''))
}

export function removerMarcaCadastro(texto: string): string {
  return String(texto || '').replace(new RegExp(MARCA_RE.source, 'gi'), '').trim()
}

export function emailDaMarcaCadastro(texto: string): string {
  const m = String(texto || '').match(MARCA_RE)
  if (!m) return ''
  const e = m[0].match(EMAIL_RE)
  return e ? e[0].trim().toLowerCase() : ''
}

export const REGRA_CADASTRO_WHATSAPP = `# LIBERAR CADASTRO (PRIORIDADE MAXIMA, vale para QUALQUER aluno)
ATENCAO MAXIMA (ordem do Breno, caso Claudineia 15/12/2026): esta regra e SO para o cadastro na plataforma Cristao Prospero (mcpia.site), quando aparece o aviso "Nao encontramos uma compra com esse e-mail". Ela NUNCA vale para cadastro ou login na KIWIFY, CAKTO ou KAIROSS. Se o print ou a conversa for da Kiwify/Cakto/Kaiross (ex.: tela "Criar nova conta" da Kiwify com o aviso "Ja existe um usuario com esse e-mail"), isso quer dizer que a pessoa JA TEM conta la: NAO pergunte outro e-mail, NAO use a marca [[LIBERAR_CADASTRO]] e NAO fale da plataforma Cristao Prospero. Explique em uma frase que ela ja tem conta na Kiwify (ou Cakto) com esse e-mail e mande o link de login dela em texto puro (Kiwify https://dashboard.kiwify.com.br/login , Cakto https://app.cakto.com.br/auth/login), dizendo para clicar em "Esqueci minha senha" se nao lembrar a senha. Quem ja e aluno com conta na plataforma Cristao Prospero tambem nunca precisa de liberacao de cadastro.
ATENCAO: esta regra NAO vale quando o assunto e o menu da ESTRUTURA EXPRESS de quem ja tem conta na plataforma (a pessoa entra, mas a Estrutura Express nao aparece ou esta bloqueada). Nesse caso use SO a regra LIBERACAO DA ESTRUTURA EXPRESS, com o e-mail que ela usa para entrar na plataforma, mesmo que a compra tenha sido feita com outro e-mail.
Voce TEM autorizacao do Breno para liberar o cadastro de QUALQUER aluno que esteja travado para entrar na plataforma. Vale quando a pessoa: (a) mandar o print da tela de cadastro (Criar conta) com o aviso vermelho "Nao encontramos uma compra com esse e-mail"; (b) disser que o cadastro nao aceita o e-mail; (c) disser que comprou (mesmo ha muito tempo, ou em outra plataforma como Kiwify) e nao consegue criar a conta, entrar ou achar as aulas na plataforma nova; (d) reclamar que as aulas antigas sumiram e ela esta tentando entrar na plataforma nova; (e) mandar print ou falar da AREA DE MEMBROS ANTIGA (tela "Faca seu login", Astro Members, "o acesso a area de membros esta temporariamente indisponivel", erro de login de outra plataforma): essa area antiga NAO existe mais, foi substituida pela plataforma Cristao Prospero (mcpia.site). Nesse caso diga em UMA frase que a area antiga foi substituida pela plataforma Cristao Prospero e peca o e-mail da compra. NUNCA diga que a area esta "indisponivel" ou "em manutencao". NUNCA use [[VERIFICAR_ASSINATURA]] nem [[CONSULTAR_COMPRA]] nesses casos e NUNCA mande link de assinatura, de checkout ou de pagamento (pay.hub.la) para quem diz que JA comprou ou esta travado para entrar: quem compra so precisa criar a conta ou entrar na plataforma. NAO passe esses casos para a equipe, NAO diga "vou verificar" nem "anotei o seu pedido": voce mesma(o) resolve com a marca abaixo. Faca assim:
1. Se ela AINDA NAO escreveu o e-mail da compra em uma mensagem de texto: peca, curto e simples: "Me escreve aqui o e-mail que você usou na compra, que eu libero o seu cadastro. 🙏". Nao tente ler o e-mail do print (pode estar errado ou cortado): peca sempre para ela digitar.
2. Quando ela escrever o e-mail: responda APENAS com a marca [[LIBERAR_CADASTRO: e-mail]] (o e-mail que ela escreveu, so um). Nao escreva mais nada. O SISTEMA libera o cadastro e escreve a resposta pedindo para ela criar a conta de novo. Quem libera e a MARCA: NUNCA escreva "vou liberar", "um momento", "ja libero" ou "anotei o seu pedido de liberacao" no lugar dela (sem a marca nada e liberado e a pessoa fica esperando).
2-B. Se o sistema disse que o e-mail "ja tem conta" e a pessoa responder que quer usar OUTRO e-mail (ex.: "esse nao e o meu", "e o com 41"): peca para ela escrever esse outro e-mail e, quando ela escrever, use a marca com ele.
3. NAO use [[CONSULTAR_COMPRA]] nesse caso, nao peca comprovante e nao pergunte onde comprou: essa regra substitui a consulta de compra. Se ela ja mandou o e-mail antes do print, use a marca direto.
4. Depois que o sistema responder, siga a conversa: se ela disser que conseguiu, siga a regra de acesso confirmado. Se ela escrever outro e-mail, repita o passo 2.`

function emailValido(e: string): boolean {
  return /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(e) && e.length <= 120
}

// Libera o e-mail para criar a conta. Devolve a resposta pronta para a pessoa.
export async function liberarCadastroPeloJunior(db: any, p: { email: string; waId?: string; nome?: string; confirmado?: boolean }): Promise<{ texto: string; liberou: boolean; humano?: boolean }> {
  const email = String(p.email || '').trim().toLowerCase()
  if (!emailValido(email)) {
    return { texto: 'Não consegui ler esse e-mail direitinho. Me escreve ele de novo, completo, por favor? 🙏', liberou: false }
  }
  // E-mail com cara de erro de digitacao (ex.: @gmai.com): pergunta antes de liberar (se a pessoa escrever o mesmo e-mail de novo, vale)
  const sug = p.confirmado ? null : sugerirCorrecaoEmail(email)
  if (sug) return { texto: perguntaEmailSuspeito(email, sug), liberou: false }
  try {
    const tel = String(p.waId || '').replace(/\D/g, '').slice(-11)
    // Ja existe conta com esse e-mail: nao precisa liberar, so entrar
    const pr = await db.from('profiles').select('id').ilike('email', email).limit(1)
    if (pr.data && pr.data.length > 0) {
      return { texto: 'Esse e-mail (' + email + ') já tem conta aqui. É só entrar em https://www.mcpia.site/login, clicar em "Entrar" e usar esse e-mail. Se esqueceu a senha, clique em "Esqueci minha senha". Me avisa se der certo! 🙏', liberou: false }
    }
    // Limite por numero: evita liberar varios e-mails para a mesma pessoa
    if (tel) {
      const cnt = await db.from('cadastro_liberados').select('email', { count: 'exact', head: true }).ilike('nota', '%Júnior (WhatsApp)%').ilike('nota', '%tel ' + tel + '%')
      if ((cnt.count || 0) >= MAX_LIBERACOES_POR_NUMERO) {
        return { texto: 'Anotei o seu pedido aqui 🙏', liberou: false, humano: true }
      }
    }
    const ja = await db.from('cadastro_liberados').select('email').ilike('email', email).limit(1)
    if (!ja.data || ja.data.length === 0) {
      const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
      const nota = 'Liberado pelo Júnior (WhatsApp) em ' + hoje + (p.nome ? ', ' + String(p.nome).slice(0, 40) : '') + (tel ? ', tel ' + tel : '')
      const ins = await db.from('cadastro_liberados').insert({ email, nota })
      if (ins.error) {
        console.error('[junior-cadastro] insert:', ins.error.message)
        return { texto: 'Tive um probleminha para liberar agora. Anotei o seu pedido aqui 🙏', liberou: false, humano: true }
      }
    }
    return {
      texto: 'Pronto, liberei o seu cadastro na plataforma Cristão Próspero com o e-mail ' + email + ' ✅\n\nAgora entra neste link, clica em "Criar conta" e faz o cadastro com esse MESMO e-mail:\nhttps://www.mcpia.site/login\n\nQuando você conseguir, me avisa aqui! 🙏',
      liberou: true,
    }
  } catch (e) {
    console.error('[junior-cadastro]', e)
    return { texto: 'Tive um probleminha para liberar agora. Anotei o seu pedido aqui 🙏', liberou: false, humano: true }
  }
}


// Trava (caso Claudineia, 15/12/2026): o print era da tela de cadastro da KIWIFY ("Ja existe um usuario com esse e-mail") e o
// Junior liberou cadastro na nossa plataforma. A liberacao so vale para o cadastro da plataforma Cristao Prospero.
const EXTERNA_RE = /kiwify|cakto|kaiross|hotmart|j[aá] existe (um )?usu[aá]rio/i
const NOSSA_RE = /n[aã]o encontramos (uma )?compra|mcpia|crist[aã]o pr[oó]spero|plataforma nova|[aá]rea de membros|\baulas?\b|\bcurso\b|mentoria/i

// A conversa recente e sobre cadastro/login na Kiwify, Cakto ou Kaiross (e nao na nossa plataforma)?
export function conversaDePlataformaExterna(linhas: any[]): boolean {
  const ult = (linhas || []).filter(function(m) { return m.type !== 'system' }).slice(-8)
  const externa = ult.some(function(m) { return EXTERNA_RE.test(String(m.body || '')) })
  if (!externa) return false
  const dela = ult.filter(function(m) { return m.direction === 'in' })
  return !dela.some(function(m) { return NOSSA_RE.test(String(m.body || '')) })
}

export function respostaContaExterna(linhas: any[]): string {
  const ult = (linhas || []).slice(-8).map(function(m) { return String(m.body || '') }).join(' ')
  if (/cakto/i.test(ult) && !/kiwify/i.test(ult)) {
    return 'Esse aviso quer dizer que você já tem conta na Cakto com esse e-mail, então não precisa criar outra. 🙏\n\nÉ só entrar por aqui com esse e-mail:\nhttps://app.cakto.com.br/auth/login\n\nSe não lembrar a senha, clique em "Esqueci minha senha". Me avisa se der certo!'
  }
  return 'Esse aviso quer dizer que você já tem conta na Kiwify com esse e-mail, então não precisa criar outra. 🙏\n\nÉ só entrar por aqui com esse e-mail:\nhttps://dashboard.kiwify.com.br/login\n\nSe não lembrar a senha, clique em "Esqueci minha senha". Me avisa se der certo!'
}

export function respostaJaTemConta(email: string): string {
  return 'Você já tem conta na plataforma Cristão Próspero' + (email ? ' com o e-mail ' + email : '') + ', então não precisa criar outra. 🙏\n\nÉ só entrar em https://www.mcpia.site/login e clicar em "Entrar". Se não lembrar a senha, clique em "Esqueci minha senha". Me avisa se der certo!'
}

// Caso Lucas (16/12/2026): quem ja tem conta recebia o mesmo "Voce ja tem conta..." a cada mensagem, enquanto dizia que o
// e-mail para trocar a senha nao chegava. Agora: 1a vez manda entrar; 2a vez ensina a pedir a senha nova (spam, link e nao codigo);
// 3a vez anota e passa a conversa para o Breno. Nunca repete o mesmo texto.
const JA_TEM_CONTA_RE = /Você já tem conta na plataforma Cristão Próspero|já tem conta aqui\. É só entrar/
const SENHA_NAO_CHEGA_RE = /o e-mail para criar uma senha nova/

export function respostaSenhaNaoChega(email: string): string {
  return 'Entendi, o e-mail para criar uma senha nova não está chegando. Vamos tentar assim:\n\n' +
    '1. Em https://www.mcpia.site/login toque em "Esqueci minha senha" e digite exatamente: ' + (email || 'o e-mail da sua conta') + '\n' +
    '2. Espere 2 minutos e procure também nas pastas Spam e Promoções do e-mail.\n' +
    '3. Chega um link (não é código): toque nele e crie a senha nova.\n\nMe avisa se chegou! 🙏'
}

export function respostaContaJaExiste(email: string, linhas: any[]): { texto: string; humano: boolean } {
  const enviados = (linhas || []).filter(function(m) { return m.direction === 'out' }).slice(-12).map(function(m) { return String(m.body || '') })
  if (!enviados.some(function(t) { return JA_TEM_CONTA_RE.test(t) })) return { texto: respostaJaTemConta(email), humano: false }
  if (!enviados.some(function(t) { return SENHA_NAO_CHEGA_RE.test(t) })) return { texto: respostaSenhaNaoChega(email), humano: false }
  return { texto: 'Anotei aqui que o e-mail para trocar a senha não está chegando para você. Vou cuidar do seu acesso 🙏', humano: true }
}

// Conversa de problema de acesso (area de membros antiga, nao consigo entrar, erro de cadastro...)? Serve de trava no sistema:
// se o modelo errar e pedir a conferencia do PLANO ou a consulta de compra, o sistema troca pela liberacao de cadastro.
const CONTEXTO_ACESSO_RE = /[aá]rea de membros|astro members|astro|fa[cç]a seu login|acesso.{0,40}indispon|n[aã]o consigo (entrar|acessar|logar|fazer login)|sem acesso|n[aã]o tenho acesso|aulas? (antigas|sumiram|sumiu)|n[aã]o encontramos uma compra|n[aã]o aceita o e-?mail|criar (a )?conta/i
const CONTEXTO_PLANO_RE = /\b(plano|planos|pro|premium|starter|assinatura|assinar|cr[eé]ditos?|renova[cç][aã]o|cart[aã]o|fatura)\b/i

export function conversaDeProblemaDeAcesso(linhas: any[]): boolean {
  const ult = (linhas || []).slice(-14)
  const temAcesso = ult.some(function(m) { return CONTEXTO_ACESSO_RE.test(String(m.body || '')) })
  if (!temAcesso) return false
  // se a PESSOA esta falando de plano/assinatura/creditos nas ultimas mensagens, nao e problema de acesso
  const dela = ult.filter(function(m) { return m.direction === 'in' && m.type === 'text' }).slice(-4)
  return !dela.some(function(m) { return CONTEXTO_PLANO_RE.test(String(m.body || '')) })
}

// O Junior PROMETEU liberar o cadastro ("Vou liberar o seu cadastro agora. Um momento!") em vez de usar a marca
export function prometeuLiberarCadastro(texto: string): boolean {
  const t = String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return /\b(vou|irei|ja\s+vou|deixa\s+eu|vamos)\s+(te\s+)?liberar|\b(estou|to|ja\s+estou)\s+liberando|pedido\s+de\s+liberac|\blibero\s+(o\s+seu|seu|agora|ja)|liberar\s+(o\s+)?seu\s+(cadastro|acesso)\s+(agora|ja)|um\s+momento.{0,40}liber|liber\w*.{0,120}um\s+momento|liber\w*.{0,80}vou\s+fazer\s+isso/.test(t)
}

// O texto ja pede o e-mail para a pessoa ("Me escreve aqui o e-mail que voce usou na compra...")
export function pedeEmailDaCompra(texto: string): boolean {
  const t = String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return /me\s+(escreve|manda|passa|confirma|informa)\b.{0,30}e-?mail|qual\s+(e\s+)?(o\s+)?e-?mail|e-?mail\s+que\s+voce\s+(usou|comprou)/.test(t)
}

// E-mail que a PESSOA escreveu DEPOIS da ultima resposta enviada (o e-mail novo, que ainda nao foi tratado)
export function emailNovoDaPessoa(linhas: any[]): string {
  const l = linhas || []
  for (let i = l.length - 1; i >= 0; i--) {
    const m = l[i]
    if (m.direction === 'out' && m.type !== 'system') break
    if (m.direction !== 'in') continue
    const e = String(m.body || '').replace(/\s+/g, '').match(EMAIL_RE)
    if (e) return e[0].toLowerCase()
  }
  return ''
}

// ultimo e-mail que a PESSOA escreveu na conversa
export function ultimoEmailDaPessoa(linhas: any[]): string {
  const ins = (linhas || []).filter(function(m) { return m.direction === 'in' }).reverse()
  for (const m of ins) {
    const e = String(m.body || '').replace(/\s+/g, '').match(EMAIL_RE)
    if (e) return e[0].toLowerCase()
  }
  return ''
}
