# Plataforma do Cristão Próspero (mcpia.site)

Guia para qualquer agente de código (Codex, Claude Code etc.) que trabalhe neste repositório.
O dono é o Breno. Ele **não é desenvolvedor**: explique em português do Brasil, frases curtas e simples, sem jargão.
Os alunos são, em grande parte, pessoas leigas e idosas: textos de tela e de atendimento precisam ser simples e acolhedores.

## O que é

Plataforma de mentoria para cristãos venderem produtos digitais com anúncios no Facebook (Meta). Os alunos usam o site para
gerar ebook, site de vendas e criativos com IA, e para acompanhar campanhas. Atendimento e vendas também acontecem por WhatsApp,
com um assistente de IA chamado **Júnior**.

## Estrutura

- A aplicação fica em `criaai-frontend/` (Next.js 15, App Router, TypeScript, React 18). Tudo abaixo é relativo a essa pasta.
- `app/dashboard/*`: telas do aluno e do admin (`admin`, `anuncios`, `atendimento`, `chat`, `planos`, `criativo`, `estrutura-express` etc.).
- `app/api/*`: rotas de servidor (`facebook`, `whatsapp`, `push`, `hubla`, `cakto`, `stripe`, `chat`, `criativo` etc.).
- `lib/*`: regras de negócio. Os mais importantes estão na seção "Arquivos-chave".
- `components/*`: componentes (ex.: `components/layout/Sidebar.tsx`, `components/anuncios/*`, `components/admin/*`).
- Banco e login: **Supabase** (projeto "IA - MCP"). Hospedagem e deploy: **Vercel** (projeto `mcpia`).
- Não existe suíte de testes. Antes de enviar mudanças, rode `npx tsc --noEmit -p .` (precisa passar sem erros).

## Como publicar (importante)

- A Vercel publica **sozinha** tudo que entra na branch `main`. Ou seja, `main` = produção, com alunos usando.
- Trabalhe em uma **branch separada e abra um pull request**; só o Breno aprova e junta na `main`.
- Mensagens de commit curtas, em português, dizendo o que mudou para o aluno.
- Chaves e senhas ficam nas variáveis de ambiente da Vercel. **Nunca** coloque chaves, tokens, senhas ou contas de teste no código ou neste arquivo.

## Regras de negócio que não podem quebrar

**Planos:** Starter R$ 39,90, Pro R$ 49,90, Premium R$ 79,90 por mês (tabela `plans`; coluna `profiles.subscription_status` = `active` ou `trialing` para plano ativo).

**Aluno sem plano nos primeiros 7 dias:** não pode saber que existem planos. Menus de plano e de recursos pagos ficam escondidos ou bloqueados, e nenhum texto (tela, notificação ou Júnior) pode mencionar planos para ele.

**Gerenciando seus anúncios** (`app/dashboard/anuncios`, API em `app/api/facebook/*`):
- Só planos **Pro e Premium** usam. Starter e sem plano (7 dias ou mais) veem um aviso com botão para Planos.
- Regras no cliente em `lib/acessoAnuncios.ts` e **também no servidor** em `lib/acessoAnunciosServidor.ts` (`bloqueioAnuncios`). Toda rota do Facebook precisa chamar esse bloqueio. Nunca confie só no menu escondido.
- O admin e a lista `ANUNCIOS_EMAILS_LIBERADOS` sempre passam (inclui a conta de teste do revisor da Meta; não remova).
- A tela conecta o Facebook do aluno, mostra métricas de **Hoje** (padrão), ontem, 7/14/30 dias e este mês, deixa pausar/ativar campanha e mudar orçamento (aumento máximo de 20% por vez). **Não cria** campanha, Pixel nem conta de anúncios: isso é no Gerenciador do Facebook.
- `ANUNCIOS_MENU_PARA_ALUNOS` liga e desliga o menu para os alunos.

**Comece aqui (aula inicial):** menu logo abaixo do Painel do Aluno (`app/dashboard/comece-aqui`), com uma aula só de como usar a plataforma. Por enquanto só o admin vê (`lib/acessoComeceAqui.ts`, `COMECE_AQUI_PARA_ALUNOS = false`, vídeo do Vimeo em `COMECE_AQUI_VIDEO`), até o Breno gravar a aula.

**Produtos Sazonais:** menu escondido para todos, inclusive admin (`lib/acessoSazonais.ts`, `SAZONAIS_ADMIN_VE = false`).

**Menus abertos para aluno sem plano (7 dias ou mais):** lista `MENUS_ABERTOS_SEM_PLANO` em `lib/acessoSemPlano.ts` (inclui Biblioteca de Criativos, Gerador de Ebook e Aulas ao Vivo). No Gerador de Ebook a Biblioteca de produtos é para todos; sem plano, no lugar do formulário aparece "Faça o plano para gerar o seu produto" (nos 7 primeiros dias, um aviso que não fala de plano). Mudou a lista? Atualize também a regra 17 do prompt do Júnior.

**Cadastro só com o e-mail da compra:** `public.email_pode_cadastrar(email)` (tabelas `compras_externas` = relatórios de venda Hubla/Cakto, `hubla_compras`, `estrutura_liberados`, `cadastro_liberados` = liberação manual). A tela de login pergunta em `/api/cadastro/verificar` e o banco confere de novo num gatilho `BEFORE INSERT` em `auth.users`. Para criar conta de teste/equipe à mão, primeiro coloque o e-mail em `cadastro_liberados`. O webhook da Cakto grava compradores novos em `compras_externas`; o da Hubla grava em `hubla_compras`. Produto da Hubla com "Black 2026" no nome = Mentoria + Estrutura Express: grava duas linhas (cat `m` e cat `e`) e o reembolso tira as duas.

**Conta automática (Hubla, desde 04/12/2026):** quem compra pela Hubla ganha a conta na hora e recebe o e-mail "Seu acesso está liberado" com o login e a senha (`lib/contaAutomatica.ts`; a senha fica só na Vercel, `SENHA_PADRAO_COMPRA`). O Júnior manda essa pessoa clicar em "Entrar", e não em "Criar conta". Quem comprou antes disso (ou pela Cakto) cria a conta com o e-mail da compra.

**Júnior liga sozinho (WhatsApp):** três chaves no painel (Atendimento, quadro do assistente). `geral` em `wa_ia_config` = assistente em todas as conversas, a qualquer hora (o Breno desligou em 13/12/2026, junto com o assistente em todas as conversas, `ia_ativa`). `agenda_ativa` em `wa_ia_config` = "Suporte: liga sozinho no horário" (o Júnior do **suporte** só dentro do horário). `wa_settings` chave `ia_recuperacao` (`{ ativo }`; sem a linha = ligado) = "Recuperação: Júnior 24 horas" (ordem do Breno de 15/12/2026: a Recuperação atende 24 horas, todos os dias, e não depende do horário do suporte). Ligar o geral não desliga conversas ligadas uma a uma (os fluxos com "Transferir para a IA" ligam `ia_ativa`). O horário é a semana configurada no painel (`wa_settings` chave `hours`; hoje segunda a sexta das 9h às 18h, sábado das 9h às 13h, domingo sem atendimento). `agenda_inicio/fim` ainda são gravados pela tela, mas o código não lê mais. **Fim do suporte (ordem do Breno de 15/12/2026):** 10 minutos antes de fechar (17h50) o sistema avisa quem está em conversa (`lib/waEncerramento.ts`, textos em `lib/waAvisoFim.ts`, com a hora em que volta por `proximaAbertura` em `lib/waHours.ts`) e o Júnior conduz para concluir e se despedir; no fim do horário `fecharDia` (`lib/waFechamento.ts`) dá a última resposta a quem esperava e finaliza as conversas. Depois do fim o Júnior do suporte **não continua** a conversa (acabou a regra antiga de continuar quem estava conversando): quem escrever recebe o aviso de fora do horário (uma vez a cada 12 horas) e, quando abrir, o cron de 1 minuto (`/api/whatsapp/auto/run`, `responderForaDoHorario` em `lib/waRetomada.ts`) responde todos, 5 por minuto, dentro da janela de 24 horas do WhatsApp. Lógica em `estadoAgendaIA` e `modoIA` (`lib/waIA.ts`). O prompt recebe o horário certo por `linhaHorarioAtendimento` (`lib/waHours.ts`), no WhatsApp e no chat do site: não escreva horário fixo no prompt.

**Instrução do disparo para o Júnior:** `wa_broadcasts.instrucao_ia`. Formato `{ "orientacao": "...", "link": "..." }` = o Júnior tira dúvidas da oferta do disparo e só manda o link quando a pessoa quiser (vale 7 dias após o envio). Formatos antigos (`{ passos: [...] }` ou texto) mandam mensagens exatas em ordem (4 dias).

**Base de conhecimento do Júnior (WhatsApp e chat do site):** aba "Base de conhecimento" em Atendimento; texto por chat (suporte e recuperação) em `wa_conhecimento`. Sem texto salvo vale o padrão do código (`baseCanalPadrao` em `lib/waIA.ts`; na Recuperação o padrão é a base de vendas do Júnior vendedor, veja abaixo). As regras do sistema (`REGRA_RESPONSAVEL`, `FINAL_REMINDER`, marcas de Express, assinatura e consulta de compra) ficam no código e sempre somam por cima. O chat do site (`lib/chatResponder.ts`) também usa o texto salvo do chat de suporte.

**Júnior vendedor (número de Recuperação, ordem do Breno de 15/12/2026):** quem ainda não é aluna recebe só a base de vendas (`BASE_VENDEDOR` em `lib/juniorVendedor.ts`, cerca de 10 mil letras, que é o texto padrão da "Base da Recuperação"), sem a base inteira de suporte: tira dúvidas, explica a mentoria por cima (sem passo a passo de Cakto, Kiwify, Facebook, menus ou aulas), trata objeções e só manda o link quando a pessoa pede. Aluna que escreve nesse número continua com a base de aluno (`baseAlunoRecuperacao` em `lib/waIA.ts`). O roteiro de 3 frases da regra 40 fica em `ROTEIRO_40` (`lib/junior.ts`) e vale nos dois lugares.

**Desconto de R$ 197 (ordem do Breno de 15/12/2026):** só para quem gerou Pix ou teve o cartão recusado na compra da mentoria (`gerouPagamentoMentoria` em `lib/juniorDesconto.ts`: fluxo "Pendente" em `wa_seq_runs` pelo telefone e, pelo e-mail desses fluxos, `hubla_events` sem plano, nos últimos 60 dias) E que disse que não vai conseguir pagar por causa de dinheiro. Uma pergunta só ("Se eu te der um desconto por R$ 197, te ajudaria a fechar agora?") e, com o sim, o link do desconto. Carrinho abandonado sozinho não ganha desconto. Se o modelo oferecer fora da regra, ele escreve a resposta de novo sem o desconto; a trava `barrarDescontoSemPedido` é a última barreira e nunca repete a frase pronta. Conversa que já recebeu a pergunta antiga (sem o valor) termina pelo caminho antigo de duas confirmações.

**Consulta de compra pelo Júnior:** marca `[[CONSULTAR_COMPRA: e-mail ou telefone]]` (`lib/juniorCompra.ts`) procura em `compras_externas` e `hubla_compras` por e-mail e telefone e devolve a resposta pronta; no WhatsApp o número da conversa também é consultado.

**Plano pago no Pix pelo Júnior (`lib/juniorPix.ts`):** quem pede para pagar no Pix recebe a chave, manda o comprovante e o **sistema** confere e libera o plano por 31 dias (a função `expirar_planos_pix` do banco tira o plano depois). Ordem do Breno de 16/12/2026: a venda avisa no celular do Breno **sempre**, mesmo com o "Aviso de venda" (Hubla e Cakto) desligado, uma vez só por pagamento, na hora que o plano é liberado (não existe mais o aviso "Pix recebido" do meio do caminho); comprovante que precisa ser conferido também avisa. A venda entra no card **Assinaturas** do Painel Admin (`billing_payments` e `billing_info`, origem `pix`); o card **Comissões de hoje** do Painel soma o Pix pelos comprovantes e ignora essas linhas. Quando o Júnior já disse "Recebi o seu comprovante" (faltava o e-mail), a mensagem final só diz que liberou, sem repetir que recebeu.

**Liberar cadastro pelo Júnior (WhatsApp):** quando o aluno manda o print do erro "Não encontramos uma compra com esse e-mail" OU diz que comprou (inclusive há muito tempo ou em outra plataforma, como Kiwify) e não consegue criar conta/entrar/achar as aulas na plataforma nova, o Júnior (autorizado pelo Breno, vale para qualquer aluno e não passa para a equipe) pede o e-mail digitado e emite `[[LIBERAR_CADASTRO: e-mail]]` (`lib/juniorCadastro.ts`). O sistema grava em `cadastro_liberados` (nota "Liberado pelo Júnior (WhatsApp)" com data e telefone), responde pedindo para criar a conta de novo e, após 3 liberações para o mesmo número, passa para a equipe. Não vale para o chat do site. **Só para o cadastro da nossa plataforma** (caso Claudinéia, 15/12/2026): conversa sobre cadastro ou login na Kiwify/Cakto ("Já existe um usuário com esse e-mail") nunca libera; o sistema responde que ela já tem conta lá e manda o link de login (`conversaDePlataformaExterna`). Quem já tem conta aqui (conversa ligada a um perfil) também não é liberado: o sistema manda entrar com o e-mail da conta.

**Reembolso (ordem do Breno):** o Júnior **nunca** fala de reembolso, nos dois canais. Não pergunta o motivo, não diz "anotei o seu pedido", não promete prazo, não pede e-mail e nunca sugere reembolso. Quando a pessoa pede, ele responde só a marca `[[REEMBOLSO]]` (ela nunca chega na pessoa); o sistema também detecta sozinho, pelo que a pessoa escreveu e pelo que o Júnior ia responder (`lib/juniorReembolso.ts`). **WhatsApp:** a conversa vai para o Breno (`ia_humano` ligado, assistente desligado nela, nota `AVISO_REEMBOLSO`). Sem aviso no celular (ordem do Breno): ele confere quando entrar. **Mensagem automática (14/12/2026):** quando a pessoa fala de reembolso no WhatsApp (qualquer número, com ou sem assistente), o sistema manda sozinho os blocos da resposta rápida "REEMBOLSO" (prints de depoimento e motivação) e nada mais, no máximo uma vez a cada 7 dias por conversa (`lib/waReembolsoAuto.ts`; nota na conversa). **Chat do site:** a conversa vai para o Breno em Conversas do Suporte (`chat_takeovers`, `lib/chatReembolso.ts`), o aluno vê o aviso de que um atendente está cuidando da conversa. Também sem aviso no celular. Quando o Breno religa o assistente na conversa (WhatsApp) ou devolve a conversa (site), os pedidos antigos deixam de contar. Cancelamento do plano mensal é outro caso (regra 42 do prompt).

## Júnior (assistente de IA)

- O prompt fica em `lib/junior.ts` (`JUNIOR_PROMPT`) e é **o mesmo** para o chat do site (`lib/chatResponder.ts`, chamado por `app/api/chat/route.ts` e pelo robô `app/api/chat/auto/run`) e para o WhatsApp (`lib/waIA.ts`). Qualquer mudança de regra vale para os dois.
- **Método oficial do Breno (15/12/2026):** `METODO_OFICIAL` em `lib/junior.ts`, no começo e no fim do prompt. Afiliado: conta na Cakto e na Kiwify > Produtos em Alta > Quero me afiliar (pela plataforma) > uns 5 criativos (Material, Gerador de Criativos ou Canva: sempre as 3 opções) > Vendendo no Automático (Página, Portfólio, conta de anúncios, Pixel na Cakto/Kiwify, campanha com o link da página de vendas) > métricas. Estrutura Express = produtor (Hostinger > WordPress > .json > publicar > produto na Kiwify > checkout no WordPress > publicar > criativos). Quem quer produto próprio: Gerador de Ebook ou Estrutura Express. Mudou o método? Atualize esse bloco.
- **Jeito de conduzir e mapa da jornada (15/12/2026, depois das reclamações de confusão):** no começo do prompt, logo depois do método, ficam `COMO_CONVERSAR` (saber a etapa antes de orientar, uma pergunta só, 1 a 3 passos de que tem certeza, print só quando precisa ver a tela, nunca agradecer o print nem descrever de volta, errou = corrige em uma frase) e `MAPA_DA_JORNADA` (a base em ordem: Caminho 1 afiliado, Caminho 2 Estrutura Express, Caminho 3 produto próprio, com onde fica cada coisa e o próximo passo). Mudou um menu, uma aula ou a ordem? Atualize o mapa.
- **Ficha do aluno (`lib/juniorFicha.ts`):** o WhatsApp e o chat do site mandam ao Júnior o que o sistema sabe da pessoa (aulas registradas, e-books, sites e criativos gerados, Facebook conectado, Estrutura Express) e uma pista da etapa. Hoje só as aulas do ranking são registradas (Criativos Manuais e Aulas ao Vivo, `lib/aulasRanking.ts`). Se uma aula nova entrar em uma tela, coloque o id do vídeo no mapa `AULAS` da ficha.
- **Travas de texto (`lib/juniorHumano.ts`):** saem as aberturas de robô ("Obrigado pela imagem", "Desculpe pela confusão", "Entendo sua frustração", "Parece que você está..."), mas a instrução que vem junto fica. `soUmPasso` (`lib/junior.ts`) deixa no máximo 3 passos por mensagem. Resposta que os filtros deixam quebrada ("Siga estes passos:" sem os passos, "1." sozinho) é consertada ou, no WhatsApp, vai para a equipe (`respostaQuebrada`/`consertarQuebrada`).
- As regras numeradas no começo têm prioridade máxima. Quando mudar uma funcionalidade da plataforma, atualize também a seção correspondente do prompt (ex.: "GERENCIANDO SEUS ANUNCIOS") e a lista de menus da regra 17.
- Para passar a conversa a um atendente, o Júnior termina a resposta com a marca `[[HUMANO]]` (removida antes do envio). No WhatsApp a conversa vai para a equipe; no chat do site o Breno recebe um aviso no celular. **Nenhuma marca `[[...]]` pode chegar na pessoa:** as duas saídas tiram todas no fim (menos `[[PARTE]]`, que divide as mensagens no WhatsApp).
- **Correções de 14/12/2026 (regra 48 e regra 27):** o Júnior manda de 1 a 3 passos completos (nunca só "1."), nunca manda para o suporte da Cakto/Kiwify nem explica a área de membros delas, nunca diz "Boa sorte!" (trava em `lib/waIA.ts`), passa para a equipe com `[[HUMANO]]` depois de duas tentativas sem resolver, não inventa preço nem diz que cupom acabou e não oferece Estrutura Express/Hostinger/plano no meio de dúvida de suporte. **Travas de 15/12/2026:** resposta que manda afiliado "Adicionar Produto", criar/cadastrar produto ou procurar no Marketplace da Cakto/Kiwify vira a orientação certa (Produtos em Alta > Quero me afiliar), menos para quem tem a Estrutura Express (`corrigirAfiliadoAdicionarProduto` em `lib/junior.ts`); "suporte da Cakto/Kiwify" também sai no chat do site; lacuna "[insira a chave aqui]" vira a chave Pix de verdade (`prepararRespostaPix`).
- **Final da conversa (regra 36, ordem do Breno de 24/11/2026):** só uma despedida curta. Nada de pergunta final, plano, Estrutura Express ou cupom.
- Modelo atual: OpenAI (`gpt-4o-mini`, `MODELO_OPENAI`) em `lib/iaJunior.ts` (`responderJunior`). Em 15/12/2026 o Breno testou o GPT-6 Luna, não gostou e mandou voltar. A OpenAI desliga o 4o-mini em 14/01/2027: escolher outro modelo com o Breno antes disso, usado pelo chat do site e pelo WhatsApp. O Claude Haiku (`claude-haiku-5-5`) fica de RESERVA: so responde quando a OpenAI falhar (sem credito, fora do ar). `USAR_CLAUDE = true` volta o Claude a ser o principal. Chave `ANTHROPIC_API_KEY` na Vercel. Chave `OPENAI_API_KEY` na Vercel (tambem usada para audio: transcricao e voz). Se as duas IAs falharem, o Breno recebe no celular "O Júnior está sem IA agora" (no máximo um a cada 2 horas); se só a OpenAI ficar sem crédito, recebe "Acabou o crédito da OpenAI" (no máximo um a cada 6 horas), porque sem ela os áudios não são entendidos (`avisarIAForaDoAr`). Com a IA fora do ar, o aluno do site não vê erro: a mensagem fica guardada e o robô `app/api/chat/auto/run` responde quando ela voltar.
- Tempo de resposta (parecer humano): primeira mensagem ~2 min, seguintes ~1 min (chat do site em `app/dashboard/chat/page.tsx`, WhatsApp em `lib/waIA.ts` `esperaLeituraS`). Quando a pessoa so cumprimenta, ele responde so a saudacao com o nome e espera a duvida (regra 24).
- **Quem resolve é o Júnior** (bloco `REGRA_RESPONSAVEL` no começo e no fim do prompt): ele nunca diz "um atendente da equipe vai ajudar" nem manda chamar o suporte. Só registra o caso (marca `[[HUMANO]]`, sem avisar "atendente") quando já tentou de duas formas. Reembolso tem regra própria (veja "Reembolso" acima). Há travas no código que tiram essas frases (`tirarPromessaDeEquipe` em `lib/junior.ts`, `lib/waIA.ts`). No número de suporte, quem fala é tratado como aluno.

## Atendimento WhatsApp (painel interno)

- Tela: `app/dashboard/atendimento/page.tsx`. Webhook: `app/api/whatsapp/webhook/route.ts`. Envio: `app/api/whatsapp/send/route.ts`.
- Tabelas: `wa_conversations`, `wa_messages`, `wa_connections`, `wa_flows`, `wa_settings`.
- O painel carrega as 500 mensagens **mais recentes** de cada conversa (conversas longas já escondiam as novas por causa disso; não volte para ordem crescente).
- Reações com emoji: a equipe reage pelo botão de carinha ao lado da mensagem (rota `app/api/whatsapp/reagir`, só dentro das 24 h); o emoji fica em `wa_messages.reacao_out`. Quando o contato reage, o webhook grava em `reacao_in` (não vira mensagem nova). Respostas rápidas são listas de blocos enviados em ordem (texto, áudio, imagem, vídeo, documento e pausa de 1 a 120 s), guardadas em `wa_respostas_rapidas.arquivos` (`lib/waRapidas.ts`); botões antigos continuam valendo. Ao lado do botão Modelo ficam atalhos para as respostas rápidas "REEMBOLSO", "App" e "Link da plataforma" (pelo título; pedem confirmação antes de enviar). Várias fotos seguidas sem texto aparecem juntas em quadradinhos (até 4, com "+N" para abrir o resto). Áudios têm botão de velocidade 1x / 1,5x / 2x (`AudioMsg`).

## Notificações (push)

- Envio pelo admin em `app/dashboard/admin/notificacoes/page.tsx`, rota `app/api/push/send/route.ts` (só admin). Títulos até 65 letras, mensagens até 240.
- Públicos: teste, todos, sem plano, com plano, **só Pro e Premium**, **todos menos Pro e Premium**.
- Tarefas automáticas diárias estão em `vercel.json` (`/api/push/auto`).

## Meta (Facebook)

- App "Plataforma MCP", ID `4403144806496403`, modo Live. Login do Facebook para Empresas, configuração "Conexao alunos" (ID `1703273714740370`).
- Permissões aprovadas com acesso avançado: `public_profile` (aprovada em 06/11/2026; sem ela só quem tem função no app consegue entrar), `pages_show_list`, `ads_read`, `pages_read_engagement`, `ads_management`. `business_management` **não** está aprovada: não peça.
- O fluxo de login está em `app/api/facebook/connect/route.ts` e `callback/route.ts`.
- Nova permissão ou mudança no uso dos dados exige novo envio na Análise do app da Meta. Só o Breno (administrador) faz isso, no painel de desenvolvedores.

## Estilo e cuidados

- Visual: variáveis CSS do tema em `app/globals.css` (`--accent`, `--surface`, `--border` etc.), com modo claro e escuro. Títulos em Syne. Use as variáveis, não cores fixas.
- Textos para alunos: simples, curtos, sem termos técnicos em inglês (se precisar de um, explique).
- **Toda tela ou aba nova precisa de uma setinha de voltar** (botão `className="at-b"` com o ícone `ti ti-arrow-left`, `aria-label="Voltar"`, no canto de cima à esquerda do título), que leva para a tela anterior. Pedido do Breno. Exemplos: `components/whatsapp/Contatos.tsx` e `Webhooks.tsx` (aba do Atendimento volta para Conversas).
- Dados dos alunos são pessoais: não registre tokens, senhas ou conteúdo de conversas em logs.
- Alterações no banco (Supabase) devem ser pedidas ao Breno ou feitas por migração revisada; nunca apague dados sem confirmação.

## Construtor visual de fluxos do WhatsApp (Atendimento > Fluxos > + Novo fluxo > Fluxo em blocos)
- Tabelas: `wa_sequencias` (fluxo: gatilho e blocos em JSON), `wa_seq_runs` (cada pessoa dentro de um fluxo), `wa_seq_sends` (cada envio, com entregue/lido/falha vindos do webhook). Funcoes: `wa_seq_claim`, `wa_seq_stats`.
- Codigo: `lib/waSeq.ts` (validacao, gatilhos, motor), `lib/waSeqTipos.ts` (tipos), `components/whatsapp/ConstrutorFluxo.tsx` (tela em blocos), rotas `app/api/whatsapp/seq/*`.
- Gatilhos: palavra enviada (numero de Recuperacao, repete so apos 12 h; o assistente nao responde essa mensagem) e eventos da Hubla (via `tratarEventoSequencias` no webhook da Hubla).
- Blocos: atraso (1 s a 30 dias), texto, audio, imagem, video (so dentro de 24 h da ultima mensagem da pessoa) e modelo aprovado.
- Bloco "Várias mensagens" (`tipo: 'mensagens'`, lista `itens`): texto, áudio, imagem, vídeo, documento e pausa (1 s a 10 min) no mesmo bloco. Qualquer bloco de texto/áudio/imagem/vídeo vira esse bloco pelo "Adicionar" do painel. O motor abre o bloco em passos soltos com `expandirPassos` (`lib/waSeqTipos.ts`): o `step_index` dos runs conta esses passos soltos (a tela casa com `fimExpandido`) e cada envio grava o id do item.
- Motor: pg_cron `wa-seq-run` a cada 15 s chama `/api/whatsapp/seq/run` (mesmo segredo `x-auto-secret`).
- Os fluxos antigos por evento (`wa_auto_flows`: "Pix Gerado" e "Aprovada") continuam separados e rodando em `lib/waAuto.ts`.
- Produtos para filtrar fluxos: aba "Produtos" (`components/whatsapp/Produtos.tsx`, rota `app/api/whatsapp/produtos`), guardados em `wa_settings` chave `produtos`. No fluxo escolhe-se o produto numa lista (`SeletorProduto.tsx`); o motor confere se o nome do produto da Hubla CONTEM o nome escolhido.

**Pagamento dos planos: voltou para a Hubla (18/11/2026).** O Mercado Pago recusava todos os cartões (CC_VAL_433), então `PAGAR_PELO_MERCADO_PAGO = false` em `app/dashboard/planos/page.tsx` e o botão abre os links da Hubla. O código abaixo continua lá, desligado.

**Planos pelo Mercado Pago (cartão):** a tela Planos abre o checkout transparente do Mercado Pago (`components/CheckoutCartao.tsx`) e cria uma assinatura mensal (preapproval) em `app/api/mp/assinar`. O plano é liberado na hora quando a assinatura fica "authorized"; o aviso `app/api/mp/webhook` mantém ou tira o plano (cancelada/pausada). Cancelar: `app/api/mp/cancelar`. Campo `profiles.mp_preapproval_id` e `payment_provider = 'mercadopago'`. Chaves na Vercel: `NEXT_PUBLIC_MP_PUBLIC_KEY`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`. Quem assinou pela Hubla continua pela Hubla. O Júnior manda o link https://www.mcpia.site/dashboard/planos.
