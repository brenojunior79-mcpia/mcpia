// "Crie a sua conta" para quem JA TEM conta (caso Alexandre, 23/12/2026). Quem compra pela Hubla ganha a conta na hora, mas o Junior
// mandava criar conta mesmo assim (a regra estava no prompt e o modelo nem sempre obedecia). Aqui fica a trava do sistema:
//  - WhatsApp, quem nunca entrou: o Junior diz que a conta ja esta pronta e pede o e-mail; o sistema confere e manda o link da senha (lib/juniorSenha.ts);
//  - WhatsApp, quem ja entrou alguma vez: ele escreve de novo sabendo disso;
//  - chat do site: a pessoa ja esta dentro da plataforma.
function norm(s: string): string { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() }

const CRIAR_RE = /\b(?:cri(?:a|e|ar|ando)|fa(?:z|ca|zer)|abr(?:a|e|ir))\b[^.!?\n]{0,30}\b(?:conta|cadastro)\b/
// "nao precisa criar outra", "o e-mail que voce usou para criar a conta": nao e ordem para criar
const NAO_E_ORDEM_RE = /\bnao (?:e )?(?:precisa|preciso|necessario)\b|\bnao crie\b|\bsem (?:precisar )?criar\b|\bem vez de criar\b|\b(?:criou|cadastrou|tentando criar)\b|\b(?:usou|usado|usando)\b[^.!?\n]{0,15}\bcriar\b/
// conta em outro lugar (Cakto, Kiwify, anuncios...): ai "criar conta" esta certo
const OUTRO_LUGAR_RE = /cakto|kiwify|kaiross|hostinger|hubla|facebook|instagram|anuncio|business|gerenciador|gmail|google|hotmail|outlook|canva|capcut|wordpress|tiktok|conta gratis|produtor|\bplataformas\b/
const NOSSA_RE = /mcpia\.site|plataforma cristao|nossa plataforma|e-?mail (?:da|que voce usou na(?: hora da)?) compra/

// A resposta manda a pessoa criar conta na NOSSA plataforma?
export function mandaCriarConta(texto: string): boolean {
  const t = norm(texto)
  if (!NOSSA_RE.test(t)) return false
  return (t.replace(/https?:\/\/[^\s?]+/g, 'link').match(/[^.!?\n]+[.!?\n]?/g) || []).some(function(f) {
    return CRIAR_RE.test(f) && !f.endsWith('?') && !NAO_E_ORDEM_RE.test(f) && !OUTRO_LUGAR_RE.test(f)
  })
}

// Falando da conta de outra pessoa ("minha esposa tambem comprou, como ela entra?"): ai criar conta pode estar certo
export function falaDeOutraPessoa(falas: string[]): boolean {
  const t = norm((falas || []).join(' \n '))
  return /\b(?:marido|esposo|esposa|filh[oa]|irma|irmao|mae|pai|amig[oa]|cunhad[oa]|sobrinh[oa]|outra pessoa)\b/.test(t) && /\b(?:dele|dela|tambem|comprou|para (?:ele|ela)|pra (?:ele|ela))\b/.test(t)
}

// true = ja entrou alguma vez; false = a conta existe e ela nunca entrou; null = nao deu para saber
export async function jaEntrouNaConta(db: any, profileId: string | null | undefined): Promise<boolean | null> {
  if (!profileId) return null
  try {
    const r = await db.auth.admin.getUserById(profileId)
    if (r.error || !r.data || !r.data.user) return null
    return !!r.data.user.last_sign_in_at
  } catch (e) { return null }
}

export const INSTRUCAO_JA_TEM_CONTA = 'ATENCAO (PRIORIDADE MAXIMA): a sua resposta mandava a pessoa CRIAR CONTA na plataforma Cristao Prospero, e isso esta ERRADO: ela JA TEM conta e ja entrou nela. NUNCA diga para ela criar conta ou fazer cadastro na plataforma. Releia a ULTIMA mensagem dela e responda a ISSO, curto. Se ela nao esta conseguindo entrar: mande o link https://www.mcpia.site/login e diga para clicar em "Entrar" com o e-mail e a senha dela (se nao lembrar a senha, "Esqueci minha senha"). Se ela quer saber por onde comecar: depois de entrar, abrir o menu "Comece aqui", que e o primeiro do menu, e assistir a aula.'

// Chat do site: a pessoa escreve de dentro da plataforma
export const INSTRUCAO_JA_ESTA_DENTRO = 'ATENCAO (PRIORIDADE MAXIMA): a sua resposta mandava a pessoa CRIAR CONTA na plataforma Cristao Prospero, e isso esta ERRADO: ela JA TEM conta e esta falando com voce de DENTRO da plataforma agora. NUNCA diga para ela criar conta ou fazer cadastro na plataforma. Releia a ULTIMA mensagem dela e responda a ISSO, curto, dizendo em qual menu fica o que ela procura. Se ela quer entrar em outro aparelho (celular ou computador): abrir https://www.mcpia.site/login nele e clicar em "Entrar" com o mesmo e-mail e a mesma senha.'
export const RESPOSTA_JA_ESTA_DENTRO = 'Você já está dentro da plataforma, então não precisa criar outra conta. 🙏\n\nMe conta o que você quer abrir, que eu te mostro onde fica.'
