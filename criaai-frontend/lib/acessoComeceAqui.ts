// Menu "Comece aqui" (aula inicial de como usar a plataforma), logo abaixo do Painel do Aluno.
// Liberado para todos os alunos em 18/12/2026 (ordem do Breno), com a aula "Entendendo Tudo Agora".
// Quem ainda nao abriu este menu ve o guia "Clique aqui" (components/GuiaComeceAqui.tsx) ate abrir a aula.
export const COMECE_AQUI_PARA_ALUNOS = true
export const COMECE_AQUI_VIDEO = '1256517373' // numero do video no Vimeo
export const COMECE_AQUI_TITULO = 'Entendendo Tudo Agora'
// Guardado no aparelho quando a pessoa abre o Comece aqui: depois disso o guia nao aparece mais
export const CHAVE_COMECE_VISTO = 'mcpia_comece_aqui_visto'

// O guia "Clique aqui" so aparece para quem criou a conta a partir de 15/12/2026 (quem comprou nos 3 dias antes de
// a aula sair, ordem do Breno de 18/12/2026) e para todo aluno novo dali em diante. Alunos antigos nao veem o guia.
export const GUIA_CONTAS_DESDE = Date.parse('2026-12-15T00:00:00-03:00')
export function mostraGuiaComeceAqui(isAdmin: boolean, createdAt: string | null | undefined): boolean {
  if (isAdmin) return true
  const t = createdAt ? Date.parse(createdAt) : NaN
  return !isNaN(t) && t >= GUIA_CONTAS_DESDE
}

export function podeVerComeceAqui(isAdmin: boolean): boolean {
  return isAdmin || COMECE_AQUI_PARA_ALUNOS
}
