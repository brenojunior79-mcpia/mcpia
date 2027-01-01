import { createClient as createAdmin } from '@supabase/supabase-js'
import { regraExpressChat, pediuLiberarExpress, removerMarcaExpress, liberarExpressPeloJunior } from '@/lib/juniorExpress'
import { eventosDaPessoa } from '@/lib/juniorEventos'
import { linhaHorarioAtendimento } from '@/lib/waHours'
import { REGRA_COMPRA_CHAT, pediuConsultarCompra, removerMarcaCompra, dadosDaMarcaCompra, consultarCompraPeloJunior } from '@/lib/juniorCompra'
import { REGRA_ASSINATURA_CHAT, pediuVerificarAssinatura, removerMarcaAssinatura, emailsDaMarcaAssinatura, verificarAssinaturaPeloJunior } from '@/lib/juniorAssinatura'
import { blocoAnunciosDoAluno } from '@/lib/juniorCampanhas'
import { responderJunior } from '@/lib/iaJunior'
import { tirarRepetido, semNomeSoltoNoComeco, respostaQuebrada, consertarQuebrada } from '@/lib/juniorHumano'
import { fichaDoAluno } from '@/lib/juniorFicha'
import { mandaCriarConta, falaDeOutraPessoa, INSTRUCAO_JA_ESTA_DENTRO, RESPOSTA_JA_ESTA_DENTRO } from '@/lib/juniorConta'
import { REGRA_CONFERIR_ANTES, INSTRUCAO_SEM_REEMBOLSO, RESPOSTA_PREMIO, revisarResposta, confereBolinhaProdutor, REVISAO_BOLINHA_ERRADA, instrucaoDeCorrecao, marcaDaCorrecao, ERRO_GRAVE, MODELO_CORRETOR, pessoaFalouDeReembolso, prometePagarPessoa, nomeDePessoa, type FalaRevisor } from '@/lib/juniorRevisor'
import { reembolsoNaResposta, tirarFrasesDeReembolso } from '@/lib/juniorReembolso'
import { regraGarantia, acertarGarantia } from '@/lib/juniorGarantia'
import { destravar, dizQueAnotou, soOferecAjuda, perguntaDeSeguranca, resolverDeVerdade, semAnotacao, BRENO_CONFERE, BRENO_JA_SABE, type PedidoResolver } from '@/lib/juniorResolver'
import { passarChatParaBrenoPorReembolso, avisarBrenoCasoDoChat } from '@/lib/chatReembolso'
import { corrigirAfiliadoAdicionarProduto, conversaDeProdutor, regraPrecoBlack, JUNIOR_PROMPT, FINAL_REMINDER, NEW_STUDENT_RULE, situacaoPlanoAluno, REGRAS_ESTILO_CHAT, limparRespostaChat, tipoFinalConversa, situacaoFinalConversa } from '@/lib/junior'

// Gera a resposta do Junior no chat do site. Usada pela tela do aluno (app/api/chat) e pelo robo do servidor (app/api/chat/auto/run),
// que responde sozinho quando o aluno fechou o app antes da resposta chegar.
export type MsgIA = { role: 'user' | 'assistant'; content: string }

// Mesma regra do banco (funcao tem_estrutura_express), mas para qualquer aluno e nao so para quem esta logado
export async function temExpressDoAluno(db: any, userId: string): Promise<boolean> {
  const pf = await db.from('profiles').select('email, whatsapp, is_admin').eq('id', userId).maybeSingle()
  const p: any = pf.data
  if (!p) return false
  if (p.is_admin) return true
  const email = String(p.email || '').trim().toLowerCase()
  const fim8 = function(s: any) { const d = String(s || '').replace(/\D/g, ''); return d.length >= 8 ? d.slice(-8) : '' }
  if (email) {
    const l = await db.from('estrutura_liberados').select('email').ilike('email', email).limit(1)
    if (l.data && l.data.length) return true
  }
  const compras = await db.from('hubla_compras').select('email, wa').eq('cat', 'e').eq('reembolsado', false).limit(5000)
  const meu8 = fim8(p.whatsapp)
  for (const c of (compras.data || []) as any[]) {
    if (email && String(c.email || '').trim().toLowerCase() === email) return true
    if (meu8 && fim8(c.wa) === meu8) return true
  }
  return false
}

export async function responderChatDoAluno(p: { db: any; userId: string; email: string; messages: MsgIA[]; imageBase64?: string | null; jaTemExpress: boolean }): Promise<{ reply: string; ok: boolean; reembolso?: boolean; foraDoAr?: boolean }> {
  const supabase = p.db
  const user = { id: p.userId, email: p.email }
  const messages = p.messages
  const imageBase64 = p.imageBase64
  const jaTemExpress = p.jaTemExpress
    const profileResult = await supabase.from('profiles').select('full_name, created_at, subscription_status, is_admin').eq('id', user.id).single()
    const firstName = nomeDePessoa(profileResult.data?.full_name).split(' ')[0] || '' // e-mail no lugar do nome nao vale
    // Mesma base de conhecimento do Junior do WhatsApp (aba Base de conhecimento, chat de Suporte).
    // Sem texto salvo, vale o prompt padrao (que e o mesmo que o WhatsApp usa). A parte "como conversar no WhatsApp" fica de fora.
    let baseTexto = JUNIOR_PROMPT
    try {
      const dbBase: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      const rb = await dbBase.from('wa_conhecimento').select('texto').eq('canal', 'suporte').maybeSingle()
      const salvo = String((rb.data as any)?.texto || '').split('=== ETAPA 3 - COMO CONVERSAR NO WHATSAPP ===')[0].trim()
      if (salvo.length >= 200) baseTexto = salvo
    } catch (e) {}
    let systemContent = baseTexto.split('{{firstName}}').join(firstName || 'você')
    systemContent = systemContent + '\n\n' + FINAL_REMINDER + '\n\n' + REGRAS_ESTILO_CHAT
    systemContent = systemContent + '\n\n' + regraPrecoBlack()
    // Conversa ja em andamento (o Junior ja respondeu nesta conversa): sem nova saudacao e sem repetir "como posso te ajudar?"
    const jaConversando = messages.slice(0, -1).some(function(m) { return m.role === 'assistant' && String(m.content || '').trim() })
    if (jaConversando) systemContent = systemContent + '\n\n# CONVERSA EM ANDAMENTO (PRIORIDADE MAXIMA)\nVoce JA esta conversando com esta pessoa. NAO cumprimente de novo (nada de "Ola", "Oi", "Opa", "A paz do Senhor", "Bom dia") e NAO pergunte "como posso te ajudar?". Se ela mandou so "oi", "voce esta ai?" ou parecido, responda "Estou aqui sim!" e continue o assunto que estava pendente nas ultimas mensagens.'

    // Estrutura Express: o Junior pode conferir a compra e liberar o menu (quem confere e o sistema, nao a IA)
    systemContent = systemContent + '\n\n' + regraExpressChat(jaTemExpress) + '\n\n' + REGRA_ASSINATURA_CHAT + '\n\n' + REGRA_COMPRA_CHAT

    // Nos 7 primeiros dias, aluno sem plano nao pode saber que existem planos
    const subStatus = profileResult.data?.subscription_status
    const hasActivePlan = subStatus === 'active' || subStatus === 'trialing'
    const ageMs = profileResult.data?.created_at ? Date.now() - new Date(profileResult.data.created_at).getTime() : Infinity
    const hidePlans = !hasActivePlan && profileResult.data?.is_admin !== true && ageMs < 7 * 24 * 60 * 60 * 1000
    if (hidePlans) {
      systemContent = NEW_STUDENT_RULE + '\n\n' + systemContent + '\n\n' + NEW_STUDENT_RULE
    }
    const sit = situacaoPlanoAluno(hasActivePlan, hidePlans)
    if (sit) systemContent = systemContent + '\n\n' + sit
    // Final da conversa: so a pergunta da Estrutura Express, so para quem nao tem a Express
    systemContent = systemContent + '\n\n' + situacaoFinalConversa(tipoFinalConversa(jaTemExpress || profileResult.data?.is_admin === true), jaTemExpress || profileResult.data?.is_admin === true)

    // Horario de atendimento do WhatsApp (configurado no painel): o Junior informa certo se perguntarem
    try {
      const dbH: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      const lh = await linhaHorarioAtendimento(dbH)
      if (lh) systemContent = systemContent + '\n\n' + lh
    } catch (e) {}

    // Eventos reais do aluno (Hubla e plataforma): o Junior entende o momento dele antes de responder
    try {
      const dbEv: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      const blocoEventos = await eventosDaPessoa(dbEv, { emails: [user.email || ''], profileId: user.id })
      if (blocoEventos) systemContent = systemContent + '\n\n' + blocoEventos
    } catch (e) {}

    // Anuncios: pergunta da integracao com o Facebook e, com plano + integracao, le as campanhas reais do aluno
    try {
      const dbAn: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      const falasAluno = messages.filter(function(m) { return m.role === 'user' }).slice(-3).map(function(m) { return m.content })
      const blocoAn = await blocoAnunciosDoAluno(dbAn, user.id, user.email || null, falasAluno)
      if (blocoAn) systemContent = systemContent + '\n\n' + blocoAn
      // Ficha do aluno (ordem do Breno, 15/12/2026): em que parte da jornada a pessoa esta, para conduzir ao proximo passo dela
      const ficha = await fichaDoAluno(dbAn, user.id, { temExpress: jaTemExpress })
      if (ficha) systemContent = systemContent + '\n\n' + ficha
    } catch (e) {}

    systemContent = systemContent + '\n\n' + REGRA_CONFERIR_ANTES + '\n\n' + regraGarantia(true)

    // Se veio uma imagem (print), monta a ultima mensagem do aluno no formato de visao da OpenAI
    const apiMessages: any[] = [...messages]
    if (imageBase64 && apiMessages.length > 0) {
      const lastIdx = apiMessages.length - 1
      const lastMsg = apiMessages[lastIdx]
      apiMessages[lastIdx] = {
        role: 'user',
        content: [
          { type: 'text', text: lastMsg.content || 'Analise esse print da tela e me ajude.' },
          { type: 'image_url', image_url: { url: imageBase64 } },
        ],
      }
    }

    // Junior responde com a OpenAI (gpt-4o-mini); se ela falhar, o Claude Haiku responde de reserva (lib/iaJunior.ts)
    const rj = await responderJunior({ system: systemContent, msgs: apiMessages, maxTokens: 800, timeoutMs: 40000 })
    // GARANTIA (ordem do Breno, 01/01/2027, lib/juniorGarantia.ts): so se a pessoa perguntar, e sao 30 dias
    const falasPessoa = messages.filter(function(m) { return m.role === 'user' }).map(function(m) { return String(m.content || '') })
    const semResposta = messages.slice(messages.map(function(m) { return m.role }).lastIndexOf('assistant') + 1).map(function(m) { return String(m.content || '') })
    const garantia = function(t: string): string { return acertarGarantia(t, semResposta, falasPessoa) }
    let reply: string = garantia(rj.texto)
    // FISCAL (ordem do Breno, 22/12/2026, lib/juniorRevisor.ts): confere o rascunho com a conversa. Reprovou, o Junior escreve de novo sabendo o erro
    // (no maximo 2 vezes). Se o fiscal estiver fora do ar, a resposta segue.
    const falouReembolso = pessoaFalouDeReembolso(messages.filter(function(m) { return m.role === 'user' }).slice(-20).map(function(m) { return String(m.content || '') }))
    // "Crie a sua conta" para quem ja esta dentro da plataforma (23/12/2026, lib/juniorConta.ts). Se ela fala da conta de outra pessoa, nao mexe
    const deOutra = falaDeOutraPessoa(messages.filter(function(m) { return m.role === 'user' }).slice(-3).map(function(m) { return String(m.content || '') }))
    let falasF: FalaRevisor[] = []
    let situacaoF = ''
    const comecoF = Date.now()
    if (reply && rj.ok) {
      falasF = messages.map(function(m, i) {
        const ultima = i === messages.length - 1
        return { quem: m.role === 'user' ? 'PESSOA' : 'JUNIOR', texto: (ultima && imageBase64 ? '[imagem] ' : '') + String(m.content || '') }
      })
      situacaoF = (firstName ? 'Nome dela: ' + firstName + '. ' : '') + 'ja e aluna da mentoria e esta falando pelo chat de dentro da plataforma (ja entrou na conta; o sistema ja sabe o e-mail dela)' + (hasActivePlan ? ', com plano de IA ativo' : hidePlans ? ', sem plano de IA (o Junior NAO pode contar que existem planos: ele diz que novos recursos serao liberados em breve, e isso esta certo)' : ', sem plano de IA ativo') + (jaTemExpress ? ', tem a Estrutura Express' : '') + '.'
      for (let volta = 0; volta < 3 && Date.now() - comecoF < 30000; volta++) {
        let correcao = ''
        if (reembolsoNaResposta(reply, false) === 'pedido') {
          if (falouReembolso) break // pedido de verdade: vai para o Breno (logo abaixo)
          correcao = INSTRUCAO_SEM_REEMBOLSO
        } else if (!deOutra && mandaCriarConta(reply)) {
          if (volta === 2) break
          correcao = INSTRUCAO_JA_ESTA_DENTRO
        } else {
          const bolinha = confereBolinhaProdutor(reply, falasF, !!imageBase64) // "Meus Cursos" da Cakto/Kiwify (regra 51)
          if (bolinha === 'certo') break
          const rev = bolinha === 'errado' ? REVISAO_BOLINHA_ERRADA : await revisarResposta({ falas: falasF, rascunho: reply, situacao: situacaoF, imagens: imageBase64 ? [{ type: 'image_url', image_url: { url: imageBase64 } }] : [] })
          if (rev.aprovado) break
          console.log('[chat] fiscal reprovou:', rev.erro)
          const marca = marcaDaCorrecao(rev, volta)
          if (marca === '[[HUMANO]]' || (marca === '[[REEMBOLSO]]' && falouReembolso)) { reply = marca; break }
          if (volta === 2) { if (ERRO_GRAVE.test(rev.erro)) reply = '[[HUMANO]]'; break } // reescreveu duas vezes e continua errado
          correcao = instrucaoDeCorrecao(reply, rev)
        }
        const rN = await responderJunior({ system: systemContent + '\n\n' + correcao, msgs: apiMessages, maxTokens: 800, timeoutMs: 30000, modelo: MODELO_CORRETOR })
        if (!rN.ok || !rN.texto) break
        reply = garantia(rN.texto)
      }
    }
    // TRAVOU (ordem do Breno, 29/12/2026, lib/juniorResolver.ts): antes saia "Anotei o seu pedido aqui", varias vezes seguidas. Agora ele volta
    // na conversa e na base e escreve uma saida de verdade. So vai para o Breno o que depende dele (premio, grupo VIP, conferir pagamento).
    const anteriores = messages.filter(function(m) { return m.role === 'assistant' }).map(function(m) { return String(m.content || '') })
    let naoAchouSaida = false
    let jaTentouSaida = false
    const pedidoResolver = function(): PedidoResolver {
      return {
        gerar: async function(instrucao, modelo) { const g = await responderJunior({ system: systemContent + '\n\n' + instrucao, msgs: apiMessages, maxTokens: 800, timeoutMs: 30000, modelo }); return g.ok ? g.texto : '' },
        arrumar: function(t) { return garantia(limparRespostaChat(t)) },
        serve: function(t) { return !(hidePlans && /\b(starter|premium|plano\s+(pro|de\s+ia|mensal)|assinatura)\b/i.test(t)) && !(!deOutra && mandaCriarConta(t)) },
        falas: falasF, situacao: situacaoF, anteriores, limite: comecoF + 70000,
        imagens: imageBase64 ? [{ type: 'image_url', image_url: { url: imageBase64 } }] : [],
      }
    }
    const outraSaida = async function(): Promise<string> {
      if (!jaTentouSaida) { jaTentouSaida = true; const s = await resolverDeVerdade(pedidoResolver()); if (s) return s }
      return perguntaDeSeguranca(anteriores)
    }
    if (reply && rj.ok && (reply.indexOf('[[HUMANO]]') >= 0 || dizQueAnotou(reply))) {
      const d = await destravar(reply, pedidoResolver())
      if (d.travou) { jaTentouSaida = true; naoAchouSaida = d.falhou; console.log('[chat] travou, procurou outra saida' + (d.falhou ? ' (nao achou)' : '')) }
      reply = (d.texto || 'Me conta em qual parte você parou, que a gente continua daí.') + (d.humano ? ' [[HUMANO]]' : '')
    }
    // Anti-repeticao (igual ao WhatsApp): nao manda de novo o que o Junior ja disse nesta conversa
    if (reply && rj.ok) {
      let rep = tirarRepetido(reply, anteriores)
      if (rep.todoRepetido) {
        const extra = systemContent + '\n\nATENCAO (PRIORIDADE MAXIMA): a sua resposta ficou igual a uma mensagem que voce JA mandou nesta conversa. NAO repita. Releia a ULTIMA mensagem da pessoa e responda especificamente a ela, com outras palavras.'
        const r2 = await responderJunior({ system: extra, msgs: apiMessages, maxTokens: 800, variar: true, timeoutMs: 30000 })
        if (r2.ok && r2.texto) { reply = r2.texto; rep = tirarRepetido(reply, anteriores) }
        if (rep.todoRepetido) { reply = (await outraSaida()) || 'Me conta com as suas palavras o que está acontecendo agora, que eu te ajudo.'; rep = tirarRepetido(reply, anteriores) }
      }
      if (rep.repetiu && rep.texto && !rep.todoRepetido) reply = rep.texto
    }
    if (rj.ok && !deOutra && mandaCriarConta(reply)) reply = RESPOSTA_JA_ESTA_DENTRO
    // REEMBOLSO na resposta (ordem do Breno): o Junior nunca fala de reembolso. Marca [[REEMBOLSO]] ou "cuidando do pedido" (anotar,
    // perguntar o motivo, encaminhar...): nao responde e a conversa vai para o Breno. Se so citou reembolso/garantia, essas frases saem.
    if (reply && rj.ok) {
      reply = garantia(reply)
      let rr = reembolsoNaResposta(reply, false)
      // Ninguem falou de reembolso, compra em dobro nem cancelamento: a conversa nao vai para o Breno; so tira essas frases da resposta
      if (rr === 'pedido' && !falouReembolso) { reply = reply.split('[[REEMBOLSO]]').join('').trim(); rr = 'citou' }
      if (rr === 'pedido') {
        const dbR: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
        await passarChatParaBrenoPorReembolso(dbR, user.id)
        return { reply: '', ok: false, reembolso: true }
      }
      if (rr === 'citou') reply = tirarFrasesDeReembolso(reply) || 'Me conta com as suas palavras o que está acontecendo, que eu te ajudo.'
    }
    if (jaConversando && reply) {
      // Trava: tira a saudacao do comeco e o "como posso te ajudar?" repetido
      let t = reply.replace(/^\s*(?:Opa|Ol[aá]|Oi|A paz do Senhor|Bom dia|Boa tarde|Boa noite)(?:\s*,?\s*[A-Za-zÀ-ÿ]+)?\s*[!,.]+\s*/i, '')
      t = t.replace(/(^|\n|[.!?]\s+)\s*(?:Tudo bem\??\s*)?(?:Me conta\s+)?como\s+(?:eu\s+)?posso\s+(?:te\s+)?ajudar[^.!?\n]*[.!?]?/gi, '$1').trim()
      reply = t || 'Estou aqui sim! Me conta onde você parou que eu continuo te ajudando.'
    }
    // Trava (caso Leuziane, 15/12/2026): afiliado nunca e mandado "Adicionar Produto" (isso e virar produtor)
    if (reply && !jaTemExpress && !conversaDeProdutor(p.messages.map(function(m: any) { return { direction: m.role === 'user' ? 'in' : 'out', body: typeof m.content === 'string' ? m.content : '' } }))) reply = corrigirAfiliadoAdicionarProduto(reply)
    if (!rj.ok || !reply) {
      const motivo = rj.via + ' ' + rj.status + ' ' + rj.motivo
      console.error('[chat] IA sem resposta:', motivo)
      const st = rj.status
      const foraDoAr = !rj.ok && (st === 0 || st === 401 || st === 403 || st === 429 || st >= 500)
      if (profileResult.data?.is_admin === true) return { reply: 'Não consegui gerar uma resposta. Tente novamente.\n\n[Aviso so para o admin] IA respondeu: ' + motivo, ok: false, foraDoAr }
      // IA fora do ar (sem credito ou caida): o aluno nao recebe mensagem de erro. A fala dele fica guardada e o robo do servidor
      // (app/api/chat/auto/run) responde quando a IA voltar. Outro erro: pede, com calma, para mandar de novo.
      return { reply: foraDoAr ? '' : 'Não consegui responder agora. Pode mandar de novo?', ok: false, foraDoAr }
    }
    // O Junior marcou que precisa do Breno (caso que ele nao resolve): no site nao existe "passar a conversa", entao o Breno recebe o aviso
    let pediuHumano = reply.indexOf('[[HUMANO]]') >= 0
    // Premio ou dinheiro para a pessoa: o Junior nao paga nem promete; o Breno responde
    if (prometePagarPessoa(reply)) { reply = RESPOSTA_PREMIO; pediuHumano = true }

    // O Junior pediu para conferir a assinatura (plano da plataforma): o sistema confere o pagamento, libera se estiver certo e escreve a resposta
    if (pediuConsultarCompra(reply)) {
      // Consulta nos relatorios de vendas (Hubla e Cakto): quem escreve a resposta e o sistema
      const dbC: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      const dm = dadosDaMarcaCompra(reply)
      const resC = await consultarCompraPeloJunior(dbC, { emails: dm.emails, telefones: dm.telefones, jaTemConta: 'Você já está dentro da sua conta, então não precisa criar outra. 🙏' })
      reply = resC.texto
      if ((resC as any).humano) pediuHumano = true
    } else if (pediuVerificarAssinatura(reply) && !pediuLiberarExpress(reply)) {
      const db2: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
      const resA = await verificarAssinaturaPeloJunior(db2, { conta: user.email || '', origem: 'chat', emails: emailsDaMarcaAssinatura(reply) })
      reply = resA.texto
      if ((resA as any).humano) pediuHumano = true
      // O sistema ja tinha dito isso e a pessoa insiste que pagou: nao repete a conferencia, quem confere e o Breno
      if (!pediuHumano && tirarRepetido(reply, anteriores).todoRepetido) { reply = BRENO_CONFERE; pediuHumano = true }
    } else if (pediuLiberarExpress(reply)) {
      if (jaTemExpress) {
        reply = 'O seu acesso à Estrutura Express já está liberado nesta conta. Atualize a página (ou saia e entre de novo) e abra o menu "Estrutura Express" na barra lateral.'
      } else {
        const db: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
        const res = await liberarExpressPeloJunior(db, { conta: user.email || '', origem: 'chat' })
        reply = res.texto
        if ((res as any).humano) pediuHumano = true
      }
    } else {
      // Mesma conduta do WhatsApp: sem ** e no maximo 3 passos por mensagem. Se a limpeza tirar tudo (ex.: so promessa de equipe ou so a marca),
      // vai um texto neutro: antes voltava o texto cru, com a frase proibida ou a marca aparecendo para o aluno.
      reply = limparRespostaChat(removerMarcaCompra(removerMarcaAssinatura(removerMarcaExpress(reply))))
      if (!reply.trim()) reply = pediuHumano ? BRENO_CONFERE : (await outraSaida()) || 'Me conta com as suas palavras o que está acontecendo, que eu te ajudo.'
      // Trava (15/12/2026): resposta quebrada pelos filtros ("Siga estes passos:" sem os passos, "1." sozinho) nunca sai assim
      if (respostaQuebrada(reply)) reply = consertarQuebrada(reply) || 'Me conta com as suas palavras o que você está tentando fazer agora, que eu te digo o próximo passo.'
    }
    // Sobrou so "Como posso te ajudar?" para quem ja disse o que queria: escreve uma resposta de verdade
    const ultFala = String(messages.length ? messages[messages.length - 1].content || '' : '').trim()
    if (!pediuHumano && soOferecAjuda(reply) && (ultFala.indexOf('?') >= 0 || ultFala.length > 25)) reply = (await outraSaida()) || reply
    // O caso ja esta com o Breno e a pessoa perguntou de novo: nao repete a mesma frase
    if (pediuHumano && tirarRepetido(reply, anteriores).todoRepetido) reply = tirarRepetido(BRENO_JA_SABE, anteriores).todoRepetido ? (await outraSaida()) || BRENO_JA_SABE : BRENO_JA_SABE
    if (pediuHumano || naoAchouSaida) {
      try {
        const dbH: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
        await avisarBrenoCasoDoChat(dbH, user.id)
      } catch (e) { /* o aviso e so conforto */ }
    }
    // Nenhuma marca interna chega no aluno e nada de nome solto no comeco ("Prisciana. Me conta...")
    reply = semNomeSoltoNoComeco(reply.replace(/\[\[[^\]]*\]\]/g, '').replace(/[ \t]{2,}/g, ' ').trim(), firstName)
    // Trava (ordem do Breno, 29/12/2026): "anotei o seu pedido" e parecidos nunca saem, venham do modelo ou de um texto do sistema
    reply = semAnotacao(reply, anteriores, pediuHumano)
    return { reply, ok: !!reply }
}
