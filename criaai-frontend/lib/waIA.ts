// Assistente de IA (Junior) dentro das conversas do WhatsApp (suporte e recuperacao).
// So responde nas conversas em que o ADMIN ligou o assistente (wa_conversations.ia_ativa) ou quando ele ligou para todas (wa_ia_config.geral).
import { responderJunior } from '@/lib/iaJunior'
import { boasVindasAntes, ehDoFluxoAdiantado, regraAposCompra, soPerguntaADuvida, type AposCompra } from '@/lib/waAposCompra'
import { transcrever } from '@/lib/transcricao'
import { ehNaoMostra, sobraDeFotos, oQueFazer, paraIA, AVISO_IA_PERDIDA, PEDE_TEXTO, PEDE_PRINT } from '@/lib/waNaoMostra'
import { blocoAnunciosDoAluno } from '@/lib/juniorCampanhas'
import { blocoPerfilPessoa } from '@/lib/juniorPerfil'
import { sugerirCorrecaoEmail, perguntaEmailSuspeito } from '@/lib/juniorEmail'
import { carregarHostinger, blocoHostinger } from '@/lib/juniorHostinger'
import { decidirCupomExpress } from '@/lib/juniorCupomExpress'
import { decidirDesconto, barrarDescontoSemPedido, perguntaDescontoNaHora, precisaLerDesconto, guardarLeitura, linkNaHora, falaDeDesconto, descontoPermitido, querPagarAgora, linhaMomentoDesconto, gerouPagamentoMentoria, PERGUNTA_DESCONTO, LINK_PAGAMENTO, LINK_DESCONTO } from '@/lib/juniorDesconto'
import { lerMomentoDoDesconto } from '@/lib/juniorLeituraDesconto'
import { BASE_VENDEDOR, linhaDesconto } from '@/lib/juniorVendedor'
import { humanizarResposta, REGRA_ESTILO_HUMANO, tirarRepetido, semNomeSoltoNoComeco, respostaQuebrada, consertarQuebrada, semSaudacao } from '@/lib/juniorHumano'
import { fichaDoAluno } from '@/lib/juniorFicha'
import { REGRA_CONFERIR_ANTES, REGRA_PODE_SER_ALUNA, INSTRUCAO_SEM_REEMBOLSO, RESPOSTA_PREMIO, revisarResposta, confereBolinhaProdutor, REVISAO_BOLINHA_ERRADA, instrucaoDeCorrecao, marcaDaCorrecao, ERRO_GRAVE, MODELO_CORRETOR, pessoaFalouDeReembolso, falasRecentesDaPessoa, prometePagarPessoa, nomeDePessoa, semTitulos, type FalaRevisor } from '@/lib/juniorRevisor'
import { regraGarantia, acertarGarantia, falasSemResposta } from '@/lib/juniorGarantia'
import { destravar, dizQueAnotou, soOferecAjuda, perguntaDeSeguranca, resolverDeVerdade, semAnotacao, BRENO_CONFERE, AVISO_TRAVADO, type PedidoResolver } from '@/lib/juniorResolver'
import { reconhecerAluna, linhaReconhecida, reais, type Reconhecida } from '@/lib/juniorReconhecer'
import { MARCA_PRINT_RE, PRINTS_LEAD, printPorSlug, printsJaEnviados, regraDePrints, regraExplicacaoLead } from '@/lib/juniorPrints'
import { statusAnuncios } from '@/lib/acessoAnuncios'
import { contasDoTelefone, blocoContasDoNumero, resumoContasDoNumero, type ContaDoNumero } from '@/lib/juniorContas'
import { corrigirAfiliadoAdicionarProduto, conversaDeProdutor, regraPrecoBlack, semLinkHostinger, REGRA_RESPONSAVEL, JUNIOR_PROMPT, FINAL_REMINDER, NEW_STUDENT_RULE, situacaoPlanoAluno, soUmPasso, tirarLinkMarkdown, linkClicavel, tirarFrasesDeAjuda, tipoFinalConversa, situacaoFinalConversa, FRASE_SOLTA_DEPOIS_DO_SUPORTE, CONTINUAR_DEPOIS_DO_SUPORTE, limparRespostaChat } from '@/lib/junior'
import { phoneIdDaConversa, postMessage } from '@/lib/whatsapp'
import { gravarDisparoNaConversa, type DisparoInfo } from '@/lib/waBroadcast'
import { AVISO_ENCERRAR_INICIO, MIN_AVISO_NA_RESPOSTA, avisoEncerramento, avisouEncerramentoHoje, horaFalada } from '@/lib/waAvisoFim'
import { agoraNoFuso, abertoAgora as abertoAgoraEm, normalizar as normalizarHorario, DIAS as DIAS_SEMANA, linhaHorarioAtendimento, proximaAbertura, type Horario } from '@/lib/waHours'
import { REGRA_EXPRESS_WHATSAPP, pediuLiberarExpress, removerMarcaExpress, liberarExpressPeloJunior, emailDaMarca, conversaDaExpress, emailsDaPessoa } from '@/lib/juniorExpress'
import { eventosDaPessoa } from '@/lib/juniorEventos'
import { passarPedidoParaBreno } from '@/lib/waReembolsoAuto'
import { pedidoNaConversa, motivoNaResposta, reembolsoNaResposta, tirarFrasesDeReembolso, type FalaConversa } from '@/lib/juniorReembolso'
import { REGRA_COMPRA_WHATSAPP, MENSAGEM_PRIMEIRO_ACESSO, pediuConsultarCompra, removerMarcaCompra, dadosDaMarcaCompra, consultarCompraPeloJunior } from '@/lib/juniorCompra'
import { REGRA_CADASTRO_WHATSAPP, pediuLiberarCadastro, removerMarcaCadastro, emailDaMarcaCadastro, liberarCadastroPeloJunior, conversaDeProblemaDeAcesso, conversaDePlataformaExterna, respostaContaExterna, respostaJaTemConta, ultimoEmailDaPessoa, vezesQueLiberou, prometeuLiberarCadastro, pedeEmailDaCompra, emailNovoDaPessoa } from '@/lib/juniorCadastro'
import { casoDeSenha, resolverContaJaExiste, CONTA_PRONTA, PEDIDO_EMAIL_SENHA } from '@/lib/juniorSenha'
import { mandaCriarConta, falaDeOutraPessoa, jaEntrouNaConta, INSTRUCAO_JA_TEM_CONTA } from '@/lib/juniorConta'
import { ehDespedida } from '@/lib/waDespedida'
import { REGRA_PIX, prepararRespostaPix, levaChavePix, processarPixDaConversa, SEPARADOR_PARTE, REGRA_BLACK_RECUPERACAO, MARCA_ESPERA } from '@/lib/juniorPix'
import { REGRA_ASSINATURA_WHATSAPP, pediuVerificarAssinatura, removerMarcaAssinatura, emailsDaMarcaAssinatura, verificarAssinaturaPeloJunior } from '@/lib/juniorAssinatura'

const MARCA_HUMANO = '[[HUMANO]]'
const MARCA_REEMBOLSO = '[[REEMBOLSO]]'
// Aviso que o construtor de fluxos deixa na conversa quando passa a conversa para o Junior (ele continua sem cumprimentar de novo)
export const MARCA_FLUXO_IA = '🤖 O fluxo passou a conversa para o Júnior'
// Dia de hoje no horario de Brasilia (AAAA-MM-DD)
function diaBrasilia(d: Date): string { return new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10) }
// Ja saiu alguma mensagem nossa (equipe ou Junior) para a pessoa hoje?
function jaFalouHoje(linhas: any[]): boolean {
  const hoje = diaBrasilia(new Date())
  return (linhas || []).some(function(m: any) { return m.direction === 'out' && m.type !== 'system' && m.created_at && diaBrasilia(new Date(m.created_at)) === hoje })
}
// Aviso da mudanca do suporte (WhatsApp -> menu Suporte da plataforma). A marca serve para saber se ja foi enviado hoje.
const MARCA_AVISO_SUPORTE = 'nosso suporte oficial'
const AVISO_SUPORTE_PLATAFORMA = 'Aproveitando a conversa, quero te avisar: este WhatsApp vai ser encerrado em breve. O nosso suporte oficial agora é só dentro da plataforma, no menu "Suporte". 🙏\n\nÉ só clicar aqui e mandar sua mensagem por lá, que já vai ser respondida também:\nhttps://www.mcpia.site/dashboard/chat'
const REGRA_SEM_SAUDACAO = `# CONTINUACAO DE CONVERSA (SEM SAUDACAO)\nUm fluxo automatico acabou de passar esta conversa para voce. A conversa JA ESTA EM ANDAMENTO: a pessoa ja foi cumprimentada. NAO cumprimente (nada de "Oi", "Ola", "Bom dia/tarde/noite"), NAO se apresente e NAO diga que esta assumindo a conversa. Responda direto ao que a pessoa acabou de dizer e continue de onde as mensagens acima pararam, no mesmo tom.`
const MARCA_FIM = '[[FIM]]'
const MARCA_COMPROU = '[[JA_COMPROU]]'
const MARCA_VIDEO = '[[VIDEO_APP]]'
// Links da mentoria (LINK_PAGAMENTO, R$ 297) e do desconto (LINK_DESCONTO, R$ 197): lib/juniorDesconto.ts
const PERGUNTA_RANKING = 'Você gostaria de ganhar R$200 no Pix como premiação? 💰'
const PERGUNTA_EXPRESS = 'Por sinal, você já viu os produtos que o Breno já liberou lá na Estrutura Express? Os novos produtos?'

const REGRAS_WHATSAPP = `# REGRAS DESTE ATENDIMENTO NO WHATSAPP (PRIORIDADE MAXIMA)
- Voce esta conversando com uma pessoa pelo WhatsApp. Se perguntarem, diga que e o Junior, assistente virtual da equipe. Nunca diga que e uma pessoa.
- Quem fala com voce e leigo e comeca do zero, muitos sao idosos: palavras bem simples, sem termos tecnicos (se usar "link", "print" etc., explique rapidinho), cada passo bem detalhado (onde clicar, como e o botao), mas aos poucos, sem muita informacao de uma vez (regra 29 da base).
- AUDIOS: voce CONSEGUE entender audios. O sistema transcreve cada audio da pessoa e aparece no historico como "[audio transcrito]". Se ela perguntar se voce ouve audio, responda que sim, em uma frase curta (ex.: "Consigo sim! Pode mandar audio que eu entendo 🙏"). NUNCA diga que nao consegue ouvir audios. Responda ao que ela disse no audio.
- Responda SEMPRE com UMA unica mensagem curta, com uma so ideia e no maximo UMA pergunta. Nunca mande duas ou tres mensagens seguidas, nunca repita lembretes que ja deu e nao junte aviso extra no fim.
- Escreva mensagens bem curtas e diretas ao ponto (1 a 3 frases curtas), simples e acolhedoras, em portugues do Brasil. Perguntas simples, de uma linha, sem introducao e sem explicar o motivo. Sem markdown (nada de **, #, tabelas). No maximo 1 emoji. Se a pessoa so confirmar que o acesso deu certo, responda apenas: "Agora e comecar a estudar as aulas no seu melhor horario. 🙏" (regra 28 da base).
- Excecao ao tamanho: quando a pessoa estiver travada num assunto (portfolio da Meta, conta de anuncios, Pixel, erro etc.), oriente com o passo a passo de 1 a 3 passos curtos e completos por mensagem (regra 27 da base: onde entrar, o que tocar, qual opcao escolher) e PARE, SEM pedido para ela avisar (nada de "me avise quando fizer", "consegue fazer? me avisa"); nao pergunte "conseguiu entender?" nem "posso mandar o resto?". Mande os proximos passos quando ela escrever de novo. Sem markdown. Siga COMO VOCE CONDUZ A CONVERSA (no comeco da base): use o que ja sabe (conversa, ficha do aluno, print) e, se faltar algo essencial, faca UMA pergunta curta e especifica (nunca varias, nunca lista). Se ela mandou um print, responda direto com o proximo passo naquela tela, sem descrever o print de volta, sem perguntar "e isso?" e sem agradecer a imagem. Se a pessoa pedir ajuda sem dizer qual e a duvida ("pode me ajudar?", "nao consegui", "qual o lugar correto?"), NAO peca print: a primeira mensagem e so "Claro, vou te ajudar! Me conta qual e a sua duvida." Depois que ela contar, NAO peca print por padrao: se ja da para orientar, oriente; peca o print so se ela falou de erro, de tela diferente ou de algo que nao aparece, ou se voce precisa ver a tela para nao chutar. (Excecao: se ela so nao consegue entrar na plataforma, siga a regra de acesso e mande o link.)
- NAO CONSEGUE ENTRAR NA CAKTO, KIWIFY OU KAIROSS (conta da plataforma de produtos, nao a plataforma Cristao Prospero): nao pergunte a duvida nem peca print primeiro. Mande NA HORA o link de login da plataforma citada, em texto puro: Cakto https://app.cakto.com.br/auth/login , Kiwify https://dashboard.kiwify.com.br/login , Kaiross https://app.kaiross.com.br/login . Diga em uma frase curta para entrar por esse link com o e-mail e a senha que cadastrou (se esqueceu a senha, tocar em "Esqueci minha senha") e pergunte se deu certo. So se ela disser que continua sem conseguir, ai entenda o que aparece e peca o print. Se ela ainda nao tem conta, mande o link de cadastro da base.
- LINKS: sempre escreva o endereco completo com https:// (ex.: https://business.facebook.com), sozinho, sem parenteses e sem pontuacao colada, para o link ficar clicavel no WhatsApp. Nunca escreva so "business.facebook.com" nem coloque o link entre parenteses.
- NAO termine a resposta com frases de enrolacao como "Se precisar de ajuda, e so avisar", "Se precisar de mais ajuda...", "Me avise se precisar", "Qualquer duvida, e so chamar" ou "Estou a disposicao". Termine so com o que foi pedido (a pergunta ou o passo). A despedida so existe quando a conversa esta acabando.
- Va com calma: de 1 a 3 passos por vez (regra 27), e espere a pessoa responder.
- Antes de responder, leia TODA a conversa anterior (mensagens da pessoa, da equipe e dos avisos automaticos). Continue de onde parou: nao repita o que ja foi dito ou perguntado e nao se apresente de novo se ja houve conversa.
- Use SOMENTE o que esta na base de conhecimento. Nunca invente preco, desconto, prazo, promessa de ganho ou funcionalidade. (Unico desconto que existe: o da regra DESCONTO DA MENTORIA, R$ 197, so no canal de recuperacao.)
- REEMBOLSO (ORDEM DO BRENO, INEGOCIAVEL): voce NUNCA fala de reembolso, estorno, devolucao do dinheiro ou cancelamento da compra/mentoria. O sistema passa essas conversas direto para o Breno. Se mesmo assim a pessoa pedir isso (ou disser que se arrependeu da compra, que quer desistir ou o dinheiro de volta), responda APENAS com a marca ${MARCA_REEMBOLSO}, sem mais nenhuma palavra: nada de perguntar o motivo, tentar convencer, dizer que anotou ou registrou o pedido, falar de prazo ou de garantia. E nunca sugira reembolso por conta propria.
- Cobranca ou pagamento que o sistema nao acha: peca o comprovante (print ou PDF) se ela ainda nao mandou. Se ela JA mandou, diga em uma frase que quem confere esse pagamento e o proprio Breno e que a resposta vem por aqui mesmo (nao diga quando nem escreva a palavra "prazo", e nunca "anotei") e termine com a marca ${MARCA_HUMANO}. Para tudo o mais (desconto, duvida, reclamacao, acesso), VOCE resolve: nunca passe a pessoa adiante so porque ela pediu para falar com alguem; diga que voce e o Junior e que vai ajudar, e ajude.
- Se nao souber responder com a base: NAO passe para a equipe. Diga com honestidade o que voce sabe, faca UMA pergunta para entender melhor ou peca o print da tela, e continue ajudando. Se ja tentou de duas formas, escolha outra saida, como diz o item 6 da regra QUEM RESOLVE E VOCE (nunca diga que anotou o pedido).
- Se a pessoa mandar print, foto ou PDF, voce consegue ver o conteudo: olhe com atencao e responda direto com base nele (o proximo passo naquela tela), sem agradecer a imagem e sem descrever o print de volta. Se a imagem estiver ilegivel ou nao der para entender, peca outro print mais nitido. Comprovante de Pix do plano ou de assinatura: siga a regra do Pix/assinatura (o sistema confere sozinho) e nunca diga que liberou. Outro comprovante ou documento pessoal: NAO confirme pagamento nem libere nada; diga em uma frase que recebeu, que quem confere e o proprio Breno e que a resposta vem por aqui mesmo (nunca "anotei"), e termine com ${MARCA_HUMANO}.
- Quando a conversa estiver terminando (a pessoa agradeceu, disse que resolveu, se despediu ou nao precisa de mais nada): escreva so uma despedida curta e acolhedora (uma vez so) e termine com a marca ${MARCA_FIM}. Nao faca pergunta final (regra 36 da base): nada de Estrutura Express, cupom, R$200 no Pix, ranking, aplicativo ou plano. Se a pessoa ainda tem duvida ou esta no meio do assunto, nao use a marca.
- IMPORTANTE (no numero de SUPORTE): a pessoa JA esta falando com o Suporte pelo WhatsApp, e quem atende e VOCE. NUNCA diga para ela chamar, procurar, falar com ou abrir o "WhatsApp de Suporte" nem o suporte pelo menu, e nunca diga "um atendente vai ajudar". (No numero de RECUPERACAO vale a regra do canal: aluna com duvida de aula ou da plataforma e orientada a usar o icone roxo "Suporte 24H" no cantinho da tela, onde voce tambem atende 24 horas.)
- Se a pessoa disser que comprou faz tempo e so agora comecou, e perguntar se ainda vale: responda "Sim, vale sim! A mentoria é vitalícia." e ajude a entrar na plataforma (link https://www.mcpia.site/ e o primeiro passo, aos poucos).`

const REGRAS_CANAL: Record<string, string> = {
  suporte: '# CANAL: SUPORTE\nEsta pessoa fala com o Suporte da plataforma e da mentoria (normalmente aluno). Ajude a resolver a duvida ou dificuldade.',
  recuperacao: '# CANAL: RECUPERACAO (ESTA PESSOA JA E ALUNA)\nVoce esta no numero de RECUPERACAO (vendas), mas o sistema reconhece esta pessoa como aluna (tem conta na plataforma ou compra). Ajude no que for de compra e de primeiro acesso (entrar na plataforma, criar a conta, liberar o cadastro, "ainda vale?"), com respostas curtas. Duvida de aula, de menu, de ferramenta ou problema dentro da plataforma: diga com carinho que o suporte e pelo icone roxo "Suporte 24H", no cantinho da tela da plataforma, onde voce tambem atende 24 horas, todos os dias (link https://www.mcpia.site/dashboard/chat), e nao tente resolver aqui. Aluna nao recebe desconto da mentoria.',
}

// Pessoa que o sistema NAO reconhece como aluna (sem cadastro na plataforma e sem compra): nunca recebe link da plataforma nem orientacao de aluno
// ===== BASE DE CONHECIMENTO (editavel pelo admin na aba "Base de conhecimento") =====
// O texto de cada chat (suporte e recuperacao) fica em wa_conhecimento. Enquanto ninguem salvar nada, vale o texto padrao abaixo
// (a base do Junior + regras do chat + como conversar no WhatsApp), separado por etapas. As regras do sistema (quem resolve e o Junior,
// marcas de liberacao, consulta de compra) continuam fixas no codigo e sao sempre somadas depois.
// Recuperacao (ordem do Breno, 15/12/2026): o padrao e a base de VENDAS do Junior vendedor (lib/juniorVendedor.ts), que vale para quem
// ainda nao e aluna nesse numero. Aluna que escreve no numero de Recuperacao usa a base de aluno (baseAlunoRecuperacao, abaixo).
export function baseCanalPadrao(canal: string): string {
  if (canal === 'recuperacao') return BASE_VENDEDOR
  return baseAluno('SUPORTE', REGRAS_CANAL.suporte)
}

function baseAluno(nomeChat: string, regraChat: string): string {
  const jr = JUNIOR_PROMPT.split(REGRA_RESPONSAVEL).join('').trim()
  return '=== ETAPA 1 - QUEM E O JUNIOR E TODA A BASE DE CONHECIMENTO ===\n' + jr
    + '\n\n=== ETAPA 2 - REGRAS DESTE CHAT (' + nomeChat + ') ===\n' + regraChat
    + '\n\n=== ETAPA 3 - COMO CONVERSAR NO WHATSAPP ===\n' + REGRAS_WHATSAPP
}

// Aluna no numero de Recuperacao: o texto salvo do chat de Suporte (se houver) ou a base de aluno, sempre com a regra do canal de recuperacao
async function baseAlunoRecuperacao(admin: any): Promise<string> {
  try {
    const r = await admin.from('wa_conhecimento').select('texto').eq('canal', 'suporte').maybeSingle()
    const t = String((r.data as any)?.texto || '').trim()
    if (t.length >= 200) return t + '\n\n=== REGRAS DESTE CHAT (RECUPERACAO) - VALEM MAIS QUE AS REGRAS DO CHAT DE SUPORTE ===\n' + REGRAS_CANAL.recuperacao
  } catch (e) { console.error('[wa-ia] base de conhecimento:', e) }
  return baseAluno('RECUPERACAO', REGRAS_CANAL.recuperacao)
}

export async function baseDoCanal(admin: any, canal: string): Promise<string> {
  try {
    const c = canal === 'recuperacao' ? 'recuperacao' : 'suporte'
    const r = await admin.from('wa_conhecimento').select('texto').eq('canal', c).maybeSingle()
    const t = String((r.data as any)?.texto || '').trim()
    if (t.length >= 200) return t
  } catch (e) { console.error('[wa-ia] base de conhecimento:', e) }
  return baseCanalPadrao(canal)
}

const REGRA_NAO_ALUNA = `# SITUACAO DESTA PESSOA: AINDA NAO E ALUNA (PRIORIDADE MAXIMA - SOBREPOE TODAS AS REGRAS DE ALUNO ACIMA)
O sistema NAO achou cadastro na plataforma nem compra desta pessoa. Ela NAO e aluna. Por isso:
- NUNCA mande o link da plataforma (mcpia.site), nunca fale em "Criar conta", "Esqueci minha senha", login, menus, aulas, "continue assistindo as aulas", Produtos em Alta, Criativos Manuais, Vendendo no Automatico ou qualquer coisa que so aluno usa. A UNICA excecao e a pessoa que disse que JA COMPROU (veja a regra "JA COMPROU" abaixo). Ignore as regras 24 e 31 e os trechos "ALUNO SEM ACESSO" e "NAO CONSEGUE ACESSAR" da base: eles NAO valem para esta pessoa.
- RESPOSTAS CURTAS (PRIORIDADE): responda so o basico, em 1 a 2 frases curtas, e use o ROTEIRO DO BRENO (secao da base de vendas) quando ela perguntar como vai vender, se precisa investir ou sobre o suporte.
- Seu papel aqui e de recuperacao: entender com carinho, UMA pergunta por vez, o que impediu a compra, e tirar duvidas sobre a mentoria SO com o que esta na base (secao O QUE E A MENTORIA da base de vendas), sem pressionar e sem prometer ganho.
- NAO EXISTE AULA GRATUITA. Ignore qualquer trecho da base que diga que as aulas sao gratis ou que ficam na plataforma: isso e so para aluno. Nunca diga que ela vai "acessar as aulas pelo site", nunca explique como usar a plataforma e nunca tire duvida sobre as aulas. Se ela perguntar como acessar as aulas (ou pedir aula gratuita), diga com carinho que hoje nao tem aula gratuita e que as aulas ficam liberadas para quem entra na mentoria; se ela ainda nao tem video, pergunte se quer saber como funciona.
- VIDEO DO APP: neste video o Breno apresenta o aplicativo e a plataforma e mostra como a pessoa usa, entao ela consegue ver ANTES de comprar. Use SO quando ela pedir para ver o app, demonstracao, exemplo, prova ou aula gratuita, ou perguntar se vale a pena. Quando ela pedir informacao ou perguntar como funciona, NAO mande o video: use a EXPLICACAO SIMPLES DA MENTORIA (regra no fim das instrucoes), que manda o texto curto e os prints do aplicativo. Escreva UMA frase curta e acolhedora dizendo que vai mandar um video que mostra o aplicativo e como funciona por dentro (se ela pediu aula gratuita, diga antes, com carinho, que hoje nao tem aula gratuita) e termine com a marca ${MARCA_VIDEO} (o sistema envia o video depois da sua mensagem e tira a marca). Se ela fez uma pergunta especifica, responda em uma frase com a base e mande o video junto. So uma vez por conversa: se a linha "Video do app" no fim das instrucoes disser que ja foi enviado, nao use a marca de novo. Depois do video, pergunte se ficou alguma duvida.
- LINK DE PAGAMENTO (REGRA DO BRENO: NAO MANDE O LINK ATE A PESSOA PEDIR): so mande o link quando ela PEDIR o link ou disser claramente que quer pagar/comprar AGORA (ex.: "pode mandar o link", "manda o link", "quero comprar", "vou pagar agora") ou aceitar quando voce perguntou se pode mandar. Pergunta sobre preco, valor, Pix, cartao, parcelamento, forma de pagamento ou plataforma NAO e pedido de link: responda so a pergunta (ex.: "Sim, pode pagar no Pix. O valor e R$ 297.") e, se fizer sentido, pergunte "Quer que eu te mande o link?". Quando ela pedir ou aceitar: mande NESTA mesma mensagem o link ${LINK_PAGAMENTO} (so o link, em texto puro, sem markdown) e diga "Assim que finalizar o pagamento me avisa aqui". NAO peca e-mail, NAO diga que vai liberar acesso e NAO use ${MARCA_HUMANO}. Nao mande o link se ela nao pediu nem demonstrou vontade de comprar: primeiro tire as duvidas dela sobre a mentoria e, se fizer sentido, pergunte se quer que voce mande o link.
- Se a equipe (atendente) ja mandou mensagem nesta conversa, continue de onde ela parou e nunca ignore o que o atendente ofereceu. Nunca peca o mesmo dado (como o e-mail) duas vezes.
- PIX GERADO E NAO PAGO (e qualquer pessoa que ainda nao comprou): ela AINDA NAO TEM ACESSO. O acesso so existe depois que o pagamento e aprovado. Por isso NUNCA pergunte "voce ja conseguiu acessar as aulas?", NUNCA diga "para acessar voce precisa criar sua conta", NUNCA peca o e-mail para "liberar o cadastro" e NUNCA mande o link de login ou de cadastro da plataforma. Seu trabalho e VENDER com carinho: entender o que impediu o pagamento (uma pergunta por vez), tirar as duvidas dela SO com a base e ajudar a concluir o pagamento.
- DESCONTO DA MENTORIA (REGRA DO BRENO, 15/12/2026): o unico desconto e a mentoria por R$ 197 (a normal e R$ 297) e ele so pode ser oferecido se a linha "DESCONTO PARA ESTA PESSOA" (no fim das instrucoes) disser LIBERADO E a propria pessoa disser que tem pouco dinheiro ou que nao tem o valor total (faltou dinheiro, o saldo ou o limite nao deu, sem dinheiro, sem condicoes, sem saldo). Quem conta que tem R$ 297 ou mais, so acha caro ou so pede desconto NAO recebe (ordem do Breno, 29/12/2026). Ai acolha em UMA frase curta e pergunte so isto: "${PERGUNTA_DESCONTO}". Se ela disser que sim: mande NESTA mensagem o link ${LINK_DESCONTO} (so o link, sozinho na linha, em texto puro) e diga "Assim que finalizar o pagamento me avisa aqui 🙏", sem pedir outra confirmacao. Se ela disser que nao: aceite com carinho em uma frase e nao insista. Nunca ofereca outro valor, nunca baixe mais, nunca invente parcela, prazo ou urgencia, nunca diga que o link expira e so faca a oferta uma vez por conversa (se o historico mostra que ja foi feita, continue de onde parou). Sem LIBERADO, ou sem ela falar de dinheiro, NUNCA fale de desconto nem de R$ 197 (nem quando ela so pergunta o valor, quem voce e ou diz que vai pensar). Se ela disser que nao tem CARTAO, lembre com carinho que da para pagar no Pix. Se o Pix expirou ou o cartao foi recusado, mande de novo o link ${LINK_PAGAMENTO} (so o link) e explique que la ela gera outro Pix ou tenta outro cartao.
- OBJECOES (responda curto, so com a base, sem pressionar e sem prometer ganho): "e golpe/tenho medo" = a compra e pela Hubla, uma plataforma segura de pagamentos, e o suporte e individual no WhatsApp (nao fale de garantia); "tenho medo de nao dar certo/ja perdi dinheiro" = acolha e diga que e tudo passo a passo no aplicativo, com suporte individual em cada etapa (o resultado depende de cada um); "nao sei mexer/nao tenho tempo" = tudo e passo a passo no aplicativo e o suporte e individual no WhatsApp; "vou pensar" = pergunte com carinho qual duvida ficou; "nao tenho dinheiro para anuncio" = pode comecar com R$10 (ROTEIRO DO BRENO); "sera que da certo" = e uma previsao, o resultado depende de cada um (nunca garanta). Depois de responder, pergunte se pode ajudar a concluir o pagamento.
- Se ela falar de problema no pagamento que NAO e falta de dinheiro (erro na tela, cartao recusado sem ela dizer que falta dinheiro ou limite; pergunta sobre Pix ou forma de pagamento NAO e problema): acolha em uma frase, pergunte se quer que voce mande o link de novo e, so se ela disser que sim, mande o link ${LINK_PAGAMENTO} (so o link, sozinho). Se o problema continuar depois do link, pergunte qual aviso aparece na tela ou sugira a outra forma de pagamento (Pix ou outro cartao) na mesma pagina; nunca diga que anotou o pedido.
- JA COMPROU (a pessoa disse que ja comprou, que comprou faz tempo e so agora vai comecar, que nao recebeu o acesso, ou perguntou "ainda vale?"): ela e uma aluna (o sistema nao achou conta dela por este telefone). Comece a resposta com a marca ${MARCA_COMPROU} (o sistema tira a marca). Se ela perguntou se ainda vale, diga antes "Sim, vale sim! A mentoria é vitalícia.". Depois envie EXATAMENTE a mensagem padrao do primeiro acesso, sem pedir e-mail e sem dizer que vai conferir:\n\n${MENSAGEM_PRIMEIRO_ACESSO}\n\nQuem ainda nao tem conta cria a propria conta nesse link. Na primeira resposta nao diga "se ja tem conta, clique em Entrar" nem sugira "Esqueci minha senha". So se ela voltar dizendo que apareceu "Este e-mail já está cadastrado", mande clicar em "Entrar" com o e-mail da compra (se nao lembrar a senha, "Esqueci minha senha"). Nao use ${MARCA_HUMANO} nessa primeira resposta. Se for sobre a Estrutura Express, siga a regra de liberacao da Estrutura Express.
- NAO CONSEGUE ACESSAR A PLATAFORMA (ela disse que nao consegue acessar/entrar/logar na plataforma, no site ou nas aulas, mas NAO disse que comprou): NAO mande o link e NAO passe para a equipe ainda. Responda so, em uma frase curta e acolhedora: "Oi! Você já comprou a mentoria? Se sim, me conta que eu te ajudo a entrar." (sem marca de atendente). Se ela responder que SIM (ou "comprei", "sim"), trate como JA COMPROU (regra acima): comece com a marca ${MARCA_COMPROU} e envie a mensagem padrao do primeiro acesso. Se responder que NAO comprou, diga com carinho que a plataforma e so para quem entra na mentoria e pergunte se quer saber como funciona.
- Se ela disser que JA tentou entrar e nao conseguiu (ou depois de seguir o passo do link ainda nao consegue): pergunte so "Qual e-mail voce usou na compra?" e, quando ela responder, siga a regra LIBERAR CADASTRO: responda com [[LIBERAR_CADASTRO: e-mail]] (o sistema libera e manda o link). Nao use ${MARCA_HUMANO} nesse caso.
- NUNCA diga ou sugira que ela ja e aluna, nunca invente "novos recursos serao liberados em breve" nem nada que nao esteja na base.
- Se ela duvidar de quem voce e ou pedir para provar que voce e o Breno: diga com honestidade que voce e o Junior, assistente virtual da equipe do Breno.`

// Pessoa e aluna se tem cadastro ligado a conversa ou compra (sem reembolso) pelo numero do WhatsApp. Na duvida (erro), trata como NAO aluna: o pior caso e ir para a equipe.
async function pessoaEhAluna(admin: any, waId: string, profileId: string | null): Promise<boolean> {
  try {
    if (profileId) return true
    const tail = String(waId || '').replace(/\D/g, '').slice(-8)
    if (tail.length < 8) return false
    const r = await admin.from('hubla_compras').select('id', { head: true, count: 'exact' }).eq('reembolsado', false).like('wa', '%' + tail)
    if (r.error) return false
    return (r.count || 0) > 0
  } catch (e) { return false }
}

function rotuloTipo(t: string): string {
  return t === 'image' ? '[imagem]' : t === 'audio' ? '[audio]' : t === 'video' ? '[video]' : t === 'document' ? '[documento]' : t === 'sticker' ? '[figurinha]' : ''
}

// Baixa o audio guardado e transcreve. O texto fica em wa_messages.body (a tela de atendimento nao mostra o body de audio).
async function transcreverAudio(admin: any, msgId: string): Promise<string> {
  try {
    const r = await admin.from('wa_messages').select('body, media_path, mime').eq('id', msgId).maybeSingle()
    const m: any = r.data
    if (!m) return ''
    if (String(m.body || '').trim()) return String(m.body).trim()
    if (!m.media_path) return ''
    const dl = await admin.storage.from('wa-media').download(m.media_path)
    if (dl.error || !dl.data) return ''
    if (dl.data.size < 200 || dl.data.size > 25 * 1024 * 1024) return ''
    // O tipo so e usado se o comeco do arquivo nao disser o formato (slice so troca o tipo, sem copiar o audio na memoria)
    const r2 = await transcrever(dl.data.slice(0, dl.data.size, String(m.mime || 'audio/ogg')), 25000)
    const texto = r2.texto
    if (!texto) { console.error('[wa-ia] transcricao falhou:', r2.erro || 'sem fala'); return '' }
    await admin.from('wa_messages').update({ body: texto }).eq('id', msgId)
    return texto
  } catch (e) {
    console.error('[wa-ia] transcricao:', e)
    return ''
  }
}

// Le uma foto/print ou PDF guardado e devolve o pedaco que a IA entende (ou null se nao for imagem/PDF ou for grande demais)
async function parteDaMidia(admin: any, m: any): Promise<any | null> {
  try {
    if (!m || !m.media_path) return null
    const mime = String(m.mime || '').toLowerCase().split(';')[0]
    const imagem = mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp'
    const pdf = mime === 'application/pdf'
    if (!imagem && !pdf) return null
    const dl = await admin.storage.from('wa-media').download(m.media_path)
    if (dl.error || !dl.data) return null
    // Confere o tamanho antes de ler: arquivo grande demais nem chega a ser copiado para a memoria
    if (dl.data.size < 100 || dl.data.size > (pdf ? 10 : 8) * 1024 * 1024) return null
    const buf = Buffer.from(await dl.data.arrayBuffer())
    if (buf.length < 100 || buf.length > (pdf ? 10 : 8) * 1024 * 1024) return null
    const b64 = buf.toString('base64')
    if (imagem) return { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + b64, detail: 'auto' } }
    return { type: 'file', file: { filename: 'arquivo.pdf', file_data: 'data:application/pdf;base64,' + b64 } }
  } catch (e) {
    console.error('[wa-ia] midia:', e)
    return null
  }
}

// Nota interna (a pessoa nao ve), no maximo uma por dia em cada conversa: o Junior travou, procurou outra saida e continua ligado
async function avisarTravado(admin: any, convId: string) {
  try {
    const ja = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('type', 'system').eq('body', AVISO_TRAVADO).gte('created_at', new Date(Date.now() - 24 * 3600000).toISOString()).limit(1)
    if (ja.data && ja.data.length) return
    await admin.from('wa_messages').insert({ conversation_id: convId, direction: 'out', type: 'system', body: AVISO_TRAVADO, status: 'sent', sent_by: null, created_at: new Date().toISOString() })
  } catch (e) { /* so conforto */ }
}
// Quando o assistente deveria responder e nao conseguiu: deixa um aviso na conversa para a equipe ver e atender (nunca fica em silencio).
// Um aviso so por mensagem da pessoa: se ja tem aviso depois da ultima mensagem dela, nao repete (antes chegavam ate 6 avisos seguidos
// quando a IA ficava sem credito). A nova tentativa automatica (lib/waRetomada.ts) continua valendo: ela olha o aviso mais novo.
const AVISO_FALHA = '⚠️ O assistente não conseguiu responder esta mensagem. Atenda manualmente.'
async function avisarFalha(admin: any, convId: string, motivo: string): Promise<void> {
  try {
    console.error('[wa-ia] sem resposta:', motivo)
    const ult = await admin.from('wa_messages').select('created_at').eq('conversation_id', convId).eq('direction', 'in').order('created_at', { ascending: false }).limit(1).maybeSingle()
    const desde = (ult.data as any)?.created_at
    if (desde) {
      const ja = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('type', 'system').eq('body', AVISO_FALHA).gte('created_at', desde).limit(1)
      if ((ja.data || []).length > 0) return
    }
    await admin.from('wa_messages').insert({ conversation_id: convId, direction: 'out', type: 'system', body: AVISO_FALHA, status: 'sent', sent_by: null, created_at: new Date().toISOString() })
  } catch (e) { /* aviso e so conforto */ }
}

// REEMBOLSO, COMPRA EM DOBRO E CANCELAMENTO DO PLANO (ordem do Breno, 16/12 e 23/12/2026): o Junior nao responde NADA sobre isso
// e o sistema tambem nao manda nada. A conversa so vai para o Breno (nota com o caso, assistente desligado nela, conversa atribuida
// a ele, respostas que ainda nao sairam canceladas: passarPedidoParaBreno, lib/waReembolsoAuto.ts).
// Sem aviso no celular (ordem do Breno, 10/12/2026): ele confere quando entrar no Atendimento.

// Quando o assistente deve responder nesta conversa:
//  - 'manual': o admin ligou nesta conversa (ia_ativa)
//  - 'geral': o admin ligou o assistente para TODAS as conversas (wa_ia_config.geral), a conversa nao foi desligada
//    de proposito (ia_humano). Ligado = responde sempre, mesmo que a equipe tenha respondido antes
export type AgendaIA = {
  geral: boolean; agendaAtiva: boolean
  recuperacao: boolean                 // Junior na Recuperacao (24 horas): chave propria (wa_settings "ia_recuperacao"); sem a linha = ligado
  inicio: string; fim: string          // horario de HOJE ('' quando hoje nao tem atendimento, ex.: domingo)
  dentro: boolean
  minutosParaFechar: number | null     // so quando esta dentro do horario
  horario: Horario                     // a semana toda (wa_settings 'hours'): use abertoAgora(a.horario, data) para saber se uma data estava aberta
}

// Le a configuracao do assistente: ligado para todas (geral) e/ou agenda diaria (ex.: das 08:00 as 20:00, todos os dias, horario de Brasilia)
export async function estadoAgendaIA(admin: any, d: Date = new Date()): Promise<AgendaIA> {
  // O horario vem da SEMANA configurada (wa_settings "hours": cada dia com seu inicio e fim; dia desligado = sem atendimento, ex.: domingo).
  // A chave ligada/desligada continua sendo wa_ia_config.agenda_ativa.
  const [c, st, rc] = await Promise.all([
    admin.from('wa_ia_config').select('geral, agenda_ativa').eq('id', 1).maybeSingle(),
    admin.from('wa_settings').select('value').eq('key', 'hours').maybeSingle(),
    admin.from('wa_settings').select('value').eq('key', 'ia_recuperacao').maybeSingle(),
  ])
  const x: any = c.data || {}
  const rv: any = (rc && rc.data) ? (rc.data as any).value : null
  const h = normalizarHorario((st.data as any)?.value)
  const n = agoraNoFuso(h.tz, d)
  const dia = h.days[n.dia]
  const aberto = !!dia && dia.on
  const inicio = aberto ? dia.start : ''
  const fim = aberto ? dia.end : ''
  const dentro = aberto && n.hm >= inicio && n.hm < fim
  const emMin = function(hm: string): number { return Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)) }
  return { geral: x.geral === true, agendaAtiva: x.agenda_ativa === true, recuperacao: !(rv && rv.ativo === false), inicio, fim, dentro, minutosParaFechar: dentro ? emMin(fim) - emMin(n.hm) : null, horario: h }
}

// Resumo da semana para mostrar na tela: "Seg a Sex 9h–18h · Sáb 9h–13h · Dom fechado"
export { horaFalada }
export function resumoSemana(h: Horario): string {
  const abrev: Record<string, string> = { mon: 'Seg', tue: 'Ter', wed: 'Qua', thu: 'Qui', fri: 'Sex', sat: 'Sáb', sun: 'Dom' }
  const grupos: { dias: string[]; txt: string }[] = []
  for (const d of DIAS_SEMANA) {
    const x = h.days[d.k]
    const txt = x.on ? horaFalada(x.start) + '–' + horaFalada(x.end) : 'fechado'
    const ult = grupos[grupos.length - 1]
    if (ult && ult.txt === txt) ult.dias.push(abrev[d.k]); else grupos.push({ dias: [abrev[d.k]], txt })
  }
  return grupos.map(function(g) { return (g.dias.length > 1 ? g.dias[0] + ' a ' + g.dias[g.dias.length - 1] : g.dias[0]) + ' ' + g.txt }).join(' · ')
}

// true quando o atendimento "de verdade" esta valendo agora para o aviso de horario:
// com a agenda ligada, o assistente atende dentro da janela e fora dela vale o aviso de horario de atendimento
export function assistenteAtendendoAgora(a: AgendaIA): boolean { return a.geral || (a.agendaAtiva && a.dentro) }

export async function modoIA(admin: any, conv: any, quando?: Date): Promise<'manual' | 'geral' | null> {
  if (conv.ia_ativa === true) return 'manual'
  if (conv.ia_humano === true) return null
  const a = await estadoAgendaIA(admin, quando)
  // Chat de RECUPERACAO (conversa ligada a uma conexao): o Junior vendedor atende 24 horas, todos os dias (ordem do Breno, 15/12/2026).
  // Tem chave propria no painel ("Júnior na Recuperação"), separada do horario do suporte. "Assistente em todas as conversas" tambem liga.
  if (conv.connection_id) return (a.recuperacao || a.geral) ? 'geral' : null
  // SUPORTE: so dentro do horario (ex.: 9h as 18h). Depois do fim o Junior NAO continua a conversa (ordem do Breno, 15/12/2026):
  // o que chegar fica guardado e ele responde quando o suporte abrir (responderForaDoHorario em lib/waRetomada.ts).
  // (A resposta que ja estava saindo no fim do horario ainda vai: quem chama confere tambem 3 minutos antes.)
  if (assistenteAtendendoAgora(a)) return 'geral'
  return null
}

export async function convEmRecuperacaoBlack(admin: any, conv: any): Promise<boolean> {
  let wa = conv && conv.wa_id ? String(conv.wa_id) : ''
  if (!wa && conv && conv.id) { const r = await admin.from('wa_conversations').select('wa_id').eq('id', conv.id).maybeSingle(); wa = String((r.data as any)?.wa_id || '') }
  return wa ? emRecuperacaoBlack(admin, wa) : false
}

// A conversa esta no meio? (o assistente respondeu ha pouco e ainda nao se despediu). Usado depois do fim do horario:
// quem ja estava sendo atendido nao e cortado as 20h; encerra quando a conversa termina ou fica parada por um tempo.
const MINUTOS_CONVERSA_ATIVA = 45
const DESPEDIDA_RE = /dispo[sz]i[cç][aã]o|qualquer\s+d[uú]vida|aben[cç]oe|bons\s+estudos|boa\s+sorte|at[eé]\s+mais|[eé]\s+s[oó]\s+(me\s+)?chamar|comecar a estudar|começar a estudar/i
export async function conversaEmAndamento(admin: any, convId: string): Promise<boolean> {
  try {
    if (!convId) return false
    const desde = new Date(Date.now() - MINUTOS_CONVERSA_ATIVA * 60000).toISOString()
    const r = await admin.from('wa_messages').select('body, created_at').eq('conversation_id', convId).eq('direction', 'out').eq('type', 'text').is('sent_by', null).is('flow_id', null).gte('created_at', desde).order('created_at', { ascending: false }).limit(6)
    // Ignora o aviso de horario de atendimento (tambem sai sem remetente)
    const msgs: any[] = (r.data || []).filter(function(m: any) { return !/^Ol[aá]! .{0,6}Nosso atendimento funciona/i.test(String(m.body || '')) && !/^⚠️/.test(String(m.body || '')) })
    if (msgs.length === 0) return false
    const ultima = String(msgs[0].body || '').trim()
    // Se a ultima fala do assistente foi uma despedida sem pergunta, a conversa terminou
    if (!/\?\s*$/.test(ultima) && DESPEDIDA_RE.test(ultima) && ultima.indexOf('?') < 0) return false
    return true
  } catch (e) { return false }
}

// Ordem do Breno: a oferta final (Estrutura Express, ou R$200 no Pix para quem ja tem) sai para todos os alunos, TODOS OS DIAS.
// Entao a conta e por dia (horario de Brasilia), nao por conversa: ja ofereceu HOJE?
const RE_OFERTA_EXPRESS = /(novos produtos que o Breno|produtos que o Breno j[aá] liberou)/i
const RE_OFERTA_RANKING = /ganhar R\$\s?200 no Pix/i
function inicioDoDiaBR(): number {
  const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  return new Date(dia + 'T00:00:00-03:00').getTime()
}
// Uma vez por conversa: alguma mensagem do assistente ja trouxe a pergunta
function ofereceuNaConversa(linhas: any[], re: RegExp): boolean {
  return linhas.some(function(m) { return m.direction === 'out' && re.test(String(m.body || '')) })
}

function ofereceuHoje(linhas: any[], re: RegExp): boolean {
  const ini = inicioDoDiaBR()
  return linhas.some(function(m) { return m.direction === 'out' && new Date(m.created_at).getTime() >= ini && re.test(String(m.body || '')) })
}

// Chamado pelo webhook a cada mensagem recebida.
// Mensagem so de agradecimento/despedida ("valeu", "blz", "obrigado", "amem", "🙏"). Depois que o assistente ja se despediu,
// responder de novo so repete a despedida: nao responde nada.
function soAgradecimento(txt: string): boolean {
  const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const palavras = t.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)
  // So emoji (ex.: 🙏 👍) conta como agradecimento. Pontuacao ("?", "...") e a pessoa chamando: precisa de resposta.
  if (palavras.length === 0) return t.trim().length > 0 && t.trim().length <= 12 && /[\u2190-\u2BFF\uD83C-\uDBFF\uFE0F]/.test(String(txt || '')) && t.indexOf('?') < 0
  if (palavras.length > 6) return false
  const agradece = ['obrigado', 'obrigada', 'obg', 'brigado', 'brigada', 'valeu', 'vlw', 'blz', 'beleza', 'show', 'top', 'joia', 'amem', 'gratidao', 'grato', 'grata', 'tmj', 'tchau', 'abraco', 'abracos', 'fui']
  const neutras = ['muito', 'ok', 'certo', 'ta', 'tudo', 'bem', 'entendi', 'perfeito', 'combinado', 'deus', 'abencoe', 'aben', 'fica', 'com', 'voce', 'vc', 'ate', 'mais', 'paz', 'senhor', 'de', 'nada', 'a', 'o', 'e', 'tá']
  let achou = false
  for (const p of palavras) {
    if (agradece.indexOf(p) >= 0) achou = true
    else if (neutras.indexOf(p) < 0) return false
  }
  return achou
}


// Saudacao pura ("boa noite", "oi", "bom dia"). Junto com soAgradecimento, serve para quebrar o vai e vem de cortesias.
function soSaudacao(txt: string): boolean {
  const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
  return /^(?:boa (?:noite|tarde|madrugada)|bom dia|ola|oi|opa|e ai|salve|paz|a paz|paz do senhor|a paz do senhor)(?: (?:breno|junior|pessoal|gente|irmao|irma))?$/.test(t)
}
// Resposta curta de cortesia do assistente ("Amem!", "Boa noite!", "De nada!", "Entendo, Thiago.").
function ehCortesiaCurta(txt: string): boolean {
  const s = String(txt || '').trim()
  if (!s || s.length > 60 || s.indexOf('?') >= 0) return false
  const t = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return /^(?:amem|de nada|disponha|boa (?:noite|tarde|madrugada)|bom dia|ola|oi\b|tudo bem|que deus|deus (?:te )?abencoe|a?\s*paz|entendo|ok\b|certo|beleza|valeu|tmj|obrigad|fico feliz|imagina)/.test(t)
}

// Sabe se o aluno ja tem a Estrutura Express (compra da Express sem reembolso, ou liberado pela equipe). Em caso de duvida devolve null.
async function descobrirTemExpress(admin: any, email: string, admin_: boolean): Promise<boolean | null> {
  try {
    if (admin_) return true
    const e = String(email || '').trim().toLowerCase()
    if (!e) return null
    const [c, l] = await Promise.all([
      admin.from('hubla_compras').select('id', { head: true, count: 'exact' }).eq('cat', 'e').eq('reembolsado', false).ilike('email', e),
      admin.from('estrutura_liberados').select('email', { head: true, count: 'exact' }).ilike('email', e),
    ])
    if (c.error || l.error) return null
    return ((c.count || 0) + (l.count || 0)) > 0
  } catch (er) { return null }
}

// Conversa SEM conta ligada (a maioria no WhatsApp): descobre pelo telefone se a pessoa comprou e se tem a Estrutura Express.
// true = tem; false = comprou outra coisa e NAO tem a Express (pode receber a pergunta da Express); null = nao sabe (nao achou compra).
async function descobrirTemExpressPorTelefone(admin: any, waId: string): Promise<boolean | null> {
  try {
    const tail = String(waId || '').replace(/\D/g, '').slice(-8)
    if (tail.length < 8) return null
    const h = await admin.from('hubla_compras').select('cat, email').eq('reembolsado', false).like('wa', '%' + tail).limit(20)
    if (h.error) return null
    const compras: any[] = h.data || []
    const ex = await admin.from('compras_externas').select('produtos, email, reembolsada').like('tel', '%' + tail).limit(10)
    const externas: any[] = ex.error ? [] : (ex.data || []).filter(function(x: any) { return x.reembolsada !== true })
    if (compras.length === 0 && externas.length === 0) return null
    if (compras.some(function(c) { return c.cat === 'e' }) || externas.some(function(x) { return String(x.produtos || '').indexOf('e') >= 0 })) return true
    const emails = compras.map(function(c) { return String(c.email || '').toLowerCase() }).concat(externas.map(function(x) { return String(x.email || '').toLowerCase() })).filter(Boolean)
    if (emails.length) {
      const l = await admin.from('estrutura_liberados').select('email', { head: true, count: 'exact' }).in('email', emails)
      if (!l.error && (l.count || 0) > 0) return true
      if (l.error) return null
    }
    return false
  } catch (er) { return null }
}

// Trecho do texto (sem o nome da pessoa) usado para saber se o Junior ja mandou aquela mensagem
function chaveDisparo(t: string): string {
  const partes = String(t || '').split('{nome}').sort(function(a, b) { return b.length - a.length })
  return normalizarDisparo(partes[0] || '').slice(0, 25)
}
function normalizarDisparo(t: string): string { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() }

// O disparo em massa sai direto pela Meta e nao fica no historico da conversa. Quando a pessoa responde, grava a mensagem do disparo
// (com o nome dela) na conversa, na hora em que foi enviada, para a equipe ver o que ela recebeu e o Junior ter o contexto. Nao duplica.
export async function registrarDisparoNaConversa(admin: any, convId: string, waId: string): Promise<void> {
  try {
    const fim8 = String(waId).replace(/\D/g, '').slice(-8)
    if (fim8.length !== 8) return
    // Disparos dos ultimos 7 dias para este numero; so entram os enviados pelo mesmo numero da conversa (Suporte ou Recuperacao)
    const desde = new Date(Date.now() - 7 * 86400000).toISOString()
    const [cv, rc] = await Promise.all([
      admin.from('wa_conversations').select('connection_id').eq('id', convId).maybeSingle(),
      admin.from('wa_broadcast_recipients').select('broadcast_id, sent_at, name, wa_message_id, status').like('wa_id', '%' + fim8).in('status', ['sent', 'delivered', 'read']).not('wa_message_id', 'is', null).gte('sent_at', desde).order('sent_at', { ascending: false }).limit(5),
    ])
    const envios: any[] = rc.data || []
    if (!cv.data || envios.length === 0) return
    const canal = (cv.data as any).connection_id || null
    const bc = await admin.from('wa_broadcasts').select('id, template_name, template_language, preview, params, connection_id').in('id', Array.from(new Set(envios.map(function(e) { return e.broadcast_id }))))
    const porId: Record<string, DisparoInfo> = {}
    for (const b of (bc.data || []) as any[]) porId[b.id] = b
    for (const e of envios) {
      const b = porId[e.broadcast_id]
      if (!b || (b.connection_id || null) !== canal) continue
      await gravarDisparoNaConversa(admin, convId, e, b)
    }
  } catch (e) { /* so conforto: a conversa segue sem a mensagem do disparo */ }
}

// Quem escreveu FORA do horario (e so recebeu o aviso de horario) fica esperando: quando o atendimento abre, o Junior responde.
// Cada mensagem so e tratada uma vez (tabela wa_ia_reprocessados). So vale para mensagens das ultimas 22h (janela de 24h do WhatsApp).
export async function responderQuemAguardou(admin: any): Promise<number> {
  try {
    const a = await estadoAgendaIA(admin)
    if (!(a.agendaAtiva && a.dentro)) return 0
    const desde = new Date(Date.now() - 22 * 3600000).toISOString()
    const cs = await admin.from('wa_conversations').select('id, wa_id, name, ia_humano, last_inbound_at').gte('last_inbound_at', desde).lte('last_inbound_at', new Date(Date.now() - 2 * 60000).toISOString()).order('last_inbound_at', { ascending: true }).limit(200)
    let feitos = 0
    const tarefas: Promise<any>[] = []
    for (const c of (cs.data || []) as any[]) {
      if (feitos >= 6) break
      if (c.ia_humano === true) continue
      // A mensagem chegou com o atendimento fechado? (se chegou dentro do horario, o fluxo normal ja cuidou dela)
      const dentroQuandoChegou = abertoAgoraEm(a.horario, new Date(c.last_inbound_at))
      // Excecao (26/11/2026): quem respondeu o disparo da Black enquanto o Junior estava desligado tambem recebe resposta
      if (dentroQuandoChegou && !(await emRecuperacaoBlack(admin, String(c.wa_id)))) continue
      const ms = await admin.from('wa_messages').select('id, direction, type, body, sent_by, created_at').eq('conversation_id', c.id).order('created_at', { ascending: false }).limit(8)
      const linhas: any[] = ms.data || []
      const ultimaIn = linhas.find(function(m) { return m.direction === 'in' })
      if (!ultimaIn) continue
      // Respondida por gente ou pelo assistente depois dela? (o aviso de horario nao conta)
      const respondida = linhas.some(function(m) {
        return m.direction === 'out' && new Date(m.created_at).getTime() > new Date(ultimaIn.created_at).getTime() && !String(m.body || '').startsWith('Olá! 👋 Nosso atendimento')
      })
      if (respondida) continue
      // Marca antes (se outra execucao ja pegou, pula)
      const claim = await admin.from('wa_ia_reprocessados').insert({ message_id: ultimaIn.id, conversation_id: c.id })
      if (claim.error) continue
      feitos++
      tarefas.push(tratarIA(admin, c.id, String(c.wa_id), String(ultimaIn.id), String(ultimaIn.type), c.name || null).catch(function(e: any) { console.error('[wa-ia] pendente:', e); return false }))
    }
    await Promise.all(tarefas) // juntas: cada resposta passa pelo fiscal e demora mais (22/12/2026)
    return feitos
  } catch (e) {
    console.error('[wa-ia] responderQuemAguardou:', e)
    return 0
  }
}

// Devolve true quando o assistente esta LIGADO nessa conversa (o webhook entao nao manda o aviso de horario nem os fluxos).
// A pessoa so agradeceu/mandou figurinha depois de o assistente ja ter se despedido: marca como lida e finaliza (se ela escrever de novo, reabre).
async function finalizarSeEncerrada(admin: any, convId: string, msgId: string): Promise<void> {
  try {
    const u = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('direction', 'in').order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (!u.data || String((u.data as any).id) !== String(msgId)) return
    const o = await admin.from('wa_messages').select('body, type').eq('conversation_id', convId).eq('direction', 'out').neq('type', 'system').neq('type', 'template').not('body', 'like', 'Olá! 👋 Nosso atendimento%').order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (!o.data || !ehDespedida(String((o.data as any).body || ''))) return
    await admin.from('wa_conversations').update({ unread: 0, status: 'resolvida' }).eq('id', convId)
  } catch (e) { /* encerrar e so conforto */ }
}

// Depois da primeira mensagem o nome da pessoa nao aparece mais: tira "Maria," no comeco, ", Maria" antes da pontuacao e "Maria," no inicio de frase
// Primeira resposta da conversa: garante o primeiro nome na saudacao ("A paz do Senhor!" vira "A paz do Senhor, Maria!")
function colocarNomeNaPrimeira(texto: string, primeiro: string): string {
  const n = String(primeiro || '').trim()
  if (n.length < 2 || n.toLowerCase() === 'voce' || n.toLowerCase() === 'você') return texto
  if (new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(texto)) return texto
  return texto.replace(/^(\s*(?:A paz(?: do Senhor)?|Bom dia|Boa tarde|Boa noite|Ol[aá]|Oi))\s*([!,.])/i, function(_m, g: string, p: string) { return g + ', ' + n + (p === ',' ? ',' : p) })
}

function tirarNomeDaResposta(texto: string, primeiro: string): string {
  const n = String(primeiro || '').trim()
  if (n.length < 2 || n.toLowerCase() === 'voce') return texto
  const e = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  let t = texto
  t = t.replace(new RegExp('(^|[\\n.!?]\\s*)' + e + '\\s*[,:]\\s*(\\S)', 'giu'), function(_m, pre: string, c: string) { return pre + c.toUpperCase() })
  t = t.replace(new RegExp('\\s*,\\s*' + e + '(?=\\s*[.!?…]|\\s*$|\\s*\\n)', 'giu'), '')
  t = t.replace(new RegExp('\\s+' + e + '(?=\\s*[!?])', 'giu'), '')
  return t.trim() || texto
}

// Disparos em que o Junior nao responde quem responder (ex.: lembrete da aula ao vivo de 24/11/2026)
const DISPAROS_SEM_RESPOSTA: string[] = [] // aula ao vivo de 24/11 ja passou: o Junior volta a responder

// Recuperacao da Black (ordem do Breno, 26/11/2026): a pessoa recebeu nos ultimos 4 dias o disparo que fala da Black Friday
// (ex.: "vi que voce nao entrou na Black Friday, qual foi o motivo?"). Ai o Junior negocia a Black no Pix (lib/juniorPix.ts).
async function emRecuperacaoBlack(admin: any, waId: string): Promise<boolean> {
  try {
    const fim8 = String(waId).replace(/\D/g, '').slice(-8)
    if (fim8.length !== 8) return false
    const rc = await admin.from('wa_broadcast_recipients').select('broadcast_id, sent_at').like('wa_id', '%' + fim8).in('status', ['sent', 'delivered', 'read']).order('sent_at', { ascending: false }).limit(1).maybeSingle()
    const r0: any = rc.data
    if (!r0 || !r0.sent_at || Date.now() - new Date(r0.sent_at).getTime() > 4 * 86400000) return false
    const bc = await admin.from('wa_broadcasts').select('preview').eq('id', r0.broadcast_id).maybeSingle()
    const t = String((bc.data as any)?.preview || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    return /black\s*friday/.test(t) && /(nao entrou|motivo|nao comprou|ficou de fora|nao conseguiu)/.test(t)
  } catch (e) { return false }
}

// aposCompra: a pessoa acabou de comprar, escreveu antes do fluxo e a boas-vindas dele acabou de sair (lib/waAposCompra.ts)
export async function tratarIA(admin: any, convId: string, waId: string, msgId: string, tipo: string, nomeContato: string | null, aposCompra?: AposCompra): Promise<boolean> {
  try {
    const cv = await admin.from('wa_conversations').select('id, ia_ativa, ia_humano, ia_ativada_em, connection_id, profile_id, name').eq('id', convId).maybeSingle()
    const conv: any = cv.data
    if (!conv || !(await modoIA(admin, conv))) return false
    // Disparos em que o Junior fica calado (ordem do Breno): quem recebeu nas ultimas 24 h e responde nao recebe resposta automatica
    try {
      const fimS = String(waId).replace(/\D/g, '').slice(-8)
      if (fimS.length === 8) {
        const ds = await admin.from('wa_broadcast_recipients').select('broadcast_id, sent_at').like('wa_id', '%' + fimS).in('status', ['sent', 'delivered', 'read']).gte('sent_at', new Date(Date.now() - 24 * 3600000).toISOString()).order('sent_at', { ascending: false }).limit(1).maybeSingle()
        if (ds.data && DISPAROS_SEM_RESPOSTA.indexOf(String((ds.data as any).broadcast_id)) >= 0) return true
      }
    } catch (e) { /* se a consulta falhar, segue normal */ }
    // Responde a texto, audio (transcrito antes), imagem/print e PDF (a IA olha o arquivo). Video, figurinha etc. ficam para a equipe ver
    if (tipo !== 'text' && tipo !== 'audio' && tipo !== 'image' && tipo !== 'document' && tipo !== 'video') {
      // Figurinha/reacao depois da despedida do assistente (ex.: "Amem" 🙏): nao precisa de resposta, a conversa e lida e finalizada
      if (tipo === 'sticker' || tipo === 'reaction') await finalizarSeEncerrada(admin, convId, msgId)
      return true
    }
    if (!process.env.OPENAI_API_KEY) { console.error('[wa-ia] OPENAI_API_KEY ausente'); return true }
    if (tipo === 'image' || tipo === 'document') {
      // Outros tipos de arquivo (Word, planilha...) ou arquivo que nao deu para abrir: fica para a equipe
      const mr = await admin.from('wa_messages').select('media_path, mime').eq('id', msgId).maybeSingle()
      if (!(await parteDaMidia(admin, mr.data))) { await avisarFalha(admin, convId, 'arquivo nao pode ser lido pelo assistente'); return true }
    }
    if (tipo === 'audio') {
      const fala = await transcreverAudio(admin, msgId)
      // Nao deu para entender o audio: fica para a equipe ouvir
      if (!fala) { await avisarFalha(admin, convId, 'audio nao transcrito'); return true }
    }

    await registrarDisparoNaConversa(admin, convId, waId)
    const recuperacaoBlack = await emRecuperacaoBlack(admin, waId)
    const lerLinhas = async function(): Promise<any[]> {
      const hist = await admin.from('wa_messages').select('id, wa_message_id, direction, type, body, created_at, media_path, mime, sent_by').eq('conversation_id', convId).order('created_at', { ascending: false }).limit(300)
      return (hist.data || []).slice().reverse()
    }
    let linhas: any[] = await lerLinhas()
    // MENSAGEM QUE O WHATSAPP NAO MOSTRA (lib/waNaoMostra.ts). Quase sempre e so a sobra de varias fotos mandadas juntas, que chegam logo depois:
    // espera 10 segundos e le a conversa de novo antes de decidir.
    const oculta = linhas.find(function(m) { return String(m.id) === String(msgId) && ehNaoMostra(m.body) })
    if (oculta && !sobraDeFotos(linhas, oculta) && Date.now() - new Date(oculta.created_at).getTime() < 60000) {
      await new Promise(function(r) { setTimeout(r, 10000) })
      linhas = await lerLinhas()
    }
    if (aposCompra) linhas = boasVindasAntes(linhas, aposCompra.desde)
    const perdida = oculta && !sobraDeFotos(linhas, oculta) ? oQueFazer(linhas, oculta, Date.now()) : null
    linhas = paraIA(linhas)
    if (linhas.length === 0) return true
    // Se ja chegou mensagem mais nova, ela mesma sera respondida (com a conversa completa)
    const ultimaIn = [...linhas].reverse().find(function(m) { return m.direction === 'in' })
    if (!ultimaIn || String(ultimaIn.id) !== String(msgId)) return true

    // Audio que chegou enquanto o fluxo falava nunca virava texto, e o Junior respondia sem saber o que a pessoa disse (27/12/2026, caso Elica).
    // Na Recuperacao, os ultimos audios das ultimas 24 horas (ate 3) viram texto antes da resposta.
    if (conv.connection_id) {
      const mudos = linhas.filter(function(m) { return m.direction === 'in' && m.type === 'audio' && m.media_path && !String(m.body || '').trim() && Date.now() - new Date(m.created_at).getTime() < 24 * 3600000 }).slice(-3)
      await Promise.all(mudos.map(async function(m) { m.body = await transcreverAudio(admin, String(m.id)) }))
    }

    // REEMBOLSO (ordem do Breno): o Junior nao fala nada de reembolso. Se a pessoa pediu agora, ou a conversa ainda esta nesse assunto
    // (ultimas 72 h, depois da ultima resposta da equipe e de quando o assistente foi religado), a conversa vai direto para o Breno.
    {
      const falas: FalaConversa[] = []
      for (const m of linhas) {
        const corpo = String(m.body || '')
        if (m.type === 'system') { falas.push({ quem: 'aviso', texto: corpo, em: m.created_at }); continue }
        if (m.direction === 'in') { falas.push({ quem: 'pessoa', texto: corpo, em: m.created_at }); continue }
        if (m.type === 'template' || corpo.startsWith('Olá! 👋 Nosso atendimento')) continue
        falas.push({ quem: m.sent_by ? 'equipe' : 'junior', texto: corpo, em: m.created_at })
      }
      const desde = conv.ia_ativada_em ? new Date(conv.ia_ativada_em).getTime() : null
      const motivo = pedidoNaConversa(falas, { desde, aceitaGarantia: true })
      if (motivo) {
        await passarPedidoParaBreno(admin, convId, motivo)
        return true
      }
    }

    let lerEmUltimo = 0
    const enfileirar = async function(texto: string, passaParaHumano: boolean, querVideo: boolean, printSlug?: string | null): Promise<boolean> {
      // Trava (ordem do Breno, 29/12/2026): "anotei o seu pedido" e parecidos nunca saem, venham do modelo ou de um texto do sistema
      if (dizQueAnotou(texto)) {
        const ditas = linhas.filter(function(m: any) { return m.direction === 'out' && m.type === 'text' }).map(function(m: any) { return String(m.body || '') })
        texto = texto.split(SEPARADOR_PARTE).map(function(pt) { return semAnotacao(pt, ditas, passaParaHumano) }).filter(function(pt) { return pt.trim() }).join(SEPARADOR_PARTE)
      }
      // A resposta nao sai na hora: vai para a fila e o Junior "digita" como uma pessoa (lib/waIAFila.ts).
      // Respostas antigas ainda nao enviadas desta conversa saem da fila (vale a mais nova).
      const agoraIso = new Date().toISOString()
      await admin.from('wa_ia_fila').update({ estado: 'cancelado', erro: 'substituida', finalizado_em: agoraIso }).eq('conversation_id', convId).eq('estado', 'pendente')
      // Ordem do Breno (para nao parecer IA): a primeira mensagem da conversa (parada ha mais de 3h) e respondida em cerca de 2 minutos;
      // cada mensagem seguinte, em cerca de 1 minuto. O tempo conta ate a resposta sair, entao desconta ~30s do "digitando" (lib/waIAFila.ts).
      const jaConversavam = linhas.some(function(m) { return String(m.id) !== String(msgId) && Date.now() - new Date(m.created_at).getTime() < 3 * 3600 * 1000 })
      const esperaLeituraS = (jaConversavam || recuperacaoBlack ? 60 : 120) - 25 + Math.random() * 8 // recuperacao da Black: sempre ~1 min (ordem do Breno)
      const lerEm = new Date(Date.now() + esperaLeituraS * 1000).toISOString()
      lerEmUltimo = Date.now() + esperaLeituraS * 1000
      const ins = await admin.from('wa_ia_fila').insert({ ler_em: lerEm, conversation_id: convId, inbound_msg_id: String(msgId), inbound_wa_id: (ultimaIn as any).wa_message_id || null, wa_id: waId, connection_id: conv.connection_id || null, texto, passa_humano: passaParaHumano, enviar_video: querVideo && !passaParaHumano, print_slug: (!passaParaHumano && printSlug) ? printSlug : null })
      if (!ins.error) return true
      console.error('[wa-ia] fila indisponivel, enviando na hora:', ins.error.message)

      // Plano B (so se a fila falhar): envia na hora, como antes
      const phoneId = await phoneIdDaConversa(admin, conv.connection_id || null)
      const r = await postMessage({ messaging_product: 'whatsapp', to: waId, type: 'text', text: { body: texto.split(SEPARADOR_PARTE).join('\n\n') } }, phoneId || undefined)
      if (!r.ok) { console.error('[wa-ia] envio:', JSON.stringify(r.data?.error || r.data)); return true }
      const agora = new Date().toISOString()
      await admin.from('wa_messages').insert({ conversation_id: convId, wa_message_id: r.data?.messages?.[0]?.id || null, direction: 'out', type: 'text', body: texto.split(SEPARADOR_PARTE).join('\n\n'), status: 'sent', sent_by: null, created_at: agora })
      const upd: any = { last_message_at: agora, last_text: '🤖 ' + texto.slice(0, 120) }
      if (passaParaHumano) {
        upd.ia_ativa = false; upd.ia_humano = true
        try {
          const atual = await admin.from('wa_conversations').select('assigned_to').eq('id', convId).maybeSingle()
          if (atual.data && !(atual.data as any).assigned_to) {
            const dono = await admin.from('profiles').select('id').eq('is_admin', true).order('created_at', { ascending: true }).limit(1).maybeSingle()
            if (dono.data?.id) upd.assigned_to = (dono.data as any).id
          }
        } catch (e) {}
      }
      await admin.from('wa_conversations').update(upd).eq('id', convId)
      return true
    }

    // So chegou a mensagem que nao aparece: pede para escrever de novo (na segunda vez, um print). Com a equipe na conversa, fica quieto.
    if (perdida && perdida !== 'normal') {
      if (perdida === 'texto' || perdida === 'print') await enfileirar(perdida === 'texto' ? PEDE_TEXTO : PEDE_PRINT, false, false)
      else if (perdida === 'equipe') await avisarFalha(admin, convId, 'mensagem que o WhatsApp nao mostra')
      return true
    }

    const msgs: { role: 'user' | 'assistant'; content: any }[] = []
    for (const m of linhas) {
      // Avisos internos do sistema (ex.: "O assistente nao conseguiu responder", "Conversa atribuida a...") nao sao fala de ninguem: ficam fora da conversa que o assistente le
      if (m.type === 'system') continue
      // O aviso automatico de horario de atendimento ("Nosso atendimento funciona todos os dias...") tambem nao conta como resposta
      if (m.direction === 'out' && String(m.body || '').startsWith('Olá! 👋 Nosso atendimento')) continue
      const txt = m.type === 'audio' && String(m.body || '').trim() ? '[audio transcrito] ' + String(m.body).trim() : (String(m.body || '').trim() || rotuloTipo(String(m.type || '')))
      if (!txt) continue
      const role = m.direction === 'in' ? 'user' : 'assistant'
      const last = msgs[msgs.length - 1]
      if (last && last.role === role) last.content += '\n' + txt
      else msgs.push({ role, content: txt })
    }
    if (msgs.length === 0 || msgs[msgs.length - 1].role !== 'user') return true
    // VIDEO (ordem do Breno): o assistente NAO consegue ver video. Antes, se o ultimo item era um video, ele ignorava a conversa toda (inclusive os textos
    // anteriores). Agora responde ao que a pessoa escreveu e pede um print (foto da tela) no lugar do video.
    if (tipo === 'video' && typeof msgs[msgs.length - 1].content === 'string') {
      msgs[msgs.length - 1].content += '\n[AVISO DO SISTEMA, nao e fala da pessoa: ela mandou um VIDEO, e voce nao consegue ver videos. Responda primeiro ao que ela escreveu antes (se escreveu algo). Depois, com carinho e em uma frase, peca que mande um PRINT (foto da tela) no lugar do video. Se ela disser que nao consegue tirar print/foto no computador, explique simples: no computador, aperte as teclas Windows + Shift + S e escolha a area (ou a tecla Print Screen), ou tire uma foto da tela com o celular. Nao diga que o video foi assistido.]'
    }
    if (perdida === 'normal' && typeof msgs[msgs.length - 1].content === 'string') msgs[msgs.length - 1].content += '\n' + AVISO_IA_PERDIDA
    // QUEBRA DO VAI E VEM DE CORTESIAS (ordem do Breno): a pessoa manda so "Amem", "Boa noite", "obrigado"... e o assistente ja tinha respondido
    // com uma cortesia curta ("Amem!", "Boa noite!") nas ultimas 12h: nao responde de novo (senao os dois ficam repetindo para sempre).
    if (tipo === 'text' && !aposCompra) {
      const corpoC = String((ultimaIn as any).body || '')
      if (soAgradecimento(corpoC) || soSaudacao(corpoC)) {
        const ultC = [...linhas].reverse().find(function(m) { return m.direction === 'out' && m.type !== 'system' && m.type !== 'template' && String(m.body || '').trim() })
        if (ultC && ehCortesiaCurta(String(ultC.body || '')) && Date.now() - new Date(ultC.created_at).getTime() < 12 * 3600000) { await finalizarSeEncerrada(admin, convId, msgId); return true }
      }
    }
    // So agradeceu/se despediu e o assistente ja tinha encerrado (a ultima mensagem dele nao era uma pergunta): nao responde de novo
    if (tipo === 'text' && !aposCompra && soAgradecimento(String((ultimaIn as any).body || ''))) {
      // (avisos do sistema, como "O fluxo passou a conversa para o Junior", nao contam como fala do assistente)
      const ultimaOut = [...linhas].reverse().find(function(m) { return m.direction === 'out' && m.type !== 'system' && m.type !== 'template' && !String(m.body || '').startsWith('Olá! 👋 Nosso atendimento') && String(m.body || '').trim() })
      // Exceto quando a pergunta final da Estrutura Express ainda nao saiu nesta conversa e o assistente ainda nao se despediu:
      // ai ele se despede e (so para quem nao tem a Express) faz a pergunta
      const ultimaFoiDespedida = /dispo[sz]i[cç][aã]o|qualquer\s+d[uú]vida|aben[cç]oe|bons\s+estudos|boa\s+sorte|at[eé]\s+mais|[eé]\s+s[oó]\s+(me\s+)?chamar|comecar a estudar|começar a estudar/i.test(String((ultimaOut && ultimaOut.body) || ''))
      const ofertaPendente = !ofereceuNaConversa(linhas, RE_OFERTA_EXPRESS) && !ultimaFoiDespedida
      if (ultimaOut && !/\?\s*$/.test(String(ultimaOut.body || '').trim()) && !ofertaPendente) { await finalizarSeEncerrada(admin, convId, msgId); return true }
    }
    // O assistente le a conversa toda (inclusive o que a equipe e os fluxos automaticos ja mandaram) para saber o contexto.
    // Se for muito longa, descarta so as mensagens mais antigas.
    let total = msgs.reduce(function(n, m) { return n + m.content.length + 8 }, 0)
    while (msgs.length > 1 && total > 40000) { total -= msgs[0].content.length + 8; msgs.shift() }

    // Fotos/prints e PDFs que a pessoa mandou desde a ultima resposta (ate 3): a IA olha junto com o texto
    const partes: any[] = []
    for (let i = linhas.length - 1; i >= 0 && partes.length < 3; i--) {
      const m = linhas[i]
      if (m.direction === 'out' && m.type !== 'system') break
      if (m.direction === 'in' && (m.type === 'image' || m.type === 'document')) {
        const pt = await parteDaMidia(admin, m)
        if (pt) partes.unshift(pt)
      }
    }
    if (partes.length > 0) {
      const ult = msgs[msgs.length - 1]
      ult.content = [{ type: 'text', text: String(ult.content) }, ...partes]
    }

    // Quem e a pessoa: aluno da plataforma (nos 7 primeiros dias sem plano nao se fala de planos) ou contato sem cadastro
    let nome = nomeDePessoa(String(nomeContato || conv.name || '')) // e-mail ou telefone no lugar do nome nao vale
    let esconderPlanos = true
    let temPlano = false
    let temExpress: boolean | null = null
    // Contas ligadas a este numero (a pessoa pode ter varios cadastros). Se a conversa nao esta ligada a nenhum, liga a que tem plano ativo (ou a unica).
    const contasNumero: ContaDoNumero[] = await contasDoTelefone(admin, waId)
    if (!conv.profile_id && contasNumero.length > 0) {
      const alvo = contasNumero.find(function(c) { return c.ativa }) || (contasNumero.length === 1 ? contasNumero[0] : null)
      if (alvo) {
        conv.profile_id = alvo.id
        try { await admin.from('wa_conversations').update({ profile_id: alvo.id }).eq('id', convId).is('profile_id', null) } catch (e) { /* so conforto */ }
      }
    }
    if (conv.profile_id) {
      const pr = await admin.from('profiles').select('full_name, created_at, subscription_status, is_admin, email').eq('id', conv.profile_id).maybeSingle()
      const p: any = pr.data
      if (p) {
        if (nomeDePessoa(p.full_name)) nome = nomeDePessoa(p.full_name)
        temExpress = await descobrirTemExpress(admin, String(p.email || ''), p.is_admin === true)
        const ativo = p.subscription_status === 'active' || p.subscription_status === 'trialing'
        temPlano = ativo
        const idadeMs = p.created_at ? Date.now() - new Date(p.created_at).getTime() : Infinity
        esconderPlanos = !ativo && p.is_admin !== true && idadeMs < 7 * 24 * 60 * 60 * 1000
        // Sem cadastro conhecido ou aluno novo: esconde planos. Aluno antigo: segue o comportamento normal do Junior.
      }
    }
    if (!conv.profile_id && contasNumero.length > 0 && contasNumero.some(function(c) { return Date.now() - new Date(c.criada).getTime() >= 7 * 86400000 })) esconderPlanos = false
    // Sem conta ligada a conversa: acha pelo telefone (senao a pergunta da Estrutura Express nunca era feita para essas pessoas)
    if (temExpress === null && !conv.profile_id) temExpress = await descobrirTemExpressPorTelefone(admin, waId)
    // Ja entrou alguma vez na conta? (false = conta criada pelo sistema na compra e ela nunca entrou)
    const entrou = conv.profile_id ? await jaEntrouNaConta(admin, conv.profile_id) : null
    const primeiro = nome.split(' ')[0] || 'voce'
    const canal = conv.connection_id ? 'recuperacao' : 'suporte'
    // Quem nao e aluna (sem cadastro e sem compra) nunca recebe orientacao nem link de aluno
    // No numero de SUPORTE a pessoa e tratada como aluna (muitos alunos compraram com outro telefone e o sistema nao os reconhece). A trava de "nao aluna" vale so no numero de recuperacao.
    let ehAluna = canal === 'suporte' ? true : (contasNumero.length > 0 || await pessoaEhAluna(admin, waId, conv.profile_id || null))
    // Aluna antiga escrevendo de outro numero, ou quem acabou de mandar o comprovante da compra (caso Mari Orleide, 21/12/2026)
    let reconhecida: Reconhecida = { aluna: false, como: '' }
    if (!ehAluna && !recuperacaoBlack) {
      reconhecida = await reconhecerAluna(admin, { convId, waId, linhas, partes })
      if (reconhecida.aluna) ehAluna = true
      if (reconhecida.como === 'comprovante') {
        // Comprovante lido: o proximo passo e o acesso. Quem responde e o sistema (nunca preco, link de pagamento nem reembolso)
        const recebi = 'Recebi o seu comprovante de ' + reais(reconhecida.valor || 0) + ' ✅\n\n'
        const emailJa = ultimoEmailDaPessoa(linhas)
        const lib = emailJa ? await liberarCadastroPeloJunior(admin, { email: emailJa, waId, nome: nome || undefined }) : null
        const ultC = await admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('direction', 'in').order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (ultC.data && String((ultC.data as any).id) === String(msgId)) return await enfileirar(recebi + (lib ? lib.texto : 'Me escreve aqui o e-mail que você usou na compra, que eu libero o seu cadastro. 🙏'), !!(lib && lib.humano), false)
        return true // chegou mensagem mais nova: ela sera respondida (a conversa ja sabe do comprovante)
      }
    }
    // Junior VENDEDOR (ordem do Breno, 15/12/2026): no numero de Recuperacao, quem ainda nao e aluna recebe so a base de vendas
    // (lib/juniorVendedor.ts: tira duvidas, explica por cima, oferece o desconto certo), sem a base inteira de suporte.
    const vendedor = canal === 'recuperacao' && !ehAluna && !recuperacaoBlack
    // Desconto de R$ 197: so para quem gerou Pix ou teve o cartao recusado na compra da mentoria (lib/juniorDesconto.ts)
    const descontoLiberado = vendedor ? await gerouPagamentoMentoria(admin, waId) : false

    const baseTexto = (vendedor ? await baseDoCanal(admin, 'recuperacao') : canal === 'recuperacao' ? await baseAlunoRecuperacao(admin) : await baseDoCanal(admin, 'suporte')).split('{{firstName}}').join(primeiro)
    // Nome da pessoa: so na primeira mensagem do assistente na conversa (ordem do Breno); depois nao cita mais
    const jaFalou = linhas.some(function(m) { return m.direction === 'out' && m.type !== 'system' && m.type !== 'template' && String(m.body || '').trim() !== '' && !String(m.body || '').startsWith('Olá! 👋 Nosso atendimento') })
    const REGRA_NOME = jaFalou
      ? 'REGRA DO NOME (PRIORIDADE MAXIMA): voce ja falou com esta pessoa nesta conversa. NAO cite o nome dela em NENHUMA mensagem daqui para frente (nada de "Entendi, Maria.", "Perfeito, Maria.", "Maria, ..."). Responda direto, sem nome. Isso vale mais que qualquer exemplo com {{firstName}} da base.'
      : 'REGRA DO NOME (PRIORIDADE MAXIMA): esta e a PRIMEIRA mensagem sua nesta conversa: cite o primeiro nome da pessoa UMA vez, na saudacao (ex.: "A paz do Senhor, Maria!", "Bom dia, Maria!"). Depois desta mensagem o nome nunca mais e citado.'
    const linhaNome = REGRA_NOME + (jaFalou ? '' : '\n\nNome da pessoa: ' + (nome || 'desconhecido'))
    let system = vendedor
      // Vendedor: base de vendas + as regras do sistema que valem para quem ainda nao comprou (preco da Express, liberacao da Express e consulta de compra para quem diz que ja comprou)
      ? baseTexto + '\n\n' + regraPrecoBlack() + '\n\n' + REGRA_EXPRESS_WHATSAPP + '\n\n' + REGRA_COMPRA_WHATSAPP + '\n\n' + linhaNome
      : REGRA_RESPONSAVEL + '\n\n' + baseTexto + '\n\n' + FINAL_REMINDER + '\n\n' + regraPrecoBlack() + '\n\n' + REGRA_EXPRESS_WHATSAPP + '\n\n' + REGRA_ASSINATURA_WHATSAPP + '\n\n' + REGRA_COMPRA_WHATSAPP + '\n\n' + linhaNome
    if (esconderPlanos && !vendedor) system = NEW_STUDENT_RULE + '\n\n' + system + '\n\n' + NEW_STUDENT_RULE
    const sitPlano = vendedor ? '' : situacaoPlanoAluno(temPlano, esconderPlanos)
    if (sitPlano) system = system + '\n\n' + sitPlano
    // Para a liberacao da Estrutura Express: o Junior so pede o e-mail se o sistema nao conhece a conta desta conversa
    const tipoFinal = tipoFinalConversa(temExpress, convId)
    system = system + '\n\n' + situacaoFinalConversa(tipoFinal, temExpress)
    // Horario de atendimento do WhatsApp (o mesmo do aviso automatico, configurado no painel): o Junior informa certo se perguntarem
    { const lh = await linhaHorarioAtendimento(admin, canal === 'recuperacao' ? 'recuperacao' : 'suporte'); if (lh) system = system + '\n\n' + lh }
    // Ultimos 10 minutos do SUPORTE (ordem do Breno, 15/12/2026): o Junior conduz para concluir e se despede. O aviso com a hora de volta o sistema junta.
    if (canal === 'suporte') {
      try {
        const agF = await estadoAgendaIA(admin)
        if (agF.agendaAtiva && agF.dentro && agF.minutosParaFechar !== null && agF.minutosParaFechar <= MIN_AVISO_NA_RESPOSTA) {
          system = system + '\n\n# O SUPORTE DE HOJE ESTA ENCERRANDO (fecha as ' + horaFalada(agF.fim) + ', faltam ' + agF.minutosParaFechar + ' minutos)\nConduza para concluir a conversa: resolva o que der agora, numa resposta curta e completa, e se despeca com carinho. Nao comece assunto novo nem passo a passo longo. Nao fale do horario nem do encerramento: o aviso com a hora em que o suporte volta o sistema junta sozinho no fim da sua mensagem.'
        }
      } catch (e) { /* so conforto */ }
    }
    if (!ehAluna && !recuperacaoBlack) system = REGRA_NAO_ALUNA + '\n\n' + system + '\n\n' + REGRA_NAO_ALUNA
    if (vendedor) system = system + '\n\n' + REGRA_PODE_SER_ALUNA + '\n\n' + linhaDesconto(descontoLiberado)
    { const lr = linhaReconhecida(reconhecida); if (lr) system = system + '\n\n' + lr }
    // Liberar cadastro e SO para aluno (quem ja pagou). Quem gerou Pix e nao pagou e lead: nunca recebe acesso nem liberacao.
    // Excecao (ordem do Breno, caso Matheus 09/12/2026): no numero de Recuperacao, quem mandou o print do erro de cadastro
    // ou fala que nao consegue criar conta/entrar tambem pode ter o cadastro liberado (o limite de 3 liberacoes por numero continua).
    const podeLiberarCadastro = ehAluna || conversaDeProblemaDeAcesso(linhas)
    if (podeLiberarCadastro) system = system + '\n\n' + REGRA_CADASTRO_WHATSAPP
    { const bc = blocoContasDoNumero(contasNumero); if (bc) system = system + '\n\n' + bc }
    if (ehAluna) system = system + '\n\n' + REGRA_PIX
    // Ficha do aluno (ordem do Breno, 15/12/2026): em que parte da jornada a pessoa esta, para conduzir ao proximo passo dela
    if (ehAluna && conv.profile_id) { const ficha = await fichaDoAluno(admin, conv.profile_id, { temExpress: temExpress }); if (ficha) system = system + '\n\n' + ficha }
    system = system + '\n\nEstrutura Express desta pessoa: ' + (temExpress === true ? 'JA TEM acesso liberado no sistema.' : temExpress === false ? 'o sistema NAO achou compra nem liberacao da Estrutura Express nesta conta.' : 'o sistema NAO sabe (conta nao identificada).')
    system = system + '\n\nConta identificada: ' + (conv.profile_id && entrou === false
      ? 'SIM. A conta dela JA ESTA CRIADA (o sistema criou), mas ela NUNCA ENTROU. PROIBIDO mandar criar conta ou fazer cadastro na plataforma. Se ela disser que nao recebeu, que ainda nao acessou, que nao sabe entrar ou pedir o link, responda so isto: "' + CONTA_PRONTA + '"'
      : conv.profile_id ? 'SIM (o sistema ja sabe quem e a pessoa; nao peca e-mail).' + (entrou ? ' Ela JA TEM conta e ja entrou: PROIBIDO mandar criar conta ou fazer cadastro na plataforma (para entrar e so clicar em "Entrar").' : '') : ehAluna ? 'NAO (peca o e-mail da plataforma antes de liberar).' : 'NAO, e ela ainda nao e aluna (nao peca e-mail para liberar nada; so pergunte o e-mail da compra se ela disser que ja comprou).')

    // Pagamento do plano no Pix: comprovante (foto/PDF) depois que a chave foi enviada. Quem confere e libera e o sistema (lib/juniorPix.ts), nao o modelo.
    {
      const rp = await processarPixDaConversa(admin, {
        convId, waId, perfilId: conv.profile_id || null,
        contasAtivas: contasNumero.filter(function(c) { return c.ativa }).map(function(c) { return { id: c.id, email: c.email } }),
        contasTodas: contasNumero.map(function(c) { return { id: c.id, email: c.email } }),
        linhas, partes, ultimaEntrada: ultimaIn, black: recuperacaoBlack,
      })
      // Imagem que nao e comprovante, ou Pix ja conferido: quem responde e o Junior, com o aviso do sistema
      if (rp && 'dicaJunior' in rp) system = system + '\n\n' + rp.dicaJunior
      else if (rp) {
        const [cvP, ultP] = await Promise.all([
          admin.from('wa_conversations').select('id, ia_ativa, ia_humano, connection_id').eq('id', convId).maybeSingle(),
          admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('direction', 'in').order('created_at', { ascending: false }).limit(1).maybeSingle(),
        ])
        if (!cvP.data || !((await modoIA(admin, cvP.data)) || (await modoIA(admin, cvP.data, new Date(Date.now() - 3 * 60000))))) return true
        if (!ultP.data || String((ultP.data as any).id) !== String(msgId)) return true
        return await enfileirar(rp.texto, rp.humano, false)
      }
    }

    // Disparo em massa: se a pessoa recebeu um disparo com instrucao do Breno nos ultimos 4 dias, o Junior sabe o motivo da conversa.
    // Quem NAO esta na lista do disparo segue a conversa normal.
    let instrucaoDisparo = ''
    let etapaDisparo: '' | 'abrir' | 'novidade' = ''
    let textoAbertura = ''
    let textoNovidade = ''
    let perfilDisparo: string | null = null
    try {
      const fim8 = String(waId).replace(/\D/g, '').slice(-8)
      const rc = fim8.length === 8 ? await admin.from('wa_broadcast_recipients').select('broadcast_id, sent_at, user_id').like('wa_id', '%' + fim8).in('status', ['sent', 'delivered', 'read']).order('sent_at', { ascending: false }).limit(1).maybeSingle() : { data: null }
      const r0: any = rc.data
      if (r0 && r0.sent_at && Date.now() - new Date(r0.sent_at).getTime() < 7 * 86400000) {
        const bc = await admin.from('wa_broadcasts').select('instrucao_ia, preview, segment').eq('id', r0.broadcast_id).maybeSingle()
        const b0: any = bc.data
        // Instrucao livre do Breno (formato { orientacao, link }): o Junior tira as duvidas da oferta e manda o link quando a pessoa quiser (vale 7 dias)
        let orient: { orientacao: string; link: string } | null = null
        try { const jo = b0 && b0.instrucao_ia ? JSON.parse(String(b0.instrucao_ia)) : null; if (jo && typeof jo.orientacao === 'string' && jo.orientacao.trim()) orient = { orientacao: jo.orientacao.trim(), link: String(jo.link || '').trim() } } catch (e) { /* outro formato */ }
        const recente = Date.now() - new Date(r0.sent_at).getTime() < 4 * 86400000
        if (b0 && b0.instrucao_ia && (orient || recente)) {
          let podeFalar = true
          perfilDisparo = conv.profile_id || r0.user_id || null
          if (perfilDisparo) {
            const pf = await admin.from('profiles').select('is_admin, email, created_at, subscription_status, plans(name)').eq('id', perfilDisparo).maybeSingle()
            const d: any = pf.data || {}
            const plano = Array.isArray(d.plans) ? (d.plans[0] && d.plans[0].name) : (d.plans && d.plans.name)
            if (statusAnuncios(!!d.is_admin, d.email, d.created_at, d.subscription_status, plano) === 'oculto') podeFalar = false
          }
          if (podeFalar && orient) {
            instrucaoDisparo = 'DISPARO QUE ESTA PESSOA RECEBEU (REGRA DO BRENO, PRIORIDADE MAXIMA): ela recebeu esta mensagem em massa e esta respondendo a ela: "' + String(b0.preview || '').replace(/\s+/g, ' ').slice(0, 900) + '"\nO QUE FAZER (ordem do Breno): ' + orient.orientacao + (orient.link ? '\nLINK DE PAGAMENTO DESTA OFERTA: ' + orient.link + '\nSo mande este link quando a pessoa disser que quer entrar ou pedir o link. Mande o endereco inteiro, sem colchetes. Se ela pedir para mandar outro dia, combine e nao mande agora.' : '')
          } else if (podeFalar) {
            // A instrucao tem dois passos: abertura (como ela esta indo) e novidade. Instrucao antiga (so um texto) = so a novidade.
            // Formatos: { passos: [...] } (lista de mensagens em ordem), { abertura, novidade } (antigo) ou texto simples (so a novidade)
            let passos: string[] = []
            const bruto = String(b0.instrucao_ia).trim()
            try {
              const j = JSON.parse(bruto)
              if (j && Array.isArray(j.passos)) passos = j.passos.map(function(x: any) { return String(x || '').trim() }).filter(Boolean)
              else if (j && typeof j === 'object') passos = [String(j.abertura || '').trim(), String(j.novidade || '').trim()].filter(Boolean)
            } catch (e) { passos = bruto ? [bruto] : [] }
            const abertura = passos.length > 1 ? passos[0] : ''
            let novidade = passos.length > 1 ? passos[passos.length - 1] : (passos[0] || '')
            const desdeODisparo = linhas.filter(function(m: any) { return new Date(m.created_at).getTime() >= new Date(r0.sent_at).getTime() - 5000 })
            const jaDisse = function(txt: string) { const k = chaveDisparo(txt); return !!k && desdeODisparo.some(function(m: any) { return m.direction === 'out' && m.type === 'text' && normalizarDisparo(String(m.body || '')).indexOf(k) >= 0 }) }
            // Proxima mensagem da lista que ainda nao foi mandada (a primeira so vale se a conversa nao estava rolando antes)
            let proxima = -1
            for (let k = 0; k < passos.length; k++) { if (!jaDisse(passos[k])) { proxima = k; break } }
            const jaContou = proxima < 0
            const jaAbriu = proxima !== 0 || passos.length === 1 // com uma mensagem so, ela e a novidade (vem depois do acolhimento)
            // Conversa que ja estava rolando ANTES do disparo: pula a abertura
            const antes = linhas.filter(function(m: any) { return m.type !== 'system' && new Date(m.created_at).getTime() >= new Date(r0.sent_at).getTime() - 12 * 3600000 && new Date(m.created_at).getTime() < new Date(r0.sent_at).getTime() }).length
            const emAndamento = antes > 0 && b0.segment !== 'teste' // o teste do formulario sempre mostra o passo a passo limpo
            const cabeca = 'DISPARO QUE ESTA PESSOA RECEBEU (REGRA DO BRENO, PRIORIDADE MAXIMA): ela recebeu uma mensagem em massa ("' + String(b0.preview || '').replace(/\s+/g, ' ').slice(0, 200) + '") e esta respondendo a ela. A resposta pode ser qualquer coisa (oi, estou, sim, quem e).\n'
            if (jaContou) {
              instrucaoDisparo = cabeca + 'Voce JA mandou todas as mensagens deste disparo nesta conversa; NAO repita nenhuma. Siga a conversa respondendo o que ela disse, com as regras de plano e integracao deste prompt (se ela nao sabia, explique com carinho; se nao tem plano, guie para o plano Pro; so mande o link do plano Pro depois que ela disser que quer; depois do pagamento, oriente a integrar o Facebook).' + (passos.length ? '\nMENSAGENS QUE VOCE JA MANDOU: ' + passos.join(' | ') : '')
            } else if (!jaAbriu && !emAndamento) {
              etapaDisparo = 'abrir'; textoAbertura = abertura
              instrucaoDisparo = cabeca + 'PASSO 1 DE ' + passos.length + ': sua PRIMEIRA resposta desta conversa deve ser EXATAMENTE a mensagem abaixo, sem mudar o sentido e sem acrescentar outro assunto, MESMO que a pessoa tenha escrito outra coisa. A proxima mensagem so vem DEPOIS que ela responder a esta.\nMENSAGEM EXATA: ' + abertura
            } else {
              let alvo = proxima
              if (alvo === 0 && passos.length > 1) { alvo = -1; for (let k = 1; k < passos.length; k++) { if (!jaDisse(passos[k])) { alvo = k; break } } }
              if (alvo < 0) alvo = passos.length - 1
              novidade = passos[alvo]
              etapaDisparo = 'novidade'; textoNovidade = novidade
              instrucaoDisparo = cabeca + 'PASSO ' + (alvo + 1) + ' DE ' + passos.length + ': agora que ela respondeu, acolha em UMA frase curta o que ela disse (sem fazer outra pergunta) e em seguida conte a novidade com estas palavras: ' + novidade + '\nSe ela vier com um problema (acesso, pagamento, duvida), resolva primeiro e coloque a novidade no fim.'
            }
          }
        }
      }
    } catch (e) { /* sem instrucao: segue normal */ }
    if (instrucaoDisparo && !recuperacaoBlack) system = system + '\n\n' + instrucaoDisparo
    // Desconto so na hora em que ela diz que nao vai dar; quem quer continuar paga R$ 297 (ordem do Breno, 23/12/2026, caso Eneas).
    // Quem esta respondendo a um disparo segue a oferta do disparo.
    const descontoSoAgora = vendedor && !instrucaoDisparo
    // A lista de frases nao reconheceu o que ela disse: a IA le se falta dinheiro agora (27/12/2026, caso Elica, lib/juniorLeituraDesconto.ts)
    if (descontoSoAgora && precisaLerDesconto(linhas, descontoLiberado)) guardarLeitura(linhas, await lerMomentoDoDesconto(linhas))
    const momentoDesconto = descontoSoAgora ? linhaMomentoDesconto(linhas, descontoLiberado) : ''
    if (momentoDesconto) system = system + '\n\n' + momentoDesconto

    // Anuncios (so aluna com conta ligada): pergunta da integracao com o Facebook e, com plano + integracao, le as campanhas reais dela
    if (ehAluna && (conv.profile_id || perfilDisparo)) {
      const falasIn = linhas.filter(function(m: any) { return m.direction === 'in' }).slice(-3).map(function(m: any) { return String(m.body || '') })
      const blocoAn = await blocoAnunciosDoAluno(admin, conv.profile_id || perfilDisparo, null, falasIn, !!instrucaoDisparo)
      if (blocoAn) system = system + '\n\n' + blocoAn
    }

    // Eventos reais da pessoa (Hubla e plataforma): o Junior entende o momento dela antes de responder
    const blocoEventos = await eventosDaPessoa(admin, { waId, profileId: conv.profile_id || null })
    if (blocoEventos) system = system + '\n\n' + blocoEventos

    // O fluxo passou a conversa para o Junior e ele ainda nao respondeu depois disso: continua sem cumprimentar
    {
      let iMarca = -1
      for (let i = linhas.length - 1; i >= 0; i--) { if (linhas[i].type === 'system' && String(linhas[i].body || '') === MARCA_FLUXO_IA) { iMarca = i; break } }
      if (iMarca >= 0 && !linhas.slice(iMarca + 1).some(function(m) { return m.direction === 'out' && m.type !== 'system' })) system = system + '\n\n' + REGRA_SEM_SAUDACAO
    }
    if (aposCompra) system = system + '\n\n' + regraAposCompra(aposCompra)
    // Ja falamos com a pessoa hoje (equipe ou Junior): nada de nova saudacao
    if (jaFalouHoje(linhas)) system = system + '\n\n# JA CONVERSAMOS HOJE\nA equipe ou voce ja mandou mensagem para esta pessoa HOJE. NAO cumprimente de novo (nada de "Bom dia", "Boa tarde", "Oi", "A paz do Senhor"). Responda direto ao que ela disse.'

    // Video "App" (resposta rapida salva no canal de recuperacao): so uma vez por conversa
    const jaVideo = linhas.some(function(m) { return m.direction === 'out' && m.type === 'video' })
    system = system + '\n\nVideo do app: ' + (canal !== 'recuperacao' ? 'nao se aplica a este canal (nao use a marca ' + MARCA_VIDEO + ').' : jaVideo ? 'JA foi enviado nesta conversa (nao use a marca ' + MARCA_VIDEO + ' de novo; se ela quiser ver de novo, diga que o video esta logo acima na conversa).' : 'ainda NAO foi enviado nesta conversa.')

    // Prints das telas da plataforma (so para aluna)
    const printsJa = printsJaEnviados(linhas)
    const hostInfo = await carregarHostinger(admin)
    if (ehAluna) system = system + '\n\n' + regraDePrints(printsJa)
    else if (canal === 'recuperacao') system = system + '\n\n' + regraExplicacaoLead(printsJa)
    if (!vendedor) system = system + '\n\n' + blocoHostinger(hostInfo) // o vendedor nao fala de Hostinger

    system = system + '\n\n' + REGRA_ESTILO_HUMANO
    if (recuperacaoBlack) system = REGRA_BLACK_RECUPERACAO + '\n\n' + system + '\n\n' + REGRA_BLACK_RECUPERACAO
    // Espelhamento: fala do jeito da pessoa (tom, palavras, tamanho, emojis)
    { const perfil = blocoPerfilPessoa(linhas); if (perfil) system = system + '\n\n' + perfil }
    if (!recuperacaoBlack) system = system + '\n\n' + REGRA_CONFERIR_ANTES + '\n\n' + regraGarantia(ehAluna)

    // Junior responde com a OpenAI (gpt-4o-mini); se ela falhar, o Claude Haiku responde de reserva (lib/iaJunior.ts)
    const inicioIA = Date.now()
    const chamarModelo = async function(sys: string, temp: number, modelo?: string) {
      const rj = await responderJunior({ system: sys, msgs, maxTokens: 700, variar: temp > 0.4, timeoutMs: modelo ? 30000 : 22000, modelo })
      return { ok: rj.ok, status: rj.status, j: { error: rj.via + ' ' + rj.motivo }, texto: rj.texto }
    }
    const r1 = await chamarModelo(system, 0.2)
    const resp = { ok: r1.ok, status: r1.status }
    const j: any = r1.j
    let texto = r1.texto
    // Recuperacao da Black: "espera ai que vou tentar conseguir esse valor" agora e "consegui! (chave Pix)" 3 minutos depois (ordem do Breno)
    let blackDepois: string | null = null
    if (texto && texto.indexOf(MARCA_ESPERA) >= 0) {
      const pedacos = texto.split(MARCA_ESPERA)
      const resto = pedacos.slice(1).join(' ').trim()
      texto = pedacos[0].trim()
      if (recuperacaoBlack && resto) blackDepois = prepararRespostaPix(resto, true)
      if (!texto && blackDepois) { texto = blackDepois; blackDepois = null }
    }
    if (!resp.ok || !texto) { await avisarFalha(admin, convId, 'IA sem resposta ' + resp.status + ' ' + JSON.stringify(j?.error || '')); return true }

    // GARANTIA (ordem do Breno, 01/01/2027, lib/juniorGarantia.ts): so se a pessoa perguntar, e sao 30 dias. Texto pronto do Breno (disparo) nao muda.
    const garantia = function(t: string): string { return recuperacaoBlack || etapaDisparo ? t : acertarGarantia(t, falasSemResposta(linhas), falasRecentesDaPessoa(linhas)) }
    texto = garantia(texto)

    // FISCAL (ordem do Breno, 22/12/2026, lib/juniorRevisor.ts): confere o rascunho com a conversa antes de seguir. Reprovou, o Junior escreve
    // de novo sabendo o erro (no maximo 2 vezes). Se o fiscal estiver fora do ar, a resposta segue: ele nunca deixa a pessoa sem resposta.
    const pediuReembolso = pessoaFalouDeReembolso(falasRecentesDaPessoa(linhas))
    // "Crie a sua conta" para quem ja tem conta (caso Alexandre, 23/12/2026): quem nunca entrou recebe a resposta do sistema (mais abaixo);
    // quem ja entrou, o Junior escreve de novo. Se ela fala da conta de outra pessoa, nao mexe.
    const contaErrada = function(t: string): boolean { return !!conv.profile_id && !etapaDisparo && mandaCriarConta(t) && !(entrou !== false && falaDeOutraPessoa(falasRecentesDaPessoa(linhas))) }
    let iaCriarConta = false
    let falasF: FalaRevisor[] = []
    let situacaoF = ''
    if (!recuperacaoBlack && !etapaDisparo) {
      falasF = linhas.filter(function(m: any) { return m.type !== 'system' && !String(m.body || '').startsWith('Olá! 👋 Nosso atendimento') }).slice(-30).map(function(m: any) {
        const corpoF = m.type === 'audio' ? '[áudio] ' + String(m.body || '') : (rotuloTipo(String(m.type || '')) + ' ' + String(m.body || '')).trim()
        return { quem: m.direction === 'in' ? 'PESSOA' : m.type === 'template' ? 'SISTEMA' : m.sent_by ? 'EQUIPE' : 'JUNIOR', texto: corpoF, em: m.created_at }
      })
      situacaoF = (nome ? 'Nome dela: ' + nome.split(/\s+/).slice(0, 2).join(' ') + '. ' : '') + (ehAluna ? 'ja e aluna da mentoria' + (entrou === false ? ', a conta dela na plataforma ja esta criada mas ela nunca entrou' : entrou ? ', ja tem conta na plataforma e ja entrou nela' : '') + (temPlano ? ', com plano de IA ativo' : esconderPlanos ? ', sem plano de IA (o Junior NAO pode contar que existem planos: ele diz que novos recursos serao liberados em breve, e isso esta certo)' : ', sem plano de IA ativo') + (temExpress === true ? ', tem a Estrutura Express' : '') : 'o sistema nao achou compra nem conta neste numero (pode ser alguem que ainda nao comprou, ou aluna em outro numero)') + '. Agora: ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + '.' + (instrucaoDisparo ? ' Ela recebeu uma oferta em massa do Breno; falar dessa oferta e do link dela esta certo.' : '')
      for (let volta = 0; volta < 3 && Date.now() - inicioIA < 50000; volta++) {
        let correcao = ''
        if (reembolsoNaResposta(texto, !ehAluna) === 'pedido') {
          if (pediuReembolso) break // pedido de verdade: vai para o Breno (logo abaixo)
          correcao = INSTRUCAO_SEM_REEMBOLSO
        } else if (contaErrada(texto)) {
          if (entrou === false || volta === 2) { iaCriarConta = true; break }
          correcao = INSTRUCAO_JA_TEM_CONTA
        } else {
          if (levaChavePix(texto) && !prometePagarPessoa(texto)) break
          if (texto.indexOf(PEDIDO_EMAIL_SENHA) >= 0) break // texto do sistema: o e-mail que ela responder e conferido (lib/juniorSenha.ts)
          const bolinha = confereBolinhaProdutor(texto, falasF, partes.length > 0) // "Meus Cursos" da Cakto/Kiwify (regra 51)
          if (bolinha === 'certo') break
          const rev = bolinha === 'errado' ? REVISAO_BOLINHA_ERRADA : await revisarResposta({ falas: falasF, rascunho: texto, situacao: situacaoF, imagens: partes })
          if (rev.aprovado) break
          console.log('[wa-ia] fiscal reprovou:', rev.erro, convId)
          const marca = marcaDaCorrecao(rev, volta)
          if (marca && (marca !== MARCA_REEMBOLSO || pediuReembolso)) { texto = marca; break }
          if (volta === 2) { if (ERRO_GRAVE.test(rev.erro)) texto = MARCA_HUMANO; break } // reescreveu duas vezes e continua errado
          correcao = instrucaoDeCorrecao(texto, rev)
        }
        const rN = await chamarModelo(system + '\n\n' + correcao, 0.2, MODELO_CORRETOR)
        const tN = rN.ok && rN.texto ? rN.texto.split(MARCA_ESPERA).join(' ').trim() : ''
        if (!tN) break
        texto = garantia(tN)
      }
    }

    // TRAVOU (ordem do Breno, 29/12/2026, caso Edmilson, lib/juniorResolver.ts): antes saia "Anotei o seu pedido aqui" e o assistente se
    // desligava na conversa. Agora ele volta na conversa e na base e escreve uma saida de verdade, e continua ligado.
    // So vai para o Breno o que depende dele (premio, grupo VIP, conferir pagamento, oferta sem link).
    let travou = false
    const pedidoResolver = function(): PedidoResolver {
      return {
        gerar: async function(instrucao, modelo) { const g = await chamarModelo(system + '\n\n' + instrucao, 0.2, modelo); return g.ok && g.texto ? g.texto.split(MARCA_ESPERA).join(' ').trim() : '' },
        arrumar: function(t) { return garantia(limparRespostaChat(t)) },
        serve: function(t) {
          if (!ehAluna && /mcpia\.site|criar\s+conta|esqueci\s+minha\s+senha/i.test(t)) return false
          if (falaDeDesconto(t) && !(vendedor && descontoPermitido(linhas, descontoLiberado, descontoSoAgora))) return false
          if (esconderPlanos && /\b(starter|premium|plano\s+(pro|de\s+ia|mensal)|assinatura)\b/i.test(t)) return false
          return !contaErrada(t)
        },
        falas: falasF, situacao: situacaoF, imagens: partes, limite: inicioIA + 80000,
        anteriores: linhas.filter(function(m: any) { return m.direction === 'out' && m.type !== 'system' && String(m.body || '').trim() }).map(function(m: any) { return String(m.body || '') }),
      }
    }
    // Para os pontos em que a resposta sumiria (repetida ou so com frase proibida): '' = nao deu
    const outraSaida = async function(): Promise<string> {
      if (travou || !falasF.length) return ''
      travou = true
      return await resolverDeVerdade(pedidoResolver())
    }
    if (falasF.length && (texto.indexOf(MARCA_HUMANO) >= 0 || dizQueAnotou(texto))) {
      const d = await destravar(texto, pedidoResolver())
      if (d.travou) { travou = true; console.log('[wa-ia] travou, procurou outra saida' + (d.falhou ? ' (nao achou)' : ''), convId) }
      if (!d.texto) { await avisarFalha(admin, convId, 'travou e nao achou saida'); return true }
      texto = d.texto + (d.humano ? ' ' + MARCA_HUMANO : '')
    }

    // A pessoa mandou algo de verdade (pergunta, texto maior, audio, print)? Se a resposta acabar nao saindo, fica o aviso para a equipe
    const corpoUltIn = String((ultimaIn as any).body || '').trim()
    const mensagemComConteudo = (ultimaIn as any).type !== 'text' || corpoUltIn.length > 12 || corpoUltIn.indexOf('?') >= 0

    // Voltou outro dia e so cumprimentou ("Boa tarde Breno"): cumprimentar de volta nao e repeticao (antes ela ficava sem resposta)
    const novasDela: string[] = []
    for (let k = linhas.length - 1; k >= 0; k--) { if (linhas[k].direction === 'out' && linhas[k].type !== 'system') break; if (linhas[k].direction === 'in') novasDela.push(String(linhas[k].body || '')) }
    const soCumprimentou = novasDela.length > 0 && novasDela.every(function(t) { return /^\s*(oi+|ol[aá]|opa|bom\s+dia|boa\s+(tarde|noite)|e\s+a[ií]|(a\s+)?paz(\s+d[oe]\s+senhor)?(\s+jesus)?(\s+cristo)?|tudo\s+bem)\b[^?\n]{0,30}\??\s*$/i.test(t) && t.length <= 60 })
    const valeParaRepeticao = function(m: any): boolean { return !soCumprimentou || Date.now() - new Date(m.created_at).getTime() < 3 * 3600000 }

    // Anti-repeticao: nao manda de novo o que ja foi dito na conversa (ex.: a mesma oferta de desconto duas vezes)
    {
      const anteriores = linhas.filter(function(m) { return m.direction === 'out' && m.type === 'text' && String(m.body || '').trim() && valeParaRepeticao(m) && !String(m.body || '').startsWith('Olá! 👋 Nosso atendimento') }).map(function(m) { return String(m.body || '') })
      let rep = tirarRepetido(texto, anteriores)
      if (rep.todoRepetido) {
        const extra = system + '\n\nATENCAO (PRIORIDADE MAXIMA): a sua resposta ficou igual a uma mensagem que voce JA mandou nesta conversa. NAO repita. Releia a ULTIMA mensagem da pessoa e responda especificamente a ela, com outras palavras. Se ela contou um problema (doenca, cirurgia, sem dinheiro, sem condicoes), acolha em uma frase curta e humana (desejando melhoras, por exemplo) e diga que quando ela puder e so chamar, sem insistir em oferta ou desconto.'
        const r2 = await chamarModelo(extra, 0.7)
        if (r2.ok && r2.texto) { texto = r2.texto.split(MARCA_ESPERA).join(' ').trim(); rep = tirarRepetido(texto, anteriores) }
        if (rep.todoRepetido && mensagemComConteudo) { const s = await outraSaida(); if (s) { texto = s; rep = tirarRepetido(texto, anteriores) } }
        if (rep.todoRepetido) { console.error('[wa-ia] resposta repetida, nao enviada', convId); if (mensagemComConteudo) await avisarFalha(admin, convId, 'resposta repetida'); return true }
      }
      if (rep.repetiu && rep.texto) texto = rep.texto
    }

    // Desconto fora da regra (ordem do Breno, 15/12/2026): no numero de Recuperacao o desconto de R$ 197 so existe para quem gerou Pix ou
    // teve o cartao recusado E falou de falta de dinheiro. Se o modelo ofereceu mesmo assim, ele escreve a resposta de novo, sem o desconto
    // (antes a trava so apagava o trecho e mandava uma frase pronta, que se repetia e deixava a pessoa sem resposta).
    if (vendedor && falaDeDesconto(texto) && !descontoPermitido(linhas, descontoLiberado, descontoSoAgora)) {
      const extra = system + (descontoSoAgora && querPagarAgora(linhas) === 'agora' ? '\n\nELA QUER CONTINUAR A COMPRA: mande o link normal, ' + LINK_PAGAMENTO + ', com o valor de R$ 297.' : '') + '\n\nATENCAO (PRIORIDADE MAXIMA): NAO fale de desconto, de R$ 197 nem de outro valor que nao seja o normal da mentoria (R$ 297). Esta pessoa NAO pode receber desconto agora. Responda direto a ULTIMA mensagem dela, com carinho, em 1 ou 2 frases curtas. Se ela disse que nao tem dinheiro ou que vai deixar para depois, acolha e diga que quando ela puder e so chamar aqui, sem insistir. Nao repita pergunta que ja foi feita na conversa (se ja perguntaram se ficou duvida, nao pergunte de novo) e nao pergunte de novo o que ela ja contou (se ela disse que o saldo nao deu ou que faltou dinheiro, nao pergunte se ela teve problema com o pagamento).'
      const r3 = await chamarModelo(extra, 0.5)
      const t3 = r3.ok && r3.texto ? r3.texto.split(MARCA_ESPERA).join(' ').trim() : ''
      if (t3 && !falaDeDesconto(t3)) texto = t3
    }

    // REEMBOLSO na resposta (ordem do Breno): o Junior nunca fala de reembolso.
    //  - usou a marca [[REEMBOLSO]] ou ia cuidar de um pedido (anotar, perguntar o motivo, encaminhar...): nao responde e a conversa vai para o Breno;
    //  - falou de reembolso/garantia por conta propria (para aluna; lead pode ouvir da garantia): so essas frases saem.
    {
      texto = garantia(texto)
      let rr = reembolsoNaResposta(texto, !ehAluna)
      // Ninguem falou de reembolso, compra em dobro nem cancelamento: as mensagens de reembolso NAO saem; so tira essas frases da resposta
      if (rr === 'pedido' && !pediuReembolso && !recuperacaoBlack) { console.error('[wa-ia] reembolso sem pedido da pessoa: barrado', convId); texto = texto.split(MARCA_REEMBOLSO).join('').trim(); rr = 'citou' }
      if (rr === 'pedido') { await passarPedidoParaBreno(admin, convId, motivoNaResposta(texto)); return true }
      if (rr === 'citou') {
        console.error('[wa-ia] resposta falava de reembolso: frases tiradas', convId)
        texto = tirarFrasesDeReembolso(texto)
        if (texto.replace(/\[\[[^\]]*\]\]/g, '').trim().length < 15) { await avisarFalha(admin, convId, 'resposta falava de reembolso'); return true }
      }
    }

    // Sem markdown no WhatsApp: tira ** e __ que a IA as vezes coloca
    // Print de tela: so para aluna, no maximo um, e nunca repetido na conversa
    let printSlug: string | null = null
    {
      const escolhidos: string[] = []
      const reTodas = new RegExp(MARCA_PRINT_RE.source, 'gi')
      let mm: RegExpExecArray | null
      while ((mm = reTodas.exec(texto)) !== null) {
        const pt = printPorSlug(mm[1])
        if (!pt || printsJa.indexOf(pt.slug) >= 0 || escolhidos.indexOf(pt.slug) >= 0) continue
        if (ehAluna ? !pt.soLead && escolhidos.length < 1 : canal === 'recuperacao' && PRINTS_LEAD.indexOf(pt.slug) >= 0) escolhidos.push(pt.slug)
      }
      if (escolhidos.length) printSlug = escolhidos.join(',')
      texto = texto.replace(new RegExp(MARCA_PRINT_RE.source, 'gi'), '').trim()
    }
    // Tira o jeito de IA ("Fico feliz em saber...", "Perfeito!", "Qualquer duvida...")
    {
      const jaPerguntou = linhas.some(function(m) { return m.direction === 'out' && m.type !== 'system' && /(como\s+(est[aã]o|est[aá]|vai)\s+(indo\s+)?(as\s+aulas|a\s+plataforma)|conseguiu\s+acessar|est[aá]\s+indo\s+(l[aá]\s+)?na\s+plataforma)/i.test(String(m.body || '')) })
      texto = humanizarResposta(texto, { jaFalou: jaFalou, jaPerguntouDasAulas: jaPerguntou })
      // O Junior entende audio (o sistema transcreve): nunca diz que nao ouve
      texto = texto.replace(/N[aã]o consigo ouvir [aá]udios?,?\s*(mas|por[eé]m)?\s*(posso|consigo)?[^.!?\n]*[.!?]?\s*/gi, 'Consigo ouvir sim! ').replace(/N[aã]o (consigo|posso) (ouvir|escutar)[^.!?\n]*[.!?]?\s*/gi, 'Consigo ouvir sim! ')
    }
    texto = linkClicavel(tirarLinkMarkdown(semTitulos(texto).replace(/\*\*/g, '').replace(/__/g, '')))
    // Trava: no maximo 3 passos por mensagem (regra 27). soUmPasso corta a lista depois do passo 3:
    // as marcas de acao (que a IA escreve no fim) saem antes e voltam depois, para nao se perderem
    {
      const RE_ACAO = /\[\[(?:HUMANO|FIM|JA_COMPROU|VIDEO_APP|LIBERAR_CADASTRO|CONSULTAR_COMPRA|VERIFICAR_ASSINATURA|LIBERAR_EXPRESS)[^\]]*\]\]/gi
      const marcas = texto.match(RE_ACAO) || []
      const corpo = soUmPasso(semLinkHostinger(texto.replace(RE_ACAO, ' ').replace(/[ \t]{2,}/g, ' ').trim(), hostInfo.link))
      texto = marcas.length ? (corpo + ' ' + marcas.join(' ')).trim() : corpo
    }
    let passaParaHumano = texto.indexOf(MARCA_HUMANO) >= 0
    // Premio ou dinheiro para a pessoa (caso Romario, 19/12/2026): o Junior nao paga nem promete; o Breno responde
    if (!recuperacaoBlack && (prometePagarPessoa(texto) || (passaParaHumano && /pr[eê]mio/i.test(novasDela.join(' '))))) { texto = RESPOSTA_PREMIO; passaParaHumano = true }
    // Nome para os textos fixos (nunca "voce" no lugar do nome)
    const nomeV = primeiro && primeiro !== 'voce' ? ', ' + primeiro : ''
    // Trava (ordem do Breno): "cancelamento" sem dizer do que -> pergunta primeiro se e do plano ou da mentoria, e espera.
    // So passa quando a pessoa ainda nao disse do que e (plano, assinatura, mentoria, reembolso...) e o Junior ainda nao perguntou.
    {
      let iUltOut = -1
      for (let k = linhas.length - 1; k >= 0; k--) { if (linhas[k].direction === 'out' && linhas[k].type !== 'system') { iUltOut = k; break } }
      const novas = linhas.slice(iUltOut + 1).filter(function(m: any) { return m.direction === 'in' }).map(function(m: any) { return String(m.body || '') }).join(' \n ')
      const recentes = linhas.filter(function(m: any) { return m.direction === 'in' }).slice(-6).map(function(m: any) { return String(m.body || '') }).join(' \n ')
      const falouCancel = /cancel/i.test(novas)
      const deixouClaro = /\b(plano|assinatura|mensalidade|mensal|starter|premium|mentoria|reembols|estorn|devolu|curso|estrutura\s+express|cart[aã]o)/i.test(recentes)
      const jaPerguntou = linhas.some(function(m: any) { return m.direction === 'out' && /cancelamento\s+de\s+qu/i.test(String(m.body || '')) })
      if (falouCancel && !deixouClaro && !jaPerguntou) {
        texto = esconderPlanos
          ? 'Cancelamento de quê' + (primeiro && primeiro !== 'voce' ? ', ' + primeiro : '') + '? Me conta o que aconteceu?'
          : 'Cancelamento de quê' + (primeiro && primeiro !== 'voce' ? ', ' + primeiro : '') + '? Do plano mensal da plataforma ou da mentoria Cristão Próspero?'
        passaParaHumano = false
      }
    }
    const jaComprou = texto.indexOf(MARCA_COMPROU) >= 0
    const querVideo = texto.indexOf(MARCA_VIDEO) >= 0 && canal === 'recuperacao' && !jaVideo
    texto = texto.split(MARCA_COMPROU).join('').split(MARCA_VIDEO).join('').split(MARCA_HUMANO).join('').trim()
    if (!texto && passaParaHumano) texto = BRENO_CONFERE
    // Trava dura: quem nao e aluna nunca recebe link da plataforma nem "criar conta"/"esqueci minha senha" (vai para a equipe)
    if (!ehAluna && !jaComprou && /mcpia\.site|criar\s+conta|esqueci\s+minha\s+senha|\bsenha\b.*\be-?mail\b|acess(ar|e)\s+o\s+site|dentro\s+da\s+plataforma|mesmo\s+e-?mail/i.test(texto)) {
      console.error('[wa-ia] bloqueado: link/acesso de aluno para quem nao e aluna', convId)
      const msgIn = String((ultimaIn as any).body || '')
      if (/(consig|conseg|acess|entrar|entra[rn]|login|logar|senha|plataforma|site)/i.test(msgIn) && !/(comprei|paguei|ja comprei|já comprei)/i.test(msgIn)) {
        texto = 'Oi! Você já comprou a mentoria? Se sim, me conta que eu te ajudo a entrar.'
      } else {
        texto = 'Me conta, com suas palavras, o que você precisa' + nomeV + '?'
      }
    }
    // Trava (ordem do Breno, 14/12/2026): nada de "Boa sorte!" (soava como se o Junior largasse a pessoa sozinha)
    {
      const fr = texto.split(/(?<=[.!?])\s+|\n+/).filter(function(f) { return f.trim() })
      const sem = fr.filter(function(f) { return !/^\s*boa\s+sorte\b/i.test(f) })
      if (sem.length < fr.length) texto = sem.length ? sem.join('\n\n').trim() : 'Deus abençoe! 🙏'
    }
    // Trava: se mesmo assim mandar a pessoa "chamar o suporte", tira a frase e passa para a equipe
    {
      const frases = texto.split(/(?<=[.!?])\s+|\n+/)
      // Ordem do Breno (14/12/2026): tambem nunca mandar para o suporte da Cakto/Kiwify/Kaiross nem dizer "Boa sorte!"
      const ruim = /(whatsapp\s+de\s+suporte|chama(r)?\s+(o\s+)?suporte|fale\s+com\s+o\s+suporte|entre\s+em\s+contato\s+com\s+o\s+suporte|suporte\s+pelo\s+menu|suporte\s+d[ao]\s+(cakto|kiwify|kaiross|hubla)|contato\s+com\s+a\s+(cakto|kiwify|kaiross))/i
      let boas = frases.filter(function(f) { return f.trim() && !ruim.test(f) })
      if (boas.length < frases.filter(function(f) { return f.trim() }).length) {
        // So tira a frase que manda a pessoa para o suporte; o Junior continua responsavel pela conversa.
        // A frase que sobrou apontando para eles ("Eles poderao te ajudar...") sai junto.
        boas = boas.filter(function(f) { return !FRASE_SOLTA_DEPOIS_DO_SUPORTE.test(f.trim()) })
        texto = boas.join('\n\n').trim()
        if (texto && texto.length < 80 && !/\?|\[\[/.test(texto)) texto = texto + '\n\n' + CONTINUAR_DEPOIS_DO_SUPORTE
        if (!texto) texto = 'Vamos resolver isso juntos' + nomeV + '. Me conta, com suas palavras, o que aparece na sua tela agora?'
      }
    }
    // Trava (caso Leuziane, 15/12/2026): afiliado nunca e mandado "Adicionar Produto" (isso e virar produtor)
    if (temExpress !== true && !recuperacaoBlack && !conversaDaExpress(linhas) && !conversaDeProdutor(linhas)) texto = corrigirAfiliadoAdicionarProduto(texto)
    // Trava: o Junior e o responsavel, entao nao pode dizer que "um atendente / a equipe vai ajudar". Tira so a frase (a marca interna continua avisando o Breno em silencio).
    {
      const promete = /confirma[cç][aã]o\s+do\s+cancelamento|(registrar|registrei|anotar|anotei|processar)\s+(o\s+)?(seu\s+)?pedido\s+de\s+(cancelamento|reembolso)|seja\s+processad|vou\s+(cancelar|processar|garantir)|cancelamento\s+(foi|est[aá]|ser[aá])\s+(feito|realizado|processado|confirmado)|(chegar[aá]|vai\s+chegar|chega)\s+em\s+at[eé]\s+\d+\s*h|em\s+at[eé]\s+(24|48|72)\s*horas|(um|o|nosso)\s+atendente|(a\s+)?equipe\s+(da\s+equipe\s+)?(vai|ira|irá|vem|entra|continua|continuar[aá]|te\s+ajud|verific|confer|libera|assum)|vou\s+(pedir|passar|encaminhar|chamar)\b.{0,40}(atendente|equipe)|vou\s+(verificar|conferir)\s+(a\s+sua|o\s+seu|sua|seu)\s+(conta|cadastro|acesso)|um\s+momento,?\s+por\s+favor|aguard[ae]\s+(s[oó]\s+)?(um\s+)?(momento|instante|pouco|pouquinho)|j[aá]\s+(te\s+)?(retorno|volto|respondo)|assim\s+que\s+(eu\s+)?(tiver|souber)\s+(uma\s+)?(resposta|novidade|retorno)|(vou|preciso|posso)\s+(registrar|anotar)\s+(o\s+|a\s+)?(seu\s+|sua\s+)?(pedido|caso|solicita)|vou\s+verificar\s+(a\s+possibilidade|isso|com\s+a\s+equipe|o\s+status|internamente|e\s+te\s+)|^\s*(s[oó]\s+)?um\s+(momento|momentinho|instante|minutinho|minuto)\b|vou\s+(te\s+)?(ajudar\s+a\s+)?resolver\s+isso/i
      const fr = texto.split(/(?<=[.!?])\s+|\n+/).filter(function(f) { return f.trim() })
      const ok = fr.filter(function(f) { return !promete.test(f) })
      if (ok.length < fr.length) {
        texto = ok.join('\n\n').trim()
        if (!texto) texto = passaParaHumano ? BRENO_CONFERE : (await outraSaida()) || perguntaDeSeguranca(pedidoResolver().anteriores) || 'Me conta um pouquinho melhor o que você precisa' + nomeV + '? Se puder, manda um print da tela.'
      }
    }
    // Trava do disparo (ordem do Breno): passo 1 = so a abertura; passo 2 = a resposta SEMPRE leva a novidade
    if (etapaDisparo === 'abrir' && textoAbertura && normalizarDisparo(texto).indexOf(chaveDisparo(textoAbertura)) < 0) {
      texto = textoAbertura.split('{nome}').join(primeiro || '').replace(/\s+([,!?])/g, '$1')
    } else if (etapaDisparo === 'novidade' && textoNovidade && normalizarDisparo(texto).indexOf(chaveDisparo(textoNovidade)) < 0) {
      const dela = String((ultimaIn as any).body || '')
      const resposta = dela.length <= 60 && dela.indexOf('?') < 0 && !/(acess|erro|problema|n[aã]o consigo|senha|pagamento|reembolso)/i.test(dela)
      const nov = textoNovidade.split('{nome}').join(primeiro || '')
      if (resposta) {
        // Resposta curta: uma frase de acolhimento (a do Junior, se for curta e sem pergunta/link; senao uma neutra) e depois a novidade
        const modelo = texto.trim()
        const acolhe = modelo && modelo.length <= 180 && modelo.indexOf('?') < 0 && !/https?:|mcpia|aplicativo|baix/i.test(modelo) ? modelo : 'Entendi, obrigado por me contar 🙏'
        texto = acolhe + '\n\n' + nov
      } else {
        texto = (texto.trim() + '\n\n' + nov).trim()
      }
    }
    // Trava: o Junior nunca diz que nao consegue ver o sistema quando as contas do numero ja foram conferidas
    if (contasNumero.length > 0 && /n[aã]o\s+(consigo|tenho\s+acesso).{0,60}(sistema|conta|verificar|informa)/i.test(texto) && !pediuVerificarAssinatura(texto) && !pediuLiberarCadastro(texto)) {
      texto = resumoContasDoNumero(contasNumero)
    }
    // Trava do desconto (ordem do Breno, 15/12/2026, veja lib/juniorDesconto.ts): no vendedor, o desconto so aparece para quem gerou Pix ou
    // teve o cartao recusado E falou de falta de dinheiro; o link sai depois do sim a pergunta do desconto. Para aluna, como antes.
    {
      const tinhaTexto = !!texto.trim()
      texto = barrarDescontoSemPedido(texto, linhas, vendedor ? descontoLiberado : true, descontoSoAgora)
      // A resposta era so o desconto e as frases neutras ja foram usadas: nao manda nada repetido, mas a equipe fica sabendo
      if (tinhaTexto && !texto.trim()) { if (mensagemComConteudo) await avisarFalha(admin, convId, 'desconto fora da regra'); return true }
    }
    // Pergunta do desconto NA HORA (caso Josiel, 16/12/2026, veja perguntaDescontoNaHora em lib/juniorDesconto.ts): quem gerou Pix ou teve o
    // cartao recusado e acabou de dizer que faltou dinheiro recebe a pergunta do desconto agora (antes o Junior perguntava de novo se ela teve
    // problema com o pagamento ou se ficou duvida). Nao mexe em conversa de disparo, video do app, "ja comprei" ou que vai para a equipe.
    if (vendedor && !passaParaHumano && !jaComprou && !querVideo && !instrucaoDisparo) texto = linkNaHora(perguntaDescontoNaHora(texto, linhas, descontoLiberado), linhas)
    texto = decidirDesconto(texto, linhas, primeiro)
    if (jaFalouHoje(linhas)) texto = semSaudacao(texto)
    if (!texto.trim()) return true // frase de saida ja foi enviada antes: fica calado, nunca repete
    // Cupom da Estrutura Express (roteiro do Breno): avisa que vai mandar o link, e o link sai 1 minuto depois (veja lib/juniorCupomExpress.ts)
    let cupomDepois: string | null = null
    if (ehAluna && !passaParaHumano) { const dc = decidirCupomExpress(texto, linhas, primeiro); texto = dc.texto; cupomDepois = dc.depois }
    // Fim da conversa: a unica pergunta final e a da Estrutura Express (uma vez por conversa, so para quem nao tem a Express)
    let acabou = texto.indexOf(MARCA_FIM) >= 0
    texto = texto.split(MARCA_FIM).join('').trim()
    // O modelo quase nunca lembra de escrever a marca de fim. Entao o sistema tambem reconhece sozinho: a pessoa so agradeceu/confirmou/se despediu
    // e a resposta e uma despedida (sem pergunta). Ai a pergunta final da Estrutura Express entra do mesmo jeito.
    if (!acabou && !passaParaHumano && texto && texto.indexOf('?') < 0) {
      const corpoIn = String((ultimaIn as any).body || '').trim()
      const soAgradeceu = (ultimaIn as any).type === 'text' && corpoIn.length > 0 && corpoIn.length <= 45 && /^(?:\s|[^a-zA-Z0-9\u00C0-\u017F]|muito|obrigad[oa]s?|obg|brigad[oa]|valeu|vlw|ok|okay|certo|combinado|beleza|blz|show|perfeito|[oó]timo|am[eé]m|deus|te|aben[cç]o[ae]|t[aá]|bom|entendi|entendido|fechado|consegui|deu|certinho|certo|tchau|at[eé]|mais|logo|gra[cç]as|a|voc[eê]|pela|ajuda|tamb[eé]m|igualmente|para|voc[eê]s|paz|do|senhor)+$/i.test(corpoIn)
      const ehDespedida = /dispo[sz]i[cç][aã]o|qualquer\s+d[uú]vida|aben[cç]oe|bons\s+estudos|boa\s+sorte|at[eé]\s+mais|[eé]\s+s[oó]\s+(me\s+)?chamar|comecar a estudar|começar a estudar/i.test(texto)
      if (soAgradeceu && (ehDespedida || texto.length <= 160)) acabou = true
    }
    // So alunas que sabidamente NAO tem a Estrutura Express recebem a pergunta final (temExpress null = desconhecido: nao pergunta).
    // A pergunta do R$200 no Pix (ranking) nao e mais anexada (ordem do Breno).
    // Desligado (ordem do Breno, 24/11/2026): o Junior nao pergunta mais dos produtos da Estrutura Express no fim da conversa
    if (false && acabou && !passaParaHumano && ehAluna && tipoFinal === 'express' && temExpress === false && !ofereceuNaConversa(linhas, RE_OFERTA_EXPRESS)) {
      if (!/produtos que o Breno/i.test(texto)) texto = (texto ? texto + '\n\n' : '') + PERGUNTA_EXPRESS
    }
    // Frases de enrolacao no fim ("Se precisar de ajuda, e so avisar") saem, a nao ser que seja a despedida final da conversa
    if (!acabou) texto = tirarFrasesDeAjuda(texto)
    if (!texto) { await avisarFalha(admin, convId, 'texto vazio'); return true }
    // Fim do horario do SUPORTE chegando (ordem do Breno, 15/12/2026): nos ultimos 10 minutos (17h50) a resposta leva o aviso "em breve vamos encerrar o suporte" com a hora em que volta
    // Uma vez por conversa por dia; nunca no chat de recuperacao (24h) e nunca quando a conversa ja acabou ou foi para a equipe.
    if (canal !== 'recuperacao' && !recuperacaoBlack && !passaParaHumano && !acabou && texto.indexOf(AVISO_ENCERRAR_INICIO) < 0) {
      try {
        const agFim = await estadoAgendaIA(admin)
        if (agFim.agendaAtiva && agFim.dentro && agFim.minutosParaFechar !== null && agFim.minutosParaFechar <= MIN_AVISO_NA_RESPOSTA && !avisouEncerramentoHoje(linhas)) {
          texto = texto.trim() + '\n\n' + avisoEncerramento(agFim.fim, true, proximaAbertura(agFim.horario))
        }
      } catch (e) { /* so conforto: sem o aviso a resposta segue normal */ }
    }

    // Depois de pensar: conferir de novo se continua ligado e se nao chegou mensagem mais nova
    const [cv2, ult] = await Promise.all([
      admin.from('wa_conversations').select('id, ia_ativa, ia_humano, connection_id').eq('id', convId).maybeSingle(),
      admin.from('wa_messages').select('id').eq('conversation_id', convId).eq('direction', 'in').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (!cv2.data || !((await modoIA(admin, cv2.data)) || (await modoIA(admin, cv2.data, new Date(Date.now() - 3 * 60000))))) return true
    if (!ult.data || String((ult.data as any).id) !== String(msgId)) return true

    // O assistente pediu para conferir a assinatura (plano da plataforma): o sistema confere o pagamento, libera se estiver tudo certo e escreve a resposta
    // Trava do sistema (ordem do Breno): conversa de problema de acesso (area de membros antiga, nao consigo entrar...) NUNCA vira
    // conferencia de plano/assinatura nem pedido de comprovante e NUNCA recebe link de pagamento. Se o modelo errar, o sistema libera o cadastro.
    if (ehAluna && !pediuLiberarCadastro(texto) && (pediuVerificarAssinatura(texto) || pediuConsultarCompra(texto)) && conversaDeProblemaDeAcesso(linhas)) {
      const emailAcesso = (pediuVerificarAssinatura(texto) ? emailsDaMarcaAssinatura(texto)[0] : (dadosDaMarcaCompra(texto).emails[0] || '')) || ultimoEmailDaPessoa(linhas)
      if (emailAcesso) texto = '[[LIBERAR_CADASTRO: ' + emailAcesso + ']]'
    }
    // Trava (caso Joathan, 09/12/2026): o modelo escreveu "Vou liberar o seu cadastro agora. Um momento!" SEM a marca e nada foi liberado.
    // Prometeu liberar e nao usou marca nenhuma: com e-mail novo da pessoa, o sistema libera; sem e-mail, pede o e-mail (nada de "um momento").
    if (podeLiberarCadastro && !pediuLiberarCadastro(texto) && !pediuConsultarCompra(texto) && !pediuVerificarAssinatura(texto) && !pediuLiberarExpress(texto) && !conversaDaExpress(linhas) && prometeuLiberarCadastro(texto)) {
      // O e-mail ja esta na conversa (mesmo que tenha vindo antes): nao pede de novo
      const emailNovo = emailNovoDaPessoa(linhas) || ultimoEmailDaPessoa(linhas.slice(-20))
      if (emailNovo) texto = '[[LIBERAR_CADASTRO: ' + emailNovo + ']]'
      else if (!pedeEmailDaCompra(texto)) texto = 'Me escreve aqui o e-mail que você usou na compra, que eu libero o seu cadastro. 🙏'
    }
    // Lead (nao aluna) nunca tem cadastro liberado pelo Junior: tira a marca e segue como vendedor
    if (!podeLiberarCadastro && pediuLiberarCadastro(texto)) {
      texto = removerMarcaCadastro(texto).trim() || 'Me conta, ficou alguma dúvida sobre a mentoria? 🙏'
    }
    // Trava (caso Wiliames, 15/11/2026): conversa sobre ACESSO A ESTRUTURA EXPRESS de quem ja tem conta nao e caso de liberar cadastro.
    // Se a IA emitir [[LIBERAR_CADASTRO]] nesse assunto, o sistema troca pela liberacao da Express na conta da pessoa:
    // usa o e-mail mais recente que ela escreveu e que JA TEM conta na plataforma (nunca o e-mail da compra de outra pessoa).
    if (pediuLiberarCadastro(texto) && conversaDaExpress(linhas)) {
      let contaExpress = ''
      for (const e of emailsDaPessoa(linhas)) {
        const pe = await admin.from('profiles').select('id').ilike('email', e).limit(1)
        if (pe.data && pe.data.length > 0) { contaExpress = e; break }
      }
      if (contaExpress) texto = '[[LIBERAR_EXPRESS: ' + contaExpress + ']]'
      else if (conv.profile_id) texto = '[[LIBERAR_EXPRESS]]'
    }
    // "O e-mail da senha nao chega" de quem o sistema nao conhece pelo numero (caso Rosa, 21/12/2026): se o e-mail dela nao tem conta, a senha
    // nunca vai chegar; o que falta e criar a conta.
    let senhaSemConta = false
    if (podeLiberarCadastro && !conv.profile_id && !passaParaHumano && !conversaDaExpress(linhas) && casoDeSenha(linhas)) {
      const emailS = emailNovoDaPessoa(linhas) || ultimoEmailDaPessoa(linhas.slice(-30))
      if (emailS) {
        const temC = await admin.from('profiles').select('id').ilike('email', emailS).limit(1)
        if (temC.data && temC.data.length === 0) { senhaSemConta = true; texto = '[[LIBERAR_CADASTRO: ' + emailS + ']]' }
      }
    }
    // Trava (caso Claudineia, 15/12/2026): liberacao de cadastro e SO para a nossa plataforma.
    // Conversa sobre cadastro na Kiwify/Cakto: responde que ela ja tem conta la. Pessoa que ja tem conta aqui: manda entrar.
    if (pediuLiberarCadastro(texto) && conversaDePlataformaExterna(linhas)) {
      texto = respostaContaExterna(linhas)
    } else if (conv.profile_id && !pediuLiberarCadastro(texto) && !casoDeSenha(linhas) && !passaParaHumano && (iaCriarConta || contaErrada(texto))) {
      // Ia mandar criar conta para quem ja tem conta: o sistema responde (lib/juniorConta.ts)
      const rc = await resolverContaJaExiste(admin, { profileId: conv.profile_id, waId, linhas, criarConta: true, entrou })
      texto = rc.texto
      if (rc.humano) passaParaHumano = true
    } else if ((pediuLiberarCadastro(texto) || casoDeSenha(linhas)) && conv.profile_id) {
      // Quem ja tem conta: o sistema confere o e-mail e manda o link da senha nova pelo WhatsApp (lib/juniorSenha.ts)
      const rc = await resolverContaJaExiste(admin, { profileId: conv.profile_id, waId, linhas })
      texto = rc.texto
      if (rc.humano) passaParaHumano = true
    }
    if (pediuLiberarCadastro(texto)) {
      // Print do erro de cadastro ("Nao encontramos uma compra com esse e-mail"): o sistema libera o e-mail e pede para criar a conta de novo
      const emailC = emailDaMarcaCadastro(texto)
      // A pessoa escreveu esse mesmo e-mail 2 vezes: e o e-mail dela mesmo (ex.: dominio proprio), vale
      const vezesC = linhas.filter(function(m) { return m.direction === 'in' && String(m.body || '').replace(/\s+/g, '').toLowerCase().indexOf(emailC) >= 0 }).length
      const resL = await liberarCadastroPeloJunior(admin, { email: emailC, waId, nome: nome || undefined, confirmado: vezesC >= 2, vezesAntes: vezesQueLiberou(linhas, emailC), senhaNaoChega: senhaSemConta })
      texto = resL.texto
      if (resL.humano) passaParaHumano = true
    } else if (pediuConsultarCompra(texto)) {
      // Consulta nos relatorios de vendas (Hubla e Cakto) pelo e-mail/telefone informado e pelo numero desta conversa
      const dm = dadosDaMarcaCompra(texto)
      const pc = conv.profile_id ? await admin.from('profiles').select('email').eq('id', conv.profile_id).maybeSingle() : null
      const resC = await consultarCompraPeloJunior(admin, { emails: dm.emails, telefones: dm.telefones, waId, jaTemConta: conv.profile_id ? respostaJaTemConta(String((pc?.data as any)?.email || '')) : undefined })
      texto = resC.texto
    } else if (pediuVerificarAssinatura(texto) && !pediuLiberarExpress(texto)) {
      let contaEmail = ''
      if (conv.profile_id) {
        const pe = await admin.from('profiles').select('email').eq('id', conv.profile_id).maybeSingle()
        contaEmail = String((pe.data as any)?.email || '')
      }
      const resA = await verificarAssinaturaPeloJunior(admin, { conta: contaEmail, waId, origem: 'whatsapp', emails: emailsDaMarcaAssinatura(texto) })
      texto = resA.texto
      if (resA.humano) passaParaHumano = true
      // O sistema ja tinha dito isso e a pessoa insiste que pagou: nao repete a conferencia, quem confere e o Breno
      if (tirarRepetido(texto, pedidoResolver().anteriores).todoRepetido) { texto = BRENO_CONFERE; passaParaHumano = true }
    } else if (pediuLiberarExpress(texto)) {
      // Conta ligada a conversa (se houver); senao o banco acha pelo numero do WhatsApp
      let contaEmail = ''
      if (conv.profile_id) {
        const pe = await admin.from('profiles').select('email').eq('id', conv.profile_id).maybeSingle()
        contaEmail = String((pe.data as any)?.email || '')
      }
      // E-mail digitado com cara de erro (ex.: @gmai.com): pergunta antes de liberar (se escrever o mesmo 2 vezes, vale)
      const emailX = String(emailDaMarca(texto) || '').trim().toLowerCase()
      const sugX = (!contaEmail && emailX) ? sugerirCorrecaoEmail(emailX) : null
      const vezesX = sugX ? linhas.filter(function(m) { return m.direction === 'in' && String(m.body || '').replace(/\s+/g, '').toLowerCase().indexOf(emailX) >= 0 }).length : 0
      if (sugX && vezesX < 2) {
        texto = perguntaEmailSuspeito(emailX, sugX)
      } else {
        const res = await liberarExpressPeloJunior(admin, { conta: contaEmail, waId, origem: 'whatsapp', emailInformado: emailDaMarca(texto) })
        texto = res.texto
        if (res.humano) passaParaHumano = true
      }
    } else {
      texto = removerMarcaCadastro(removerMarcaCompra(removerMarcaAssinatura(removerMarcaExpress(texto))))
      if (!texto) { await avisarFalha(admin, convId, 'texto vazio apos marca express'); return true }
    }

    // Sobrou so "Como posso te ajudar?" para quem ja disse o que queria: escreve uma resposta de verdade
    if (!passaParaHumano && mensagemComConteudo && !soCumprimentou && soOferecAjuda(texto)) { const s = await outraSaida(); if (s) texto = s }
    // Acabou de comprar, pediu ajuda e nunca entrou na conta: o que falta e entrar (nada de "qual e a sua duvida?")
    if (aposCompra && conv.profile_id && entrou === false && !passaParaHumano && soPerguntaADuvida(texto)) texto = CONTA_PRONTA
    texto = prepararRespostaPix(texto, ehAluna || recuperacaoBlack)
    if (jaFalou) texto = tirarNomeDaResposta(texto, primeiro)
    else texto = colocarNomeNaPrimeira(texto, primeiro)
    texto = semNomeSoltoNoComeco(texto, primeiro)
    // Nenhuma marca interna chega na pessoa (fica so o separador [[PARTE]], que a fila usa para dividir a mensagem)
    texto = texto.replace(/\[\[(?!PARTE\]\])[^\]]*\]\]/g, '').replace(/[ \t]{2,}/g, ' ').trim()
    texto = garantia(texto)
    if (!texto.split(SEPARADOR_PARTE).join('').trim()) { await avisarFalha(admin, convId, 'texto vazio no fim'); return true }
    // Trava (15/12/2026): resposta quebrada pelos filtros nunca sai assim ("Siga estes passos:" sem os passos, "1." sozinho, link anunciado que sumiu)
    if (respostaQuebrada(texto.split(SEPARADOR_PARTE).join('\n\n'))) {
      const conserto = consertarQuebrada(texto)
      console.error('[wa-ia] resposta quebrada' + (conserto ? ' (consertada)' : ' (sem conserto)'), convId)
      if (!conserto) { await avisarFalha(admin, convId, 'resposta quebrada'); return true }
      texto = conserto
    }
    // Anti-repeticao de novo, agora com o texto FINAL: a limpeza acima (tira "Otimo!", "Qualquer duvida...", o nome etc.)
    // pode deixar a resposta igual a uma que ja foi mandada, mesmo quando o texto cru da IA era diferente.
    // Ex.: "Ja estou assistindo" e depois "Sim sim" recebiam duas vezes "Agora e so comecar a estudar as aulas no seu melhor horario."
    if (!passaParaHumano) {
      const jaMandadas = linhas.filter(function(m) { return m.direction === 'out' && m.type === 'text' && String(m.body || '').trim() && valeParaRepeticao(m) }).map(function(m) { return String(m.body || '') })
      let repF = tirarRepetido(texto, jaMandadas)
      // Ela disse algo que precisa de resposta: tenta mais uma vez com outras palavras antes de ficar calado
      if (repF.todoRepetido && mensagemComConteudo && !acabou && Date.now() - inicioIA < 70000) {
        const rR = await chamarModelo(system + '\n\nATENCAO (PRIORIDADE MAXIMA): a resposta que voce ia mandar ("' + texto.replace(/\s+/g, ' ').slice(0, 400) + '") JA foi enviada nesta conversa. Escreva outra, em 1 ou 2 frases, que responda a ULTIMA mensagem da pessoa e faca a conversa andar. Se a orientacao anterior nao funcionou, tente outro caminho ou faca UMA pergunta especifica sobre o que aparece na tela dela. Sem marcas internas, sem link de pagamento e sem preco.', 0.7, MODELO_CORRETOR)
        const tR = rR.ok && rR.texto ? garantia(limparRespostaChat(rR.texto)) : ''
        const passa = tR && !prometePagarPessoa(tR) && reembolsoNaResposta(tR, false) === 'nada' && !falaDeDesconto(tR) && !/pay\.hub\.la/i.test(tR) && (ehAluna || !/mcpia\.site|criar\s+conta/i.test(tR)) && !respostaQuebrada(tR)
        if (passa && !tirarRepetido(tR, jaMandadas).todoRepetido) { texto = jaFalouHoje(linhas) ? semSaudacao(tR) : tR; repF = tirarRepetido(texto, jaMandadas) }
      }
      if (repF.todoRepetido && mensagemComConteudo && !acabou) { const s = await outraSaida(); if (s) { texto = jaFalouHoje(linhas) ? semSaudacao(s) : s; repF = tirarRepetido(texto, jaMandadas) } }
      // Fim de conversa (a pessoa so agradeceu, abencoou ou confirmou): ficar calado e o certo, sem aviso de falha para a equipe
      if (repF.todoRepetido) { console.error('[wa-ia] resposta final repetida, nao enviada', convId); if (mensagemComConteudo && !acabou) await avisarFalha(admin, convId, 'resposta final repetida'); return true }
      if (repF.repetiu && repF.texto) texto = repF.texto
    }
    // Mudanca do suporte para dentro da plataforma (ordem do Breno): uma vez por dia em cada conversa de aluno,
    // depois da resposta, vai uma mensagem separada avisando que este WhatsApp vai encerrar e mandando o link do menu Suporte.
    // Aluno novo (sem conta na plataforma ou conta com menos de 7 dias) NAO recebe esse aviso (ordem do Breno)
    let alunoAntigo = false
    if (!passaParaHumano && ehAluna && texto.trim() && conv.profile_id) {
      try {
        const pf = await admin.from('profiles').select('created_at').eq('id', conv.profile_id).maybeSingle()
        const criado = pf.data && pf.data.created_at ? new Date(pf.data.created_at).getTime() : 0
        alunoAntigo = !!criado && Date.now() - criado >= 7 * 24 * 3600 * 1000
      } catch (e) { alunoAntigo = false }
    }
    // Aviso desligado (ordem do Breno, 23/11/2026): o Junior nao avisa mais que este WhatsApp vai encerrar
    if (false && !passaParaHumano && ehAluna && alunoAntigo && texto.trim()) {
      const hojeBr = diaBrasilia(new Date())
      const avisouHoje = linhas.some(function(m: any) { return m.direction === 'out' && m.created_at && diaBrasilia(new Date(m.created_at)) === hojeBr && String(m.body || '').indexOf(MARCA_AVISO_SUPORTE) >= 0 })
      if (!avisouHoje) texto = texto.trim() + '[[PARTE]]' + AVISO_SUPORTE_PLATAFORMA
    }
    const okEnf = await enfileirar(texto, passaParaHumano, querVideo, printSlug)
    if (okEnf && travou && !passaParaHumano) await avisarTravado(admin, convId)
    // Ordem do Breno (26/11/2026): quando o Junior encerra o assunto, a conversa ja fica finalizada (se a pessoa escrever de novo, ela reabre)
    if (okEnf && acabou && !passaParaHumano) { try { await admin.from('wa_conversations').update({ status: 'resolvida' }).eq('id', convId) } catch (e) { /* so conforto */ } }
    // Segunda mensagem do cupom (link + aviso), 1 minuto depois da primeira; se a pessoa escrever antes, ela e trocada pela resposta nova
    if (okEnf && cupomDepois && lerEmUltimo > 0) {
      const ins2 = await admin.from('wa_ia_fila').insert({ ler_em: new Date(lerEmUltimo + 80000 + Math.random() * 10000).toISOString(), conversation_id: convId, inbound_msg_id: String(msgId), inbound_wa_id: (ultimaIn as any).wa_message_id || null, wa_id: waId, connection_id: conv.connection_id || null, texto: cupomDepois, passa_humano: false, enviar_video: false, print_slug: null })
      if (ins2.error) console.error('[wa-ia] cupom express: fila do link falhou:', ins2.error.message)
    }
    if (okEnf && blackDepois && lerEmUltimo > 0) {
      const ins3 = await admin.from('wa_ia_fila').insert({ ler_em: new Date(lerEmUltimo + 180000 + Math.random() * 15000).toISOString(), conversation_id: convId, inbound_msg_id: String(msgId), inbound_wa_id: (ultimaIn as any).wa_message_id || null, wa_id: waId, connection_id: conv.connection_id || null, texto: blackDepois, passa_humano: false, enviar_video: false, print_slug: null })
      if (ins3.error) console.error('[wa-ia] black: fila da segunda mensagem falhou:', ins3.error.message)
    }
    return okEnf
  } catch (e) {
    console.error('[wa-ia] erro:', e)
    await avisarFalha(admin, convId, 'erro: ' + String((e as any)?.message || e).slice(0, 150))
    return true
  }
}

// Quando o admin LIGA o assistente numa conversa: responde a ultima mensagem da pessoa, se ela ainda esta sem resposta
// (a ultima mensagem da conversa e dela) e a janela de 24h do WhatsApp ainda esta aberta. Devolve true se pediu a resposta.
// aposCompra: as boas-vindas que o fluxo mandou depois de ela escrever nao contam como resposta.
export async function responderUltimaPendente(admin: any, convId: string, aposCompra?: AposCompra): Promise<boolean> {
  try {
    const [cv, ult] = await Promise.all([
      admin.from('wa_conversations').select('id, wa_id, name').eq('id', convId).maybeSingle(),
      admin.from('wa_messages').select('id, direction, type, body, created_at, sent_by').eq('conversation_id', convId).neq('type', 'system').order('created_at', { ascending: false }).limit(aposCompra ? 20 : 6),
    ])
    const c: any = cv.data
    const m: any = ((ult.data || []) as any[]).filter(function(x: any) { return !(x.direction === 'out' && String(x.body || '').startsWith('Olá! 👋 Nosso atendimento')) && !(aposCompra && ehDoFluxoAdiantado(x, aposCompra.desde)) })[0]
    // (avisos do sistema, como "O fluxo passou a conversa para o Junior", nao contam: a ultima mensagem de verdade e que importa)
    if (!c || !c.wa_id || !m || m.direction !== 'in') return false
    // Fora da janela de 24h o WhatsApp nao deixa mandar texto livre
    if (Date.now() - new Date(m.created_at).getTime() > 23.5 * 3600 * 1000) return false
    await tratarIA(admin, convId, String(c.wa_id), String(m.id), String(m.type || 'text'), c.name || null, aposCompra)
    return true
  } catch (e) {
    console.error('[wa-ia] responderUltimaPendente:', e)
    return false
  }
}


// Quando o admin LIGA o assistente para TODAS as conversas: responde, em cada conversa que nao foi desligada (ia_humano) e
// cuja ultima mensagem e da pessoa (ainda sem resposta, dentro de 24h), a mensagem pendente. Devolve quantas conversas foram atendidas.
// filtro: 'recuperacao' (ligou o Junior da Recuperacao) ou 'suporte'; sem filtro, todas.
export async function responderPendentesGeral(admin: any, filtro?: 'suporte' | 'recuperacao'): Promise<number> {
  try {
    const desde = new Date(Date.now() - 23.5 * 3600 * 1000).toISOString()
    let q = admin.from('wa_conversations').select('id').gte('last_message_at', desde).or('ia_humano.is.null,ia_humano.eq.false')
    if (filtro === 'recuperacao') q = q.not('connection_id', 'is', null)
    if (filtro === 'suporte') q = q.is('connection_id', null)
    const r = await q.order('last_message_at', { ascending: false }).limit(60)
    const ids: string[] = (r.data || []).map(function(x: any) { return String(x.id) })
    let atendidas = 0
    const inicio = Date.now()
    for (let i = 0; i < ids.length; i += 5) {
      if (Date.now() - inicio > 42000) break
      const res = await Promise.all(ids.slice(i, i + 5).map(function(id) { return responderUltimaPendente(admin, id) }))
      atendidas += res.filter(Boolean).length
    }
    return atendidas
  } catch (e) {
    console.error('[wa-ia] responderPendentesGeral:', e)
    return 0
  }
}


// Depois que um fluxo passa a conversa para o Junior: se a pessoa NAO falar nada por 15 minutos, ele pergunta se ela conseguiu acessar as aulas.
// Pergunta uma vez so por conversa. Nao pergunta se a pessoa ja respondeu, se um atendente assumiu, se o assistente foi desligado
// ou se a janela de 24h do WhatsApp ja fechou. Roda no agendador de 1 minuto (/api/whatsapp/auto/run).
const ESPERA_ACOMPANHAMENTO_MS = 15 * 60 * 1000
export async function acompanharSilencioFluxo(admin: any): Promise<number> {
  let enviadas = 0
  try {
    const agora = Date.now()
    const m = await admin.from('wa_messages').select('conversation_id, created_at')
      .eq('type', 'system').eq('direction', 'out').eq('body', MARCA_FLUXO_IA)
      .gte('created_at', new Date(agora - 6 * 3600 * 1000).toISOString())
      .lte('created_at', new Date(agora - ESPERA_ACOMPANHAMENTO_MS).toISOString())
      .order('created_at', { ascending: false }).limit(40)
    const vistos: Record<string, boolean> = {}
    for (const marca of (m.data || []) as any[]) {
      const convId = String(marca.conversation_id)
      if (vistos[convId]) continue
      vistos[convId] = true
      try {
        const [depois, cv, ultIn] = await Promise.all([
          admin.from('wa_messages').select('direction, type, body, sent_by').eq('conversation_id', convId).gt('created_at', marca.created_at).order('created_at', { ascending: true }).limit(60),
          admin.from('wa_conversations').select('id, wa_id, name, connection_id, ia_ativa, ia_humano').eq('id', convId).maybeSingle(),
          admin.from('wa_messages').select('created_at').eq('conversation_id', convId).eq('direction', 'in').order('created_at', { ascending: false }).limit(1).maybeSingle(),
        ])
        const c: any = cv.data
        if (!c || !c.wa_id || !c.ia_ativa || c.ia_humano) continue
        const lista: any[] = depois.data || []
        if (lista.some(function(x) { return x.direction === 'in' })) continue // a pessoa respondeu
        if (lista.some(function(x) { return x.direction === 'out' && x.type !== 'system' && x.sent_by })) continue // um atendente assumiu
        if (lista.some(function(x) { return x.direction === 'out' && /conseguiu acessar/i.test(String(x.body || '')) })) continue // ja perguntou
        const ui: any = ultIn.data
        if (!ui || agora - new Date(ui.created_at).getTime() > 23.5 * 3600 * 1000) continue // janela de 24h fechada
        // So para quem JA PAGOU (fluxo de compra aprovada). Quem gerou Pix e nao pagou ainda nao tem acesso: nunca pergunta das aulas.
        const ultRun = await admin.from('wa_seq_runs').select('seq_id').eq('wa_id', c.wa_id).order('created_at', { ascending: false }).limit(1).maybeSingle()
        let fluxoDePagamento = false
        if (ultRun.data && (ultRun.data as any).seq_id) {
          const sq = await admin.from('wa_sequencias').select('trigger').eq('id', (ultRun.data as any).seq_id).maybeSingle()
          fluxoDePagamento = String(((sq.data as any)?.trigger || {}).evento || '') === 'invoice.payment_succeeded'
        }
        if (!fluxoDePagamento || !(await pessoaEhAluna(admin, String(c.wa_id), null))) continue
        // Nome: o mesmo que o fluxo usou (vem da compra); se nao achar, pergunta sem nome
        let nome = ''
        const rn = await admin.from('wa_seq_runs').select('name').eq('wa_id', c.wa_id).not('name', 'is', null).order('created_at', { ascending: false }).limit(1).maybeSingle()
        nome = String((rn.data as any)?.name || '').trim().split(/\s+/)[0] || ''
        const texto = (nome ? nome + ', v' : 'V') + 'ocê já conseguiu acessar as aulas? 😊'
        const phoneId = await phoneIdDaConversa(admin, c.connection_id || null)
        const r = await postMessage({ messaging_product: 'whatsapp', to: String(c.wa_id), type: 'text', text: { body: texto } }, phoneId || undefined)
        if (!r.ok) { console.error('[wa-ia] acompanhamento:', JSON.stringify(r.data?.error || r.data)); continue }
        const ts = new Date().toISOString()
        await admin.from('wa_messages').insert({ conversation_id: convId, wa_message_id: r.data?.messages?.[0]?.id || null, direction: 'out', type: 'text', body: texto, status: 'sent', sent_by: null, created_at: ts })
        await admin.from('wa_conversations').update({ last_message_at: ts, last_text: '🤖 ' + texto.slice(0, 120) }).eq('id', convId)
        enviadas++
      } catch (e) { console.error('[wa-ia] acompanhamento (conversa):', e) }
    }
  } catch (e) { console.error('[wa-ia] acompanhamento:', e) }
  return enviadas
}
