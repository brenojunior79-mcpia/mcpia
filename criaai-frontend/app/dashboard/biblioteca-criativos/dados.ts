// Biblioteca de Criativos (Passo 2): os videos de referencia. Para trocar ou acrescentar um criativo, e so mexer aqui.
// Os campos tipo, descricao, baixar e cenas sao opcionais: o que estiver vazio nao aparece na tela.
// - baixar: link direto para o aluno baixar o video (ex.: link de download do Vimeo ou do Google Drive).
// - cenas: a transcricao por cena que aparece quando o aluno clica no criativo.
export type Etapa = 'Gancho' | 'Problema' | 'Virada' | 'Demonstração' | 'Prova' | 'Oferta' | 'CTA'

export type Cena = {
  tempo: string // "0:09"
  etapa: Etapa
  fala: string // o que e dito
  visual?: string // o que aparece na tela
}

export type CriativoBib = {
  videoId: string
  titulo: string
  tipo?: 'UGC' | 'Narrando o produto' | 'Mostrando o produto'
  descricao?: string
  baixar?: string
  cenas?: Cena[]
}

export const CRIATIVOS_BIB: CriativoBib[] = [
  { videoId: '1253742024', titulo: 'Criativo 1' },
  { videoId: '1253742014', titulo: 'Criativo 2' },
  { videoId: '1253742010', titulo: 'Criativo 3' },
  { videoId: '1253742012', titulo: 'Criativo 4' },
  { videoId: '1253742011', titulo: 'Criativo 5' },
]
