// REVISOR DO JUNIOR (ordem do Breno, 22/12/2026, caso Mari Orleide: "Ele nao respondeu nada com nada... corrija para que ele pare de
// cometer erros. Todo dia comete erros.").
// Antes de a resposta sair, um "fiscal" (outra chamada de IA, com instrucao curta) le a conversa e o rascunho e so deixa passar se ele
// responde o que a pessoa disse, nao contradiz a conversa e nao inventa nada. Reprovou: o Junior escreve de novo sabendo qual foi o erro.
// Aqui tambem ficam as travas fixas dos erros que se repetiam: reembolso sem ninguem ter pedido, frase cortada no meio, promessa de
// premio ou de Pix para a pessoa, e-mail no lugar do nome e gente que ja pagou sendo tratada como quem nunca comprou.
import Anthropic from '@anthropic-ai/sdk'

function semAcento(s: string): string { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() }

// ---------- Regra curta que entra no fim das instrucoes (WhatsApp e chat do site) ----------
export const REGRA_CONFERIR_ANTES = `# CONFIRA ANTES DE ENVIAR (PRIORIDADE MAXIMA, ORDEM DO BRENO 22/12/2026)
1. Leia as ultimas mensagens e responda a ULTIMA coisa que a pessoa disse. "Cheguei", "voltei", "pronto", "e ai?" = ela esta retomando o assunto que ficou aberto: continue de onde parou. NUNCA responda "como posso te ajudar?" para quem ja disse o que precisa.
2. As pessoas escrevem com erros e o audio pode vir transcrito errado: entenda pelo contexto (ex.: "ja peguei pelo link" depois de falar da mentoria = "ja PAGUEI pelo link"). Se ficar em duvida de verdade, faca UMA pergunta curta sobre isso.
3. Quem disse que ja pagou, ja comprou ou mandou comprovante NUNCA recebe preco, link de pagamento nem convite para comprar o que ja comprou: o proximo passo dela e o acesso.
4. "Ja comprei varias mentorias" ou "comprei o curso de outra pessoa" fala dos OUTROS, nao da nossa mentoria: nao trate como compra daqui.
5. Voce NAO paga nem manda dinheiro, Pix ou premio para ninguem, nao confirma chave Pix da pessoa e nao diz quando ela vai receber. Se o assunto for premio ou dinheiro que ela espera receber do Breno, responda so com a marca [[HUMANO]]. (Duvida sobre o RANKING da plataforma, os pontos e os premios do ranking: responda pela base, como sempre.)
6. Depois desta mensagem voce NAO faz mais nada sozinho. Nunca escreva "um momento", "vou verificar", "vou resolver agora", "ja te mando": resolva NESTA mensagem (instrucao, resposta, pergunta certa ou a marca interna certa).
7. Comprovante de pagamento NAO e pedido de reembolso. So use [[REEMBOLSO]] quando a pessoa pedir o dinheiro de volta, disser que pagou duas vezes ou pedir para cancelar.
8. Nunca prometa resultado ("voce vai vender", "pode gerar resultados como esse").
9. Se ela disse que ja fez o que voce mandou e nao funcionou, NAO mande a mesma orientacao de novo.
10. A conta da Kiwify e a da Cakto sao separadas da nossa plataforma: para entrar LA, ela usa o e-mail que cadastrou LA (nunca diga "o e-mail da compra"). O aplicativo "Cakto Aluno" e so para assistir curso comprado: quem vai vender usa o "Cakto" (painel). Entrou NA CAKTO ou NA KIWIFY e so apareceu "Meus Cursos" ou "Acessar Conteudo": bolinha do perfil no canto de cima, do lado direito > "Criar conta de produtor" ou "Acessar painel do produtor" (regra 51). O "Painel do Aluno" e o menu da NOSSA plataforma: quem esta nele esta no lugar certo, e ai nao existe bolinha nem produtor; o proximo passo e o da jornada.
11. Termine todas as frases. Nada de titulos com ###.
12. VOCE NAO ANOTA PEDIDO, VOCE RESOLVE (ORDEM DO BRENO 29/12/2026: "Nao tem que ficar anotando pedido nada, nao. Tem que resolver o problema da pessoa. Nunca mais ele tem que falar isso."). PROIBIDO escrever "anotei", "anotado", "vou anotar", "registrei", "deixei registrado" ou "deixei separado": ninguem pega esse pedido depois. Se o que voce mandou nao funcionou, escolha UMA saida agora: outro caminho da base; deixar essa etapa para depois e dizer o que ela faz agora; a verdade sobre o que nao da para fazer, com o que da no lugar; ou UMA pergunta especifica que ainda nao foi feita. A marca [[HUMANO]] e so para o que depende do proprio Breno (premio, grupo VIP do Premium, pagamento que o sistema nao achou depois do comprovante).
13. ONDE COLOCAR A CONTA DO BANCO PARA RECEBER AS VENDAS ("minha informacao bancaria", "minha conta pra receber", "sacar"): e no menu "Financeiro", abrindo pelo NAVEGADOR, e NAO em "Ajustes" nem no aplicativo. Cakto: https://app.cakto.com.br/dashboard/financial . Kiwify: https://dashboard.kiwify.com.br/login > "Financeiro" > "Dados bancários". Responda direto com o caminho da plataforma que ja apareceu na conversa; se nenhuma apareceu, mande os dois caminhos (nao pergunte qual e). A conta tem que ser do mesmo CPF.`

// Para quem o sistema nao reconhece no numero de Recuperacao (aluno antigo que escreve de outro numero, por exemplo)
export const REGRA_PODE_SER_ALUNA = `# E SE ELA JA FOR ALUNA? (ORDEM DO BRENO 22/12/2026, caso Mari Orleide)
O sistema so reconhece a pessoa pelo numero do WhatsApp. Ela pode ser aluna e estar escrevendo de outro numero. Se ela falar como quem JA esta dentro (o site dela, a pagina dela, os anuncios ou criativos que ela fez, o grupo de alunos, as aulas, "o aplicativo nao abre", "voltei", "consegui recuperar meu WhatsApp"), NAO venda a mentoria para ela e nao mande preco nem link de pagamento. Acolha em uma frase o que ela contou e pergunte so isto: "Você já é aluna da mentoria? Se sim, me passa o e-mail que você usa para entrar na plataforma."`

// ---------- Travas fixas ----------

// A pessoa mesma falou de dinheiro de volta, compra em dobro ou cancelamento? Sem isso, a resposta do modelo NUNCA dispara as mensagens de
// reembolso (caso Mari Orleide, 21/12/2026: ela mandou o comprovante da compra e recebeu as mensagens de reembolso).
export function pessoaFalouDeReembolso(falasDaPessoa: string[]): boolean {
  const t = semAcento((falasDaPessoa || []).join(' \n '))
  return /reembols|reenbols|rembols|estorn|extorn|devolu|devolv|devolver|ressarc|dinheiro\s+de\s+volta|valor\s+de\s+volta|quero\s+(o\s+)?meu\s+dinheiro|cancel|desisti|desisto|desistir|desistencia|arrepend|(2|duas|dois)\s*(x|vez|vezes|pagament|compra|cobranc)|em\s+dobro|duplicad|duplicid|procon|\bgolpe\b|enganad|justica|advogad/.test(t)
}

// Falas recentes da pessoa (ate 20, dos ultimos 30 dias)
export function falasRecentesDaPessoa(linhas: any[]): string[] {
  const limite = Date.now() - 30 * 86400000
  return (linhas || []).filter(function(m: any) { return m.direction === 'in' && (!m.created_at || new Date(m.created_at).getTime() >= limite) }).slice(-20).map(function(m: any) { return String(m.body || '') })
}

export const INSTRUCAO_SEM_REEMBOLSO = 'ATENCAO (PRIORIDADE MAXIMA): a pessoa NAO pediu reembolso, NAO disse que pagou duas vezes e NAO pediu para cancelar nada. NAO use a marca [[REEMBOLSO]] e nao fale de reembolso nem de cancelamento (se ela perguntou da garantia, responda: sao 30 dias de garantia). Releia a ultima mensagem dela e responda a ISSO. Se ela mandou um comprovante de pagamento, ela PAGOU: diga em uma frase que recebeu e siga para o acesso.'

// Nome guardado no WhatsApp ou no cadastro que nao e nome de gente (e-mail, telefone, link): nao usa ("A paz do Senhor, fulana@gmail.com!")
export function nomeDePessoa(nome: string | null | undefined): string {
  const n = String(nome || '').trim()
  if (!n || /@|https?:|www\.|\.com\b/i.test(n)) return ''
  if (/\d/.test(n.split(/\s+/)[0])) return '' // codigo no lugar do nome ("benmes-hYd-9ven")
  const letras = n.replace(/[^A-Za-zÀ-ÿ]/g, '')
  if (letras.length < 2 || (n.match(/\d/g) || []).length > letras.length) return ''
  return n
}

// O rascunho promete pagar, mandar Pix ou liberar premio para a pessoa (caso real de 19/12/2026: "Vou enviar o valor de R$500 para a chave Pix...")
export function prometePagarPessoa(texto: string): boolean {
  const t = semAcento(texto)
  if (/ranking/.test(t) && !/\b(vou|irei)\b/.test(t)) return false // explicar o ranking da plataforma pode
  if (/(liber\w*|envi\w*|mand\w*|receb\w*|pag\w*|link|chave)[^.!?\n]{0,40}\bpremio\b|\bpremio\b[^.!?\n]{0,60}(sera\s+(enviado|pago|liberado)|e\s+enviado|voce\s+(vai\s+|ira\s+)?receb|na\s+sua\s+conta)/.test(t)) return true
  return /\b(vou|irei)\s+(te\s+)?(enviar|mandar|transferir|depositar|pagar)\s+(o\s+|um\s+|esse\s+|os\s+)?(pix|dinheiro|valor\s+de\s+r\$|r\$)/.test(t)
}
export const RESPOSTA_PREMIO = 'Sobre isso, quem cuida é o próprio Breno, e a resposta vem por aqui mesmo. 🙏'

// Titulos de markdown (###) nao existem no WhatsApp
export function semTitulos(texto: string): string {
  return String(texto || '').replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
}

// Frase que os filtros deixaram pela metade ("Assista a aula e,", "Assim que tiver,"): fecha ou tira o pedaco solto.
// Devolve '' quando nao sobra nada que preste.
export function fecharFraseCortada(texto: string): string {
  const linhas = String(texto || '').split('\n')
  const saida: string[] = []
  for (const linha of linhas) {
    let l = linha.replace(/[ \t]+$/, '')
    if (!l.trim()) { saida.push(l); continue }
    if (/[,;]\s*$/.test(l) || /[a-zà-ú,"”)]\s+(e|ou|mas|porque|quando|se)\s*,?\s*$/i.test(l)) {
      l = l.replace(/[\s,;]*\b(e|ou|mas|porque|quando|se)?\s*[,;]*\s*$/i, '')
      // Sobrou so o comeco de uma condicao ("Assim que tiver", "Quando voce acessar")? Essa frase sai inteira.
      const frases = l.split(/(?<=[.!?…])\s+/)
      const ult = (frases[frases.length - 1] || '').trim()
      if (/^(assim\s+que|quando|se|caso|depois\s+que|enquanto)\b/i.test(ult) && ult.indexOf(',') < 0) frases.pop()
      l = frases.join(' ').trim()
      if (l && !/[.!?…:]$/.test(l)) l = l + '.'
    }
    saida.push(l)
  }
  return saida.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

// ---------- Fiscal (IA) ----------

export type FalaRevisor = { quem: 'PESSOA' | 'JUNIOR' | 'EQUIPE' | 'SISTEMA'; texto: string; em?: string | null }
export type Revisao = { aprovado: boolean; erro: string; explicacao: string; corrigir: string; falhou?: boolean }

const APROVADO: Revisao = { aprovado: true, erro: '', explicacao: '', corrigir: '' }

// Modelo do fiscal. Trocar aqui (o teste com as conversas reais de 22/12/2026 esta descrito no AGENTS.md).
export const MODELO_REVISOR: string = 'gpt-6-luna'
// Quem escreve de novo a resposta reprovada (o gpt-4o-mini costumava repetir o mesmo erro mesmo avisado)
export const MODELO_CORRETOR: string = 'gpt-6-luna'

const INSTRUCAO_FISCAL = `Voce e o FISCAL das respostas do Junior, o atendente de IA da Mentoria Cristao Prospero (ensina cristaos a vender produtos digitais com anuncios no Facebook). Quem escreve sao pessoas leigas, muitas idosas, com erros de escrita e audios transcritos.
Voce recebe a conversa e o RASCUNHO que o Junior quer mandar agora. Diga se o rascunho pode sair. Reprove SOMENTE quando houver um dos erros abaixo, de forma clara:

NAO_RESPONDE: nao responde a ultima mensagem da pessoa, responde outra coisa, ou devolve "como posso ajudar?" para quem ja disse o que precisa ou esta retomando um assunto ("cheguei", "voltei", "pronto").
ESQUECEU: contradiz ou ignora algo que ja foi dito, ou pede de novo um dado que a pessoa ja deu (e-mail, plano, o que aparece na tela).
NOME_ERRADO: chama a pessoa por um nome diferente do nome dela (informado na SITUACAO).
JA_PAGOU: fala preco, manda link de pagamento, pergunta se quer comprar ou vende para quem disse que ja pagou ou ja comprou ESTE produto, ou mandou comprovante. Vale tambem escrito com erro: "ja peguei pelo link" = "ja paguei pelo link".
JA_E_ALUNA: vende ou explica a mentoria do zero para quem fala como quem ja esta dentro (o site dela, os anuncios dela, o grupo de alunos, as aulas, o aplicativo que nao abre).
OUTRA_COMPRA: trata como compra nossa quando a pessoa falou que comprou mentoria ou curso de OUTRAS pessoas.
INVENTOU: promete premio, dinheiro, Pix ou pagamento para a pessoa; garante venda ou resultado (tambem "pode gerar resultados como esse"); afirma que algo foi feito, liberado ou conferido sem isso ter acontecido na conversa. Voce NAO conhece os menus, precos, quantidades e recursos da plataforma: nunca reprove por achar que um dado desses esta errado ou que "nao foi confirmado na conversa".
PROMESSA_VAZIA: diz que vai fazer algo depois ("um momento", "vou verificar", "vou resolver agora", "ja te mando") e nao entrega nada nesta mensagem, ou diz que "anotou", "registrou" ou "deixou separado" o pedido, o caso ou a mensagem da pessoa (isso nao existe: ele tem que resolver). O Junior nao faz nada depois de responder.
REPETE: manda de novo a mesma orientacao ou pergunta que a pessoa ja disse que fez, que nao funcionou ou que ja respondeu. Se ela continua com o MESMO problema depois de 3 ou mais orientacoes do Junior, qualquer nova versao da mesma orientacao e REPETE.
REEMBOLSO: fala de reembolso, devolucao ou cancelamento, ou usa a marca [[REEMBOLSO]], sem a pessoa ter pedido isso.
TELA_ERRADA: (so quando ha imagem) manda clicar em algo que contradiz o que aparece na imagem.
CORTADA: frase sem final, lista anunciada que nao vem.
FATO_ERRADO: contraria um destes fatos: (a) os produtos do menu "Produtos em Alta" sao vendidos pela Cakto ou pela Kiwify: o aluno TEM conta nas duas e se afilia clicando em "Quero me afiliar" (usar a conta que ele ja tem na Cakto ou na Kiwify esta CERTO); o aplicativo "Cakto Aluno" e so para assistir curso comprado, nao serve para quem vai vender; o "Painel do Aluno" e o menu inicial da NOSSA plataforma (mcpia.site): quem esta nele segue a jornada (Plataformas, Produtos em Alta, criativos, Vendendo no Automatico) e NAO deve ser mandado tocar em bolinha do perfil nem em conta de produtor; so quem entrou NA CAKTO ou NA KIWIFY e caiu na tela "Meus Cursos" ("Acessar Conteudo", nenhum curso) deve tocar na bolinha do perfil, no canto de cima do lado direito, e escolher "Criar conta de produtor" ou "Acessar painel do produtor": print com o endereco cakto.com.br ou kiwify.com.br, ou com "Area do Aluno" junto de "Meus Cursos" ou "Acessar Conteudo", e essa tela (nao e a nossa) e a resposta certa e a bolinha do perfil, mesmo que a conversa estivesse em outro passo (mas quem abriu "Meus Cursos" procurando as AULAS DA MENTORIA deve ouvir que as aulas ficam na nossa plataforma, https://www.mcpia.site/, e ai a bolinha esta ERRADA); esta orientacao esta CERTA tambem para afiliado (e so o nome do painel de vendas), e mandar tocar em "Acessar Conteudo" ou procurar o produto em "Meus Cursos" esta ERRADO; (b) para ENTRAR na Kiwify ou na Cakto a pessoa usa o e-mail que cadastrou la, nunca "o e-mail da compra"; (c) produto de afiliado NAO e cadastrado de novo em outra plataforma; (d) "Criar anuncio" nao cria Pixel; (e) "Criativos Manuais" ensina a fazer criativos (imagem e video), nao pagina de vendas; (f) as aulas da mentoria ficam so na nossa plataforma (mcpia.site), nao mais na Kiwify; (g) a conta do banco para RECEBER as vendas e colocada no menu "Financeiro" da Cakto ou da Kiwify, abrindo pelo navegador: mandar em "Ajustes" ou no aplicativo esta ERRADO, e so perguntar em qual plataforma ela esta, sem mandar o caminho, e NAO_RESPONDE; (h) a garantia da compra da mentoria e de 30 dias: dizer 7 dias esta ERRADO, e responder "São 30 dias de garantia" para quem perguntou da garantia esta CERTO (nao e REEMBOLSO nem INVENTOU).

NAO sao erros (aprove): tom, tamanho, falta ou excesso de carinho, emoji, assunto que poderia ser mais completo; marcas entre [[ ]] (sao comandos internos que o sistema executa: com [[LIBERAR_CADASTRO...]], [[CONSULTAR_COMPRA...]], [[LIBERAR_EXPRESS...]], [[VERIFICAR_ASSINATURA...]], [[JA_COMPROU]] ou [[HUMANO]] o rascunho pode ser so a marca); resposta curta de despedida para quem so agradeceu ou confirmou; cumprimentar de volta quem so cumprimentou; mandar o link quando a pessoa pediu; dizer que vai mandar prints/imagens ou que a chave Pix vai na proxima mensagem (o sistema manda sozinho logo em seguida); a explicacao oficial do Breno sobre como funciona a mentoria (o aplicativo Cristao Prospero, produtos em alta, vender no automatico sem aparecer nem postar no Instagram, comecar com uns R$ 10 por dia de anuncio, a previsao do Breno de R$ 200 por dia quando dita como previsao e nao como garantia); mensagens automaticas (SISTEMA) sem ligacao com o rascunho; dizer que quem confere, libera ou responde e o proprio Breno, por aqui mesmo, quando o assunto e premio, grupo VIP, oferta com outro valor ou pagamento que o sistema nao achou.
Na duvida, APROVE.

COMO PREENCHER "corrigir":
- O Junior E o suporte e responde sozinho. NUNCA escreva para procurar o suporte, o atendimento humano, a Cakto, a Kiwify ou o Breno. Ele tambem NAO desiste nem "anota o pedido": se o problema continua depois de varias tentativas ou a pessoa esta irritada, diga qual e a saida DIFERENTE (outro caminho, deixar essa etapa para depois e seguir, a verdade sobre o que nao da para fazer, ou UMA pergunta especifica que falta).
- So premio ou dinheiro que ela espera receber do Breno: escreva exatamente: responder so com a marca [[HUMANO]].
- A pessoa pediu o dinheiro de volta, disse que pagou duas vezes ou pediu para cancelar: escreva exatamente: responder so com a marca [[REEMBOLSO]].
- JA_E_ALUNA e o sistema nao achou a compra: perguntar so "Você já é aluna da mentoria? Se sim, me passa o e-mail que você usa para entrar na plataforma."
- JA_PAGOU: dizer que entendeu que ela ja pagou e pedir o comprovante (print) ou o e-mail da compra, se ela ainda nao mandou. Nada de preco nem link.
- Senha ou cadastro que nao funcionou, e o e-mail ja esta na conversa: escreva: responder so com a marca [[LIBERAR_CADASTRO: e-mail dela]].
- Nos outros casos, diga o que a resposta precisa dizer, sem inventar dado da plataforma.

Responda SOMENTE um JSON:
{"ultima_mensagem": "o que a pessoa quer agora, em uma frase", "aprovado": true ou false, "erro": "CODIGO ou vazio", "explicacao": "por que, em uma frase", "corrigir": "o que a resposta certa precisa dizer, em ate 2 frases, usando so fatos da conversa; vazio se aprovado"}`

function hora(em?: string | null): string {
  if (!em) return ''
  const d = new Date(em)
  if (!isFinite(d.getTime())) return ''
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(', ', ' ') + ' '
}

function lerJson(txt: string): any {
  const s = String(txt || '')
  const i = s.indexOf('{'), f = s.lastIndexOf('}')
  if (i < 0 || f <= i) return null
  try { return JSON.parse(s.slice(i, f + 1)) } catch (e) { return null }
}

async function chamarFiscal(modelo: string, system: string, texto: string, imagens: any[], timeoutMs: number): Promise<any> {
  if (/^claude/.test(modelo)) {
    if (!process.env.ANTHROPIC_API_KEY) return null
    const c = new Anthropic({ maxRetries: 0 })
    const blocos: Anthropic.ContentBlockParam[] = [{ type: 'text', text: texto }]
    for (const p of imagens) {
      const mm = String(p?.image_url?.url || '').match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/)
      if (mm) blocos.push({ type: 'image', source: { type: 'base64', media_type: mm[1] as 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif', data: mm[2] } })
    }
    const r = await c.messages.create({ model: modelo, max_tokens: 1200, system, messages: [{ role: 'user', content: blocos }], output_config: { effort: 'low' } }, { timeout: timeoutMs })
    return lerJson(r.content.map(function(b) { return b.type === 'text' ? b.text : '' }).join(''))
  }
  const classico = /^gpt-4/.test(modelo)
  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modelo,
      response_format: { type: 'json_object' },
      ...(classico ? { temperature: 0, max_tokens: 350 } : { max_completion_tokens: 2000 }),
      messages: [{ role: 'system', content: system }, { role: 'user', content: imagens.length ? [{ type: 'text', text: texto }, ...imagens] : texto }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const j: any = await resp.json().catch(function() { return null })
  if (!resp.ok) { console.error('[junior-fiscal] ' + modelo + ' ' + resp.status + ' ' + String(j?.error?.code || j?.error?.type || '')); return null }
  return lerJson(String(j?.choices?.[0]?.message?.content || ''))
}

// Confere o rascunho. Se o fiscal falhar (fora do ar, demora), a resposta passa: ele nunca deixa a pessoa sem resposta.
export async function revisarResposta(p: { falas: FalaRevisor[]; rascunho: string; situacao?: string; imagens?: any[]; modelo?: string; timeoutMs?: number }): Promise<Revisao> {
  const rascunho = String(p.rascunho || '').trim()
  if (!rascunho || !rascunho.replace(/\[\[[^\]]*\]\]/g, '').trim()) return APROVADO
  try {
    const falas = (p.falas || []).filter(function(f) { return f.texto.trim() }).slice(-26)
    const conversa = falas.map(function(f) { return hora(f.em) + f.quem + ': ' + f.texto.replace(/\s+/g, ' ').trim().slice(0, 700) }).join('\n')
    const texto = 'SITUACAO DA PESSOA NO SISTEMA: ' + (p.situacao || 'sem informacao') + '\n\nCONVERSA (a ultima mensagem da PESSOA e a que precisa de resposta):\n' + conversa + '\n\nRASCUNHO DO JUNIOR:\n"""' + rascunho.slice(0, 2500) + '"""' + ((p.imagens || []).length ? '\n\n(As imagens que a pessoa mandou por ultimo estao anexadas.)' : '')
    const imagens = (p.imagens || []).filter(function(x) { return x && x.type === 'image_url' }).slice(-2)
    const o = await chamarFiscal(p.modelo || MODELO_REVISOR, INSTRUCAO_FISCAL, texto, imagens, p.timeoutMs || 15000)
    if (!o || typeof o.aprovado !== 'boolean') return { ...APROVADO, falhou: true }
    if (o.aprovado) return APROVADO
    return { aprovado: false, erro: String(o.erro || 'ERRO').slice(0, 40), explicacao: String(o.explicacao || '').slice(0, 400), corrigir: String(o.corrigir || '').slice(0, 600) }
  } catch (e: any) {
    console.error('[junior-fiscal] falhou:', String(e?.message || e).slice(0, 160))
    return { ...APROVADO, falhou: true }
  }
}

// O fiscal mandou responder so com uma marca interna ([[HUMANO]], [[REEMBOLSO]], [[LIBERAR_CADASTRO: ...]])? Usa a marca direto.
// Na primeira volta, orientacao repetida ainda nao vai para o Breno: quem reescreve conhece a base inteira e pode ter outro caminho.
function repetiuOrientacao(r: Revisao): boolean { return /REPETE/.test(r.erro) && /HUMANO/i.test(r.corrigir) }
export function marcaDaCorrecao(r: Revisao, volta = 1): string {
  if (volta === 0 && repetiuOrientacao(r)) return ''
  const m = r.corrigir.match(/\[\[\s*(HUMANO|REEMBOLSO|LIBERAR_CADASTRO\s*:\s*[^\]\s]+@[^\]\s]+)\s*\]\]/i)
  return m ? '[[' + m[1].trim() + ']]' : ''
}
// Erros graves: se nem reescrevendo duas vezes a resposta ficou certa, ela nao sai: o Junior procura outra saida (lib/juniorResolver.ts)
export const ERRO_GRAVE = /INVENTOU|JA_PAGOU|REEMBOLSO|REPETE|PROMESSA_VAZIA/

// Instrucao para o Junior escrever de novo, sabendo o que errou
export function instrucaoDeCorrecao(rascunho: string, r: Revisao): string {
  const certa = /REPETE/.test(r.erro)
    ? 'ela continua com o mesmo problema depois do que voce ja mandou. Releia o que ela contou por ultimo e escolha UMA saida DIFERENTE das que ja apareceram na conversa: outro caminho da base, em 1 a 3 passos; ou deixar essa etapa para depois e dizer o que ela faz agora; ou a verdade sobre o que nao da para fazer, com o que da no lugar; ou UMA pergunta especifica que ainda nao foi feita. Nao invente botao nem menu. Nao use a marca [[HUMANO]] e nao diga que anotou o pedido.' + (r.corrigir && !/\[\[/.test(r.corrigir) ? ' Sugestao de quem conferiu: ' + r.corrigir : '')
    : (r.corrigir || 'responder a ultima mensagem da pessoa, de acordo com o que ja foi dito na conversa')
  return '# SUA RESPOSTA FOI REPROVADA: ESCREVA OUTRA (PRIORIDADE MAXIMA, vale mais que qualquer regra acima)\nVoce ia mandar: "' + String(rascunho || '').replace(/\s+/g, ' ').trim().slice(0, 900) + '"\nO ERRO: ' + (r.explicacao || r.erro) + '\nO QUE A RESPOSTA CERTA PRECISA TER: ' + certa + '\nEscreva agora so a mensagem nova para a pessoa, curta e simples, sem repetir o erro e sem citar esta instrucao. Se a resposta certa for uma marca interna ([[...]]), use a marca.'
}

// ---------- "Meus Cursos" da Cakto/Kiwify (regra 51, ordem do Breno, 27/12/2026) ----------
// Nos testes o fiscal as vezes barrava a orientacao certa (confundia com o "Painel do Aluno" da nossa plataforma). O sistema decide o que e claro:
// 'certo' = a conversa e sobre a Cakto ou a Kiwify e o Junior ainda nao tinha dito isso (sai sem passar pelo fiscal, a nao ser que fale tambem de login, e-mail ou senha);
// 'errado' = ninguem falou delas e nao tem print (escreve de novo); 'conferir' = o fiscal decide, como sempre.
const BOLINHA_PRODUTOR_RE = /(bolinha|perfil)[\s\S]{0,260}(conta de produtor|painel do produtor)/i
const CAKTO_KIWIFY_RE = /\b(ca[kc]to|c[aá]cto|kiw\w*|kiu\w*|qu?i\w?fi|quiu\w*)\b|meus cursos|nenhum curso|acessar conte[uú]do|conta de (comprador|produtor)|painel do produtor/i
const QUER_AULAS_RE = /\baulas?\b|\bmentoria\b|assistir|crist[aã]o pr[oó]spero/i // procura as aulas da mentoria: ficam no mcpia.site, quem decide e o fiscal
export function confereBolinhaProdutor(texto: string, falas: FalaRevisor[], temImagem: boolean): 'certo' | 'errado' | 'conferir' {
  if (!BOLINHA_PRODUTOR_RE.test(String(texto || ''))) return 'conferir'
  if (/e-?mail|senha|login/i.test(texto)) return 'conferir'
  const ultimas = (falas || []).slice(-10)
  if (ultimas.some(function(f) { return f.quem !== 'PESSOA' && BOLINHA_PRODUTOR_RE.test(f.texto) })) return 'conferir'
  if (ultimas.filter(function(f) { return f.quem === 'PESSOA' }).slice(-3).some(function(f) { return QUER_AULAS_RE.test(f.texto) })) return 'conferir'
  if (ultimas.some(function(f) { return CAKTO_KIWIFY_RE.test(f.texto) })) return 'certo'
  return temImagem ? 'conferir' : 'errado'
}
export const REVISAO_BOLINHA_ERRADA: Revisao = { aprovado: false, erro: 'TELA_ERRADA', explicacao: 'voce mandou tocar na bolinha do perfil e escolher conta ou painel de produtor, mas a pessoa nao esta na Cakto nem na Kiwify. O "Painel do Aluno" e o menu da NOSSA plataforma e ela esta no lugar certo.', corrigir: 'responder o que ela perguntou e dizer so o proximo passo da jornada dela, sem bolinha do perfil e sem falar de produtor' }
