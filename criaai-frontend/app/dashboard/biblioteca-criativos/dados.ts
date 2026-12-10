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
  {
    videoId: '1253742024', titulo: 'Apostila de instalações elétricas', tipo: 'Mostrando o produto',
    descricao: 'Curto e direto: mostra o material, fala do ganho e já dá o preço.',
    baixar: '/biblioteca-criativos/eletricista.mp4',
    cenas: [
      { tempo: '0:00', etapa: 'Gancho', fala: 'Essa aqui é a apostila com as 18 instalações elétricas mais comuns de residência.' },
      { tempo: '0:05', etapa: 'Virada', fala: 'Esse material aqui vai te fazer ganhar dinheiro de verdade e se profissionalizar de vez no mercado.' },
      { tempo: '0:11', etapa: 'Demonstração', fala: 'São as instalações que mais aparecem no dia a dia, que todo mundo precisa e que eletricista cobra caro em qualquer cidade do Brasil. Tudo passo a passo, com videoaulas práticas e a apostila completa para você consultar sempre que precisar.' },
      { tempo: '0:25', etapa: 'Oferta', fala: 'Por apenas R$ 10,' },
      { tempo: '0:26', etapa: 'CTA', fala: 'chama no WhatsApp aqui embaixo e garante o seu agora.' },
    ],
  },
  {
    videoId: '1253742014', titulo: 'Geladinho gourmet com base italiana', tipo: 'Narrando o produto',
    descricao: 'Começa apontando um erro comum, mostra a solução e fecha com a possibilidade de renda.',
    baixar: '/biblioteca-criativos/geladinho.mp4',
    cenas: [
      { tempo: '0:00', etapa: 'Gancho', fala: 'Se você ainda faz geladinho gourmet do jeito tradicional, ou está pensando em começar agora, presta atenção, porque isso pode estar te fazendo perder dinheiro sem perceber.' },
      { tempo: '0:09', etapa: 'Problema', fala: 'A maioria das receitas da internet usa muito leite condensado e creme de leite. Parece uma boa ideia no começo, mas existe um problema. Essa base é cara, rende pouco, cria muita espuma durante a produção e ainda forma aqueles cristais de gelo que deixam o geladinho com aparência feia. No final das contas, você gasta mais dinheiro, trabalha mais horas e vê menos lucro entrando no seu bolso.' },
      { tempo: '0:29', etapa: 'Virada', fala: 'Mas algumas pessoas descobriram uma técnica inspirada nas sorveterias italianas que está mudando completamente o jogo.' },
      { tempo: '0:37', etapa: 'Demonstração', fala: 'Essa base italiana é muito mais econômica, extremamente cremosa e praticamente elimina a formação de cristais de gelo. Além disso, aumenta o rendimento da produção e entrega um resultado muito mais profissional. Isso significa mais qualidade, mais produtividade e mais lucro, sem precisar aumentar o preço do seu geladinho.' },
      { tempo: '0:55', etapa: 'Prova', fala: 'É exatamente por isso que muitas pessoas que começaram do absoluto zero estão conseguindo transformar uma simples produção de geladinhos em uma renda de 5, 7 e até 10 mil reais por mês. Enquanto muita gente continua gastando cada vez mais com receitas tradicionais, outras já estão produzindo de forma mais inteligente, com custos menores e resultados muito melhores.' },
      { tempo: '1:15', etapa: 'CTA', fala: 'Se você quer aprender exatamente como funciona essa base italiana e receber o passo a passo completo para começar da forma certa, clique no botão abaixo e me chama no WhatsApp agora. Eu vou te mostrar todos os detalhes.' },
    ],
  },
  {
    videoId: '1253742010', titulo: 'Kit de alfabetização com grafismo fonético', tipo: 'UGC',
    descricao: 'Mãe contando a história da filha, mostrando a atividade funcionando na prática.',
    baixar: '/biblioteca-criativos/alfabetizacao.mp4',
    cenas: [
      { tempo: '0:00', etapa: 'Gancho', fala: 'A menina nada no lago. A menina nada no lago.', visual: 'A criança lendo a frase em voz alta.' },
      { tempo: '0:08', etapa: 'Prova', fala: 'Foi assim, brincando de som, que minha filha leu a primeira palavra dela.' },
      { tempo: '0:13', etapa: 'Demonstração', fala: 'Olha só como funciona. Nessa atividade aqui, cada sílaba tem uma imagem, uma cor e um gestinho. Ela olha a figura, fala "ma" fazendo o gesto, depois "la", e quando junta, o cérebro fecha a palavra sozinho.' },
      { tempo: '0:28', etapa: 'Virada', fala: 'Isso se chama grafismo fonético, uma técnica americana que ativa o visual, o auditivo e o motor da criança ao mesmo tempo. E é por isso que ela aprende tão rápido, sem decoreba e sem choro.' },
      { tempo: '0:40', etapa: 'Oferta', fala: 'São mais de 130 atividades assim, separadas em quatro níveis, dos primeiros sons até palavras de duas, três e quatro sílabas. Imprime em casa, dez minutinhos por dia. Parece brincadeira, mas é neurociência.' },
      { tempo: '0:53', etapa: 'CTA', fala: 'Toque em Saiba mais que eu te mostro o kit por dentro.' },
    ],
  },
  {
    videoId: '1253742012', titulo: 'Fichas de emoções para crianças', tipo: 'Mostrando o produto',
    descricao: 'Bem curto: uma dor de quem atende crianças, o produto resolvendo e o chamado.',
    baixar: '/biblioteca-criativos/fichas-emocoes.mp4',
    cenas: [
      { tempo: '0:00', etapa: 'Gancho', fala: 'Tem criança que chega na sessão e não fala nada.' },
      { tempo: '0:03', etapa: 'Virada', fala: 'Com essas fichas, ela aponta no termômetro das emoções e começa a contar o que sente.' },
      { tempo: '0:08', etapa: 'Demonstração', fala: 'Tem vulcão da raiva, caixa dos medos, autoestima, família e habilidades sociais, de 5 a 11 anos.' },
      { tempo: '0:16', etapa: 'CTA', fala: 'Me chama no WhatsApp que eu te envio o PDF.' },
    ],
  },
  {
    videoId: '1253742011', titulo: 'Mapa da Aprovação (concurso)', tipo: 'Narrando o produto',
    descricao: 'Fala direto com o concurseiro cansado e mostra, página por página, o que tem no material.',
    baixar: '/biblioteca-criativos/mapa-aprovacao.mp4',
    cenas: [
      { tempo: '0:00', etapa: 'Gancho', fala: 'Esse aqui é o Mapa da Aprovação TCE Goiás 2026, o material de revisão ilustrado com os 486 temas do edital de técnico de controle externo do Tribunal de Contas do Estado de Goiás.' },
      { tempo: '0:11', etapa: 'Problema', fala: 'Ele foi feito para você que trabalha o dia todo e estuda no cansaço da noite, ou que lê a apostila e no dia seguinte não lembra de nada.' },
      { tempo: '0:19', etapa: 'Demonstração', fala: 'Cada um dos 486 mapas segue este padrão: o conceito-chave numa caixa, a ideia central num post-it, o tema aberto em três blocos ilustrados, um fluxo de quatro passos com a ordem do raciocínio, o campo "como cai", o exemplo resolvido e o cuidado, com triângulo vermelho de atenção. Fecha com um passo mental de quatro perguntas, o "lembre rápido" e um "para fixar" de marcar caixinha.' },
      { tempo: '0:44', etapa: 'Oferta', fala: 'E o material cobre o edital inteiro, nas duas especialidades: os três volumes de conhecimentos gerais, os doze do bloco administrativo, de direito administrativo e licitações a orçamento e contabilidade pública, mais oito mapas só de redação. E os doze do bloco de tecnologia da informação, de engenharia de software a segurança em nuvem. Mais sete mapas de apoio ao estudo de caso.' },
      { tempo: '1:08', etapa: 'Prova', fala: 'É direto ao ponto, para abrir no celular, no computador ou imprimir em A4. Tudo produzido em cima do edital oficial de 2026.' },
      { tempo: '1:17', etapa: 'CTA', fala: 'Você pode começar hoje mesmo, é só tocar no link aqui embaixo.' },
    ],
  },
]
