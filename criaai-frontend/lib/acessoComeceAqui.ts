// Menu "Comece aqui" (aula inicial de como usar a plataforma), logo abaixo do Painel do Aluno.
// Pedido do Breno (15/12/2026): por enquanto so ELE (admin) ve, ate gravar a aula.
// Para liberar para todos os alunos: coloque o numero do video do Vimeo em COMECE_AQUI_VIDEO e mude COMECE_AQUI_PARA_ALUNOS para true.
// Ao liberar: ponha '/dashboard/comece-aqui' em MENUS_ABERTOS_SEM_PLANO (lib/acessoSemPlano.ts), atualize a regra 17 do Junior
// e diga a ele para indicar esta aula a quem pergunta por onde comecar.
export const COMECE_AQUI_PARA_ALUNOS = false
export const COMECE_AQUI_VIDEO = '' // numero do video no Vimeo (ex.: '1133466432')

export function podeVerComeceAqui(isAdmin: boolean): boolean {
  return isAdmin || COMECE_AQUI_PARA_ALUNOS
}
