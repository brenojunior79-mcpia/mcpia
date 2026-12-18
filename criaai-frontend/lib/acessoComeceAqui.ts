// Menu "Comece aqui" (aula inicial de como usar a plataforma), logo abaixo do Painel do Aluno.
// Liberado para todos os alunos em 18/12/2026 (ordem do Breno), com a aula "Entendendo Tudo Agora".
// Quem ainda nao abriu este menu ve o guia "Clique aqui" (components/GuiaComeceAqui.tsx) ate abrir a aula.
export const COMECE_AQUI_PARA_ALUNOS = true
export const COMECE_AQUI_VIDEO = '1256517373' // numero do video no Vimeo
export const COMECE_AQUI_TITULO = 'Entendendo Tudo Agora'
// Guardado no aparelho quando a pessoa abre o Comece aqui: depois disso o guia nao aparece mais
export const CHAVE_COMECE_VISTO = 'mcpia_comece_aqui_visto'

export function podeVerComeceAqui(isAdmin: boolean): boolean {
  return isAdmin || COMECE_AQUI_PARA_ALUNOS
}
