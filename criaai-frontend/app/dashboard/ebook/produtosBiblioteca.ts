// Biblioteca de produtos: produtos digitais com vários anúncios ativos na
// Biblioteca de Anúncios da Meta (Brasil). Atualizado à mão pelo Claude.
// "anuncios" = anúncios ativos da página no dia da busca.
// "precoBase" serve só para o exemplo de faturamento (estimativa, não é dado real de vendas).

export const BIBLIOTECA_ATUALIZADA_EM = '10/12/2026'

export type Concorrencia = 'Poucos' | 'Médio' | 'Muitos'

export interface ProdutoBiblioteca {
  nome: string
  nicho: string
  gancho: string // frase do anúncio
  preco?: string
  precoBase: number // preço usado no exemplo de faturamento
  anuncios: number
  emoji: string
  cor: [string, string] // cor de fundo enquanto a imagem carrega
  anuncioId: string // anúncio de exemplo na Biblioteca
  site?: string // página de vendas (sem site = vende pelo WhatsApp)
  tema: string // para preencher o Gerador
  oQueFaz: string
  paraQuem: string
  descricao: string
  concorrencia: Concorrencia
}

export const PRODUTOS_BIBLIOTECA: ProdutoBiblioteca[] = [
  {
    nome: 'Moldes de costura prontos', nicho: 'Costura', gancho: 'Receba agora e pague depois', precoBase: 27, anuncios: 57, emoji: '🧵', cor: ['#be185d', '#f472b6'], anuncioId: '4371665072978079',
    tema: 'Moldes de costura prontos para imprimir, com passo a passo para iniciantes',
    oQueFaz: 'Entrega mais de 200 moldes de bolsas e necessaires prontos para imprimir, cortar e costurar.',
    paraQuem: 'Mulheres que costuram em casa e querem fazer peças bonitas para usar ou vender.',
    descricao: 'Coleção de moldes com passo a passo. A venda é feita pelo WhatsApp, com a oferta "receba agora e pague depois".',
    concorrencia: 'Médio',
  },
  {
    nome: 'Roupinhas de crochê para boneca', nicho: 'Artesanato', gancho: 'O guarda-roupa feito por você', precoBase: 19.9, anuncios: 14, emoji: '🧶', cor: ['#9333ea', '#c084fc'], anuncioId: '1704756741364130', site: 'https://bonequinhasdeafeto.netlify.app',
    tema: 'Receitas de roupinhas de crochê para bonecas, explicadas ponto a ponto',
    oQueFaz: 'Ensina a fazer vestidos e roupinhas de crochê para bonecas, receita por receita.',
    paraQuem: 'Mães, avós e artesãs que fazem crochê e querem presentear ou vender.',
    descricao: 'Receitas ilustradas de roupinhas para bonecas. Vende muito como presente, principalmente perto do Natal e do Dia das Crianças.',
    concorrencia: 'Poucos',
  },
  {
    nome: '+300 mapas mentais de inglês', nicho: 'Idiomas', gancho: 'Do básico ao avançado em 1 página', precoBase: 27, anuncios: 14, emoji: '🇺🇸', cor: ['#1d4ed8', '#60a5fa'], anuncioId: '1136064942537877',
    tema: 'Mapas mentais de inglês do básico ao avançado, um assunto por página',
    oQueFaz: 'Resume cada assunto de inglês numa página só, com desenhos e exemplos.',
    paraQuem: 'Adultos que querem aprender inglês sozinhos, sem curso caro.',
    descricao: 'Mais de 300 mapas mentais organizados do nível iniciante ao avançado. Fácil de imprimir e estudar pelo celular.',
    concorrencia: 'Muitos',
  },
  {
    nome: '+300 receitas de crochê em PDF', nicho: 'Artesanato', gancho: 'Menos de 10 centavos por receita', preco: 'R$ 10', precoBase: 10, anuncios: 13, emoji: '🪡', cor: ['#b45309', '#fbbf24'], anuncioId: '1874765393939975', site: 'https://bau-do-croche-302-receitas.lovable.app',
    tema: 'Coletânea de receitas de crochê com índice, para iniciantes e avançadas',
    oQueFaz: 'Junta mais de 300 receitas de crochê num PDF só, com índice para achar rápido.',
    paraQuem: 'Quem faz crochê e gosta de ter receitas novas, principalmente mulheres acima dos 40.',
    descricao: 'Coletânea de receitas de crochê (toalhinhas, peças de casa, roupinhas) com preço baixo para vender muito.',
    concorrencia: 'Muitos',
  },
  {
    nome: 'Jejum de Daniel guiado', nicho: 'Cristão', gancho: '21 dias guiados, dia a dia', preco: 'R$ 47', precoBase: 47, anuncios: 6, emoji: '🙏', cor: ['#065f46', '#34d399'], anuncioId: '1203924272188292', site: 'https://jejum-de-daniel-guiado.vercel.app',
    tema: 'Guia do Jejum de Daniel em 21 dias com cardápio, leitura e oração diária',
    oQueFaz: 'Guia os 21 dias do Jejum de Daniel com cardápio, leitura bíblica e oração de cada dia.',
    paraQuem: 'Cristãos que querem fazer o jejum do jeito certo, sem se perder no caminho.',
    descricao: 'Plano completo de 21 dias. Vende bem no começo do ano, quando muitas igrejas fazem o jejum.',
    concorrencia: 'Médio',
  },
  {
    nome: '100 modelos de cestas lucrativas', nicho: 'Renda extra', gancho: '100 modelos + 6 bônus', precoBase: 19.9, anuncios: 5, emoji: '🧺', cor: ['#c2410c', '#fb923c'], anuncioId: '1479333854264920', site: 'https://cestaslucrativas.online',
    tema: 'Modelos de cestas para vender, com lista de itens, custo e preço de venda',
    oQueFaz: 'Mostra 100 modelos de cestas de presente com lista de itens e quanto cobrar.',
    paraQuem: 'Quem quer uma renda extra montando cestas em casa (café da manhã, Natal, Dia das Mães).',
    descricao: 'Catálogo de cestas prontas para copiar e vender, com bônus de embalagem e divulgação.',
    concorrencia: 'Poucos',
  },
  {
    nome: 'Planner Devocional 2027', nicho: 'Cristão', gancho: 'Seu ano com Deus organizado', preco: 'R$ 27', precoBase: 27, anuncios: 5, emoji: '📖', cor: ['#7c2d12', '#f59e0b'], anuncioId: '1115323671563456', site: 'https://www.plannermulhervirtuosa.com',
    tema: 'Planner devocional para 2027 com leitura, oração e gratidão de cada dia',
    oQueFaz: 'Organiza o ano com 52 devocionais, plano de leitura da Bíblia, diário de oração e datas cristãs.',
    paraQuem: 'Mulheres cristãs que querem ter um tempo com Deus todos os dias.',
    descricao: 'Planner para imprimir, com uma devocional por semana. Vende muito em dezembro e janeiro, na virada do ano.',
    concorrencia: 'Médio',
  },
  {
    nome: 'Plano anual de leitura bíblica', nicho: 'Cristão', gancho: 'O plano para não parar no meio', preco: 'R$ 27', precoBase: 27, anuncios: 5, emoji: '✝️', cor: ['#1e3a8a', '#818cf8'], anuncioId: '1681697263497468', site: 'https://editoragrafen.com.br',
    tema: 'Plano de leitura da Bíblia em 1 ano, com resumo e reflexão de cada dia',
    oQueFaz: 'Divide a Bíblia inteira em leituras curtas, uma por dia, durante 1 ano.',
    paraQuem: 'Cristãos que já tentaram ler a Bíblia toda e pararam no meio.',
    descricao: 'Plano de leitura com checklist e reflexão diária. Ótimo para vender no fim e no começo do ano.',
    concorrencia: 'Médio',
  },
  {
    nome: '21 dias de oração pelo filho', nicho: 'Cristão', gancho: 'Uma mãe que ora muda a história', precoBase: 19.9, anuncios: 3, emoji: '👩‍👦', cor: ['#9d174d', '#fda4af'], anuncioId: '1513061714121450',
    tema: '21 dias de oração de mãe pelos filhos, com versículo e oração pronta por dia',
    oQueFaz: 'Traz uma oração pronta e um versículo por dia, durante 21 dias, para a mãe orar pelo filho.',
    paraQuem: 'Mães cristãs preocupadas com os filhos (saúde, vícios, escolhas, futuro).',
    descricao: 'Guia de oração curto e emocionante. Vendido pelo WhatsApp, com forte apelo para mães.',
    concorrencia: 'Poucos',
  },
  {
    nome: 'A Bíblia em 66 mapas', nicho: 'Cristão', gancho: 'Cada livro da Bíblia em 1 página', precoBase: 27, anuncios: 3, emoji: '🗺️', cor: ['#3f6212', '#a3e635'], anuncioId: '2235296293996864', site: 'https://biblia-em-66-mapas.lovable.app',
    tema: 'Resumo visual de cada livro da Bíblia em uma página, para estudar e ensinar',
    oQueFaz: 'Resume cada um dos 66 livros da Bíblia numa página com desenhos.',
    paraQuem: 'Professores de escola bíblica, líderes e quem quer entender a Bíblia de forma simples.',
    descricao: 'Mapas visuais para estudar e ensinar. Serve para estudo pessoal, célula e escola dominical.',
    concorrencia: 'Poucos',
  },
  {
    nome: 'Doces e salgados para vender', nicho: 'Renda extra', gancho: 'Lucro de R$ 7,40 por pote', precoBase: 19.9, anuncios: 3, emoji: '🧁', cor: ['#a21caf', '#f0abfc'], anuncioId: '1180499504361276', site: 'https://heartfelt-nasturtium-377c66.netlify.app',
    tema: 'Receitas de doces e salgados para vender, com calculadora de preço e lucro',
    oQueFaz: 'Ensina receitas de doces e salgados que vendem bem, com o custo e o lucro de cada uma.',
    paraQuem: 'Quem quer ganhar dinheiro cozinhando em casa.',
    descricao: 'Receitas para vender, com calculadora de preço. Nicho grande e que vende o ano todo, mais forte no fim do ano.',
    concorrencia: 'Muitos',
  },
  {
    nome: 'Primeira nota do MEI', nicho: 'Negócios', gancho: 'Guia visual passo a passo', precoBase: 19.9, anuncios: 2, emoji: '🧾', cor: ['#0f766e', '#5eead4'], anuncioId: '1846274456604925', site: 'https://primeiranotamei.lovable.app',
    tema: 'Guia passo a passo para o MEI emitir a primeira nota fiscal sem erro',
    oQueFaz: 'Mostra com imagens, tela por tela, como o MEI emite a nota fiscal.',
    paraQuem: 'Microempreendedores que têm medo de errar na nota fiscal.',
    descricao: 'Guia visual curto e direto. Público grande e com uma dor clara: não saber emitir a nota.',
    concorrencia: 'Poucos',
  },
]

// Exemplo simples de faturamento: 5 vendas por dia, 30 dias.
export function faturamentoExemplo(p: ProdutoBiblioteca) {
  const porDia = 5
  const mes = p.precoBase * porDia * 30
  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
  return { porDia, preco: p.precoBase.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), mes: fmt(mes) }
}
