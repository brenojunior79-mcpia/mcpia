// Biblioteca de Criativos (Passo 2): os videos de referencia. Para trocar ou acrescentar um criativo, e so mexer aqui.
// Os campos tipo, descricao, gancho, corpo, cta e ideias sao opcionais: o que estiver vazio nao aparece na tela.
export type CriativoBib = {
  videoId: string
  titulo: string
  tipo?: 'UGC' | 'Narrando o produto' | 'Mostrando o produto'
  descricao?: string
  gancho?: string
  corpo?: string
  cta?: string
  ideias?: string[]
}

export const CRIATIVOS_BIB: CriativoBib[] = [
  { videoId: '1253742024', titulo: 'Criativo 1' },
  { videoId: '1253742014', titulo: 'Criativo 2' },
  { videoId: '1253742010', titulo: 'Criativo 3' },
  { videoId: '1253742012', titulo: 'Criativo 4' },
  { videoId: '1253742011', titulo: 'Criativo 5' },
]
