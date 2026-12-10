// Biblioteca de produtos: produtos digitais com vários anúncios ativos na
// Biblioteca de Anúncios da Meta (Brasil). Atualizado à mão pelo Claude.
// "anuncios" = anúncios ativos da página no dia da busca.

export const BIBLIOTECA_ATUALIZADA_EM = '10/12/2026'

export interface ProdutoBiblioteca {
  nome: string
  nicho: string
  gancho: string // frase de destaque da capa (estilo criativo)
  preco?: string
  anuncios: number
  emoji: string
  cor: [string, string] // degradê da capa
  anuncioId: string // anúncio de exemplo na Biblioteca
  tema: string // para preencher o Gerador
}

export const PRODUTOS_BIBLIOTECA: ProdutoBiblioteca[] = [
  { nome: 'Moldes de costura prontos', nicho: 'Costura', gancho: 'Receba agora e pague depois', anuncios: 57, emoji: '🧵', cor: ['#be185d', '#f472b6'], anuncioId: '4371665072978079', tema: 'Moldes de costura prontos para imprimir, com passo a passo para iniciantes' },
  { nome: 'Roupinhas de crochê para boneca', nicho: 'Artesanato', gancho: 'O guarda-roupa feito por você', anuncios: 14, emoji: '🧶', cor: ['#9333ea', '#c084fc'], anuncioId: '1704756741364130', tema: 'Receitas de roupinhas de crochê para bonecas, explicadas ponto a ponto' },
  { nome: '+300 mapas mentais de inglês', nicho: 'Idiomas', gancho: 'Do básico ao avançado em 1 página', anuncios: 14, emoji: '🇺🇸', cor: ['#1d4ed8', '#60a5fa'], anuncioId: '1136064942537877', tema: 'Mapas mentais de inglês do básico ao avançado, um assunto por página' },
  { nome: '+300 receitas de crochê em PDF', nicho: 'Artesanato', gancho: 'Menos de 10 centavos por receita', preco: 'R$ 10', anuncios: 13, emoji: '🪡', cor: ['#b45309', '#fbbf24'], anuncioId: '1874765393939975', tema: 'Coletânea de receitas de crochê com índice, para iniciantes e avançadas' },
  { nome: 'Jejum de Daniel guiado', nicho: 'Cristão', gancho: '21 dias guiados, dia a dia', preco: 'R$ 47', anuncios: 6, emoji: '🙏', cor: ['#065f46', '#34d399'], anuncioId: '1203924272188292', tema: 'Guia do Jejum de Daniel em 21 dias com cardápio, leitura e oração diária' },
  { nome: '100 modelos de cestas lucrativas', nicho: 'Renda extra', gancho: '100 modelos + 6 bônus', anuncios: 5, emoji: '🧺', cor: ['#c2410c', '#fb923c'], anuncioId: '1479333854264920', tema: 'Modelos de cestas para vender, com lista de itens, custo e preço de venda' },
  { nome: 'Planner Devocional 2027', nicho: 'Cristão', gancho: 'Seu ano com Deus organizado', preco: 'R$ 27', anuncios: 5, emoji: '📖', cor: ['#7c2d12', '#f59e0b'], anuncioId: '1115323671563456', tema: 'Planner devocional para 2027 com leitura, oração e gratidão de cada dia' },
  { nome: 'Plano anual de leitura bíblica', nicho: 'Cristão', gancho: 'O plano para não parar no meio', preco: 'R$ 27', anuncios: 5, emoji: '✝️', cor: ['#1e3a8a', '#818cf8'], anuncioId: '1681697263497468', tema: 'Plano de leitura da Bíblia em 1 ano, com resumo e reflexão de cada dia' },
  { nome: '21 dias de oração pelo filho', nicho: 'Cristão', gancho: 'Uma mãe que ora muda a história', anuncios: 3, emoji: '👩‍👦', cor: ['#9d174d', '#fda4af'], anuncioId: '1513061714121450', tema: '21 dias de oração de mãe pelos filhos, com versículo e oração pronta por dia' },
  { nome: 'A Bíblia em 66 mapas', nicho: 'Cristão', gancho: 'Cada livro da Bíblia em 1 página', anuncios: 3, emoji: '🗺️', cor: ['#3f6212', '#a3e635'], anuncioId: '2235296293996864', tema: 'Resumo visual de cada livro da Bíblia em uma página, para estudar e ensinar' },
  { nome: 'Doces e salgados para vender', nicho: 'Renda extra', gancho: 'Lucro de R$ 7,40 por pote', anuncios: 3, emoji: '🧁', cor: ['#a21caf', '#f0abfc'], anuncioId: '1180499504361276', tema: 'Receitas de doces e salgados para vender, com calculadora de preço e lucro' },
  { nome: 'Primeira nota do MEI', nicho: 'Negócios', gancho: 'Guia visual passo a passo', anuncios: 2, emoji: '🧾', cor: ['#0f766e', '#5eead4'], anuncioId: '1846274456604925', tema: 'Guia passo a passo para o MEI emitir a primeira nota fiscal sem erro' },
]
