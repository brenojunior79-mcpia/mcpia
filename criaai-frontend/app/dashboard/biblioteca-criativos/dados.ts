// Biblioteca de Criativos (Passo 2): os 5 videos de referencia. Para trocar ou acrescentar um criativo, e so mexer aqui.
export type CriativoBib = {
  videoId: string
  titulo: string
  tipo: 'UGC' | 'Narrando o produto' | 'Mostrando o produto'
  descricao: string
  gancho: string
  corpo: string
  cta: string
  ideias: string[]
}

export const CRIATIVOS_BIB: CriativoBib[] = []
