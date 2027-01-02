// Senha nova pelo Junior (WhatsApp). Pedido do Breno (16/12/2026, casos Lucas e Nilva): quem ja tem conta e diz que o e-mail
// de "Esqueci minha senha" nao chega NAO recebe instrucao generica nem "anotei o seu pedido". O Junior pede o e-mail, confere
// no sistema e resolve na hora:
//  - e-mail igual ao da conta: manda pelo WhatsApp o link para criar a senha nova (nao depende do e-mail chegar);
//  - e-mail diferente (ex.: faltou uma letra no cadastro) e livre: corrige o e-mail da conta e manda o link;
//  - e-mail que e de outra conta: avisa qual e o e-mail da conta deste WhatsApp e manda o link dela.
// So vale para a conta ligada a esta conversa (ligada pelo numero do WhatsApp). A troca de e-mail exige que o WhatsApp
// do cadastro seja este numero. O link abre /auth/confirm, que leva para a tela de senha nova; o codigo so e gasto quando
// a pessoa salva a senha (a previa do link no WhatsApp nao gasta).
import { respostaJaTemConta, conversaDePlataformaExterna, emailNovoDaPessoa, leituraEmailNovo } from '@/lib/juniorCadastro'
import { sugerirCorrecaoEmail, type EmailLido } from '@/lib/juniorEmail'

const SITE = 'https://www.mcpia.site'
export const PEDIDO_EMAIL_SENHA = 'Me escreve aqui o e-mail que você está usando para entrar, que eu confiro no sistema e já resolvo para você. 🙏'
// Conta criada pelo sistema na compra e a pessoa nunca entrou (caso Alexandre, 23/12/2026): nada de "crie a sua conta". A pessoa responde
// com o e-mail e o sistema confere (e corrige, se ela comprou com o e-mail errado) e manda o link da senha.
export const CONTA_PRONTA = 'A sua conta já está criada, então não precisa criar outra. ✅\n\n' + PEDIDO_EMAIL_SENHA
const MAX_LINKS = 4
// Antes de TROCAR o e-mail da conta, o sistema precisa ter certeza do que a pessoa escreveu (caso Marcel, 29/12/2026: gravou o texto da
// mensagem grudado no e-mail). Com duvida, pergunta uma vez; se continuar em duvida, o Breno olha.
const CONFERE_ESPACO = 'Quero ter certeza do seu e-mail antes de mexer na sua conta. Me escreve aqui só ele, completo e sem espaço no meio, por favor? 🙏'
const CONFERE_DOIS = 'Vi mais de um e-mail na sua mensagem. Me escreve aqui só o e-mail que você quer usar para entrar, por favor? 🙏'
const CONFERE_LETRA = 'Só pra confirmar o e-mail da sua conta: '
function perguntaAntesDeTrocar(lido: EmailLido, digitado: string, env: string[]): Resultado | null {
  // Ja pedimos o e-mail sem espaco e ela escreveu de novo partido no ponto (o teclado poe o espaco sozinho): vale tudo junto
  const jaConferiu = lido.junto && env.some(function(t) { return t.indexOf(CONFERE_ESPACO) >= 0 })
  if (!lido.certeza && !jaConferiu) {
    if (env.some(function(t) { return t.indexOf(CONFERE_ESPACO) >= 0 || t.indexOf(CONFERE_DOIS) >= 0 })) return { texto: 'Deixa eu olhar a sua conta com calma e já te respondo. 🙏', humano: true }
    return { texto: lido.dois ? CONFERE_DOIS : CONFERE_ESPACO, humano: false }
  }
  // "@htomail.com", "@gmai.com": pergunta; se a pessoa escrever o mesmo de novo, vale o que ela escreveu
  const sug = sugerirCorrecaoEmail(digitado)
  if (sug && !env.some(function(t) { return t.indexOf(CONFERE_LETRA + 'você escreveu ' + digitado + '.') >= 0 })) {
    return { texto: CONFERE_LETRA + 'você escreveu ' + digitado + '. Não seria ' + sug + '? Me escreve aqui o e-mail certo, por favor? 🙏', humano: false }
  }
  return null
}

const JA_TEM_CONTA_RE = /Você já tem conta na plataforma Cristão Próspero|já tem conta aqui\. É só entrar/
const SENHA_RE = /(senha|c[oó]digo|link|e-?mail)[^.!?\n]{0,40}\b(n[aã]o|nao|nunca)\b[^.!?\n]{0,15}\b(chega|chegou|vem|veio|aparece|apareceu|libera|liberou|funciona|deu certo|d[aá] certo)|\b(n[aã]o|nao)\b[^.!?\n]{0,10}\b(chega|chegou|vem|veio|libera)\b[^.!?\n]{0,40}(senha|c[oó]digo|link|e-?mail)|esqueci (a |minha )?senha|trocar (a |minha )?senha|redefinir (a |minha )?senha|recuperar (a |minha )?senha/i
const RESOLVIDO_RE = /\b(consegui|entrei|funcionou|deu certo)\b/i
const NAO_RESOLVIDO_RE = /\b(n[aã]o|nao|nunca)\b[^.!?\n]{0,12}\b(consegui|entrei|funcionou|deu certo)\b/i

function sohDigitos(s: string): string { return String(s || '').replace(/\D/g, '') }
function falasDela(linhas: any[]): string[] {
  // mensagens da pessoa depois da ultima resposta enviada (texto ou audio transcrito)
  const out: string[] = []
  for (let i = (linhas || []).length - 1; i >= 0; i--) {
    const m = linhas[i]
    if (m.direction === 'out' && m.type !== 'system') break
    if (m.direction === 'in') out.push(String(m.body || ''))
  }
  return out
}
function enviados(linhas: any[]): string[] {
  return (linhas || []).filter(function(m) { return m.direction === 'out' && m.type !== 'system' }).map(function(m) { return String(m.body || '') })
}

// A pessoa esta dizendo que nao consegue trocar a senha (e-mail/codigo/link nao chega)?
export function falaDeSenhaNaoChega(linhas: any[]): boolean {
  if (conversaDePlataformaExterna(linhas)) return false
  const f = falasDela(linhas)
  // "Consegui!" / "deu certo" depois do link: nao manda outro
  if (f.some(function(t) { return RESOLVIDO_RE.test(t) && !NAO_RESOLVIDO_RE.test(t) })) return false
  return f.some(function(t) { return SENHA_RE.test(t) })
}

// O Junior pediu o e-mail para conferir e a pessoa respondeu com um e-mail
export function respondeuEmailDaSenha(linhas: any[]): boolean {
  const env = enviados(linhas)
  const ultimo = env.length ? env[env.length - 1] : ''
  return [PEDIDO_EMAIL_SENHA, CONFERE_ESPACO, CONFERE_DOIS, CONFERE_LETRA].some(function(p) { return ultimo.indexOf(p) >= 0 }) && !!emailNovoDaPessoa(linhas)
}

export function casoDeSenha(linhas: any[]): boolean {
  return falaDeSenhaNaoChega(linhas) || respondeuEmailDaSenha(linhas)
}

export function linkSenhaNova(hashedToken: string): string {
  return SITE + '/auth/confirm?token_hash=' + encodeURIComponent(hashedToken) + '&type=recovery'
}

type Resultado = { texto: string; humano: boolean }

// Resposta do sistema para quem ja tem conta (conversa ligada a um perfil) e esta travado para entrar
// criarConta = o Junior ia mandar criar conta (lib/juniorConta.ts); entrou = ja entrou alguma vez na conta?
export async function resolverContaJaExiste(db: any, p: { profileId: string; waId: string; linhas: any[]; criarConta?: boolean; entrou?: boolean | null }): Promise<Resultado> {
  const linhas = p.linhas || []
  const pr = await db.from('profiles').select('id, email, whatsapp').eq('id', p.profileId).maybeSingle()
  const conta = (pr && pr.data) || null
  const emailConta = String((conta && conta.email) || '').trim().toLowerCase()
  if (!conta || !emailConta) return { texto: respostaJaTemConta(''), humano: false }

  const env = enviados(linhas).slice(-20)
  // Quem ja usa a conta e escreveu outro e-mail por outro motivo: o e-mail da conta nao e trocado
  const lido = leituraEmailNovo(linhas)
  let digitado = p.criarConta && p.entrou !== false && !respondeuEmailDaSenha(linhas) ? '' : lido.email
  // Escreveu o e-mail da conta com um espaco no meio: e o da conta mesmo
  if (digitado && !lido.dois && lido.opcoes.indexOf(emailConta) >= 0) digitado = emailConta
  const jaPediu = env.some(function(t) { return t.indexOf(PEDIDO_EMAIL_SENHA) >= 0 })
  const falaSenha = falaDeSenhaNaoChega(linhas)
  const jaDisseConta = env.some(function(t) { return JA_TEM_CONTA_RE.test(t) })

  // Primeira vez, e a pessoa nao falou de senha (ex.: tentou criar outra conta): so avisa que ja tem conta
  if (!digitado && !falaSenha && !jaDisseConta && !(p.criarConta && jaPediu)) return { texto: p.criarConta && p.entrou === false ? CONTA_PRONTA : respostaJaTemConta(emailConta), humano: false }
  // Falou que a senha nao chega: pede o e-mail para conferir (uma vez)
  if (!digitado && !jaPediu) return { texto: PEDIDO_EMAIL_SENHA, humano: false }

  // Trava: muitos links na mesma conversa = algo diferente acontecendo, vai para o Breno
  const links = env.filter(function(t) { return t.indexOf('/auth/confirm?token_hash=') >= 0 }).length
  if (links >= MAX_LINKS) return { texto: 'Deixa eu olhar a sua conta com calma e já te respondo. 🙏', humano: true }

  let emailFinal = emailConta
  let situacao: 'igual' | 'corrigido' | 'outra' = 'igual'
  if (digitado && digitado !== emailConta) {
    const outro = await db.from('profiles').select('id, whatsapp').ilike('email', digitado).limit(1)
    const deOutra = outro.data && outro.data.length > 0 && outro.data[0].id !== conta.id
    const mesmoNumero = sohDigitos(conta.whatsapp).slice(-8) !== '' && sohDigitos(conta.whatsapp).slice(-8) === sohDigitos(p.waId).slice(-8)
    // Duas contas da mesma pessoa (o mesmo WhatsApp nas duas): vale a do e-mail que ela escreveu
    const outraEhDela = deOutra && sohDigitos(outro.data[0].whatsapp).slice(-8) !== '' && sohDigitos(outro.data[0].whatsapp).slice(-8) === sohDigitos(p.waId).slice(-8)
    if (outraEhDela) {
      emailFinal = digitado
    } else if (deOutra) {
      situacao = 'outra'
    } else if (mesmoNumero) {
      const duvida = perguntaAntesDeTrocar(lido, digitado, env)
      if (duvida) return duvida
      const up = await db.auth.admin.updateUserById(conta.id, { email: digitado, email_confirm: true })
      if (!up.error) {
        await db.from('profiles').update({ email: digitado }).eq('id', conta.id)
        emailFinal = digitado
        situacao = 'corrigido'
      } else {
        console.error('[junior-senha] troca de e-mail falhou:', up.error.message)
        situacao = 'outra'
      }
    } else {
      situacao = 'outra'
    }
  }

  const gl = await db.auth.admin.generateLink({ type: 'recovery', email: emailFinal })
  const hash = gl && gl.data && gl.data.properties && gl.data.properties.hashed_token
  if (gl.error || !hash) {
    console.error('[junior-senha] link falhou:', gl.error ? gl.error.message : 'sem codigo')
    return { texto: 'Deixa eu olhar a sua conta com calma e já te respondo. 🙏', humano: true }
  }
  const link = linkSenhaNova(hash)
  const fim = '\n\nDepois é só entrar em ' + SITE + '/login com o e-mail ' + emailFinal + ' e a senha nova. Me avisa se deu certo! 🙏'
  if (situacao === 'corrigido') {
    return { texto: 'Conferi aqui no sistema: a sua conta estava com o e-mail ' + emailConta + ', diferente do seu. Já corrigi para ' + emailFinal + ' ✅\n\nAgora toque neste link e crie a sua senha nova:\n' + link + fim, humano: false }
  }
  if (situacao === 'outra') {
    return { texto: 'Conferi aqui no sistema: a conta deste WhatsApp está com o e-mail ' + emailConta + ' ✅\n\nToque neste link e crie a sua senha nova:\n' + link + fim, humano: false }
  }
  return { texto: 'Conferi aqui no sistema: o e-mail da sua conta é ' + emailFinal + ' ✅\n\nPara você não depender do e-mail chegar, toque neste link e crie a sua senha nova agora:\n' + link + fim, humano: false }
}
