// Marca que a tela "ligou": o programa da pagina carregou no aparelho e os botoes funcionam.
// Enquanto essa marca nao existe, components/AvisoNaoCarregou.tsx segura o botao e avisa o aluno.
export const MARCA_VIVA = 'data-viva'

export function marcarPaginaViva(): void {
  try { document.documentElement.setAttribute(MARCA_VIVA, '1') } catch (e) {}
}
