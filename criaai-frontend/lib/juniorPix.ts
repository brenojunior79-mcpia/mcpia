// Pagamento do plano por Pix (ordem do Breno): o plano da plataforma e so no cartao (Hubla), mas quem quiser pode pagar no Pix do Breno.
// O Junior manda a chave SOZINHA numa mensagem (para a pessoa copiar), pede o comprovante e o SISTEMA confere e libera o plano.
// Quem libera e este arquivo (nunca a IA): le o comprovante, confere valor/destinatario/data, bloqueia comprovante repetido e guarda tudo em pix_comprovantes.

import { MODELO_FORTE, MODELO_FORTE_RESERVA, limites } from '@/lib/modelosIA'
import { createHash } from 'crypto'
import { LINK_PLATAFORMA } from '@/lib/juniorAssinatura'
import { avisarAdminUmaVez, montarAviso } from '@/lib/pushAdmin'

export const CHAVE_PIX = '37999521440'
export const MARCA_PIX = '[[CHAVE_PIX]]'
export const SEPARADOR_PARTE = '[[PARTE]]'
const DIAS_VALIDADE_PIX = 31
const HORAS_FLUXO = 72 // a chave foi enviada ha menos de 72h
const HORAS_COMPROVANTE = 48 // o Pix precisa ter sido feito nas ultimas 48h

const PRECOS: { nome: string; valor: number }[] = [
  { nome: 'Starter', valor: 39.9 },
  { nome: 'Pro', valor: 49.9 },
  { nome: 'Premium', valor: 79.9 },
]

// Plano pelo valor do Pix. Aceita ate R$ 0,99 a menos (ex.: R$ 79,00 = Premium), porque muita gente arredonda o valor no Pix
// (ordem do Breno, 21/12/2026, caso Elza: pagou R$ 79,00 e o sistema disse que nao batia com nenhum plano).
function planoDoValor(v: number): { nome: string; valor: number } | undefined {
  return PRECOS.find(function(x) { return v <= x.valor + 0.005 && v >= x.valor - 0.995 })
}

export const REGRA_PIX = `# PAGAMENTO DO PLANO NO PIX (ORDEM DO BRENO - PRIORIDADE MAXIMA, sobrepoe a base)
- O plano da plataforma (Starter R$ 39,90, Pro R$ 49,90, Premium R$ 79,90) e pago no CARTAO DE CREDITO pelo link do plano. Esse e o jeito normal.
- So fale de Pix se a PESSOA pedir para pagar no Pix (ou disser que nao tem cartao / o cartao nao passa). Nunca ofereca o Pix antes.
- Se ela quiser pagar no Pix e ainda nao disse qual plano: pergunte so qual plano (Starter, Pro ou Premium) com os valores.
- Quando ela escolher o plano, responda com um texto curto dizendo: o valor do plano; que o Pix e para Breno Junio de Souza, Banco Inter, chave celular; que a chave vai na proxima mensagem para ela copiar; e que depois de pagar ela manda o comprovante (print ou PDF) aqui na conversa que voce libera o plano. No FIM desse texto escreva a marca ${MARCA_PIX}. O sistema coloca a chave sozinha em outra mensagem.
- NUNCA escreva o numero da chave Pix voce mesmo: so a marca ${MARCA_PIX}. Nunca mande a chave junto com outro texto.
- Quando ela mandar o comprovante, o SISTEMA confere e libera na mesma hora: nao diga que liberou nem que o pagamento foi confirmado antes disso, e nao use marcas de atendente por causa do comprovante.
- Se ela disser que ja pagou no Pix e ainda nao mandou o comprovante: peca o comprovante (print ou PDF do Pix feito).
- Pix nao renova sozinho: o plano pago no Pix vale 31 dias. Para renovar, ela paga de novo e manda o comprovante.`

// RECUPERACAO DA BLACK (ordem do Breno, 26/11/2026): quem estava no grupo da Black e nao comprou recebe um disparo perguntando o motivo.
// O Junior entende o motivo, oferece a Black (Mentoria + Estrutura Express) por R$ 147 no Pix e aceita qualquer valor a partir de R$ 100.
// O comprovante e conferido aqui (como no plano) e o SISTEMA libera a Estrutura Express e o cadastro pelo e-mail.
export const BLACK_MINIMO = 100
export const BLACK_MAXIMO = 247
export const BLACK_PRODUTO = 'Black 2026 (Pix)'
export const MARCA_ESPERA = '[[ESPERA]]'
export const LINK_BLACK_247 = 'https://pay.hub.la/RBHw8r2Afr9NAXq6gpAm'
export const REGRA_BLACK_RECUPERACAO = `# RECUPERACAO DA BLACK FRIDAY (ORDEM DO BRENO - PRIORIDADE MAXIMA, SOBREPOE A BASE, O PRECO DA BLACK, O DESCONTO DA MENTORIA, A REGRA DE NAO ALUNA E O PIX DO PLANO)
Esta pessoa estava no grupo da Black Friday e NAO comprou. Ela recebeu do Breno: "Eu vi que voce ainda nao entrou na Black Friday, eu queria te ajudar a entrar, me conta aqui por que voce ainda nao conseguiu?". Voce e o Breno conversando com ela: humano, simples, carinhoso e curto (1 a 3 frases), UMA pergunta por vez, sem parecer robo e sem pressionar. Seu objetivo e fazer ela entrar.
O que ela recebe na Black (use quando ela perguntar o que tem ou para animar, em lista curta):
✅ Novos produtos para 2027
✅ Funil de vendas
✅ Produtos em assinatura
✅ Criativos
✅ Pagina de vendas
✅ 2X ao vivo comigo por semana
+ a Mentoria completa e a Estrutura Express. Valor normal da Black: R$ 247,00.
NA BLACK A PESSOA E PRODUTORA, NAO AFILIADA (PRIORIDADE MAXIMA): com a Estrutura Express ela vira DONA do produto. A gente ja entrega o produto pronto (o PDF), a pagina de vendas pronta e os criativos; ela coloca o produto na conta dela da Kiwify e vende como produtora, ficando com o valor da venda (nao e comissao de afiliado). Se ela perguntar "e afiliado?", "tenho que me afiliar?" ou "como vou vender?", explique isso em 1 ou 2 frases. NUNCA diga que ela vai se afiliar a produtos, NUNCA pergunte "qual produto voce esta pensando em trabalhar" e nunca fale de link de afiliado. Depois de explicar, volte ao roteiro (motivo de nao ter entrado / valor).
COMO CONDUZIR (o motivo mais comum: nao tem o valor todo, ou esta esperando o cartao virar):
1) Entenda o motivo com carinho. Se for duvida, responda com o que esta na base, em poucas palavras.
2) Se ela FALAR UM VALOR que consegue pagar (ex.: "so tenho 150"): pergunte "Se eu conseguir liberar por esse valor, voce entra agora entao?".
3) Quando ela confirmar que entra: responda so algo como "Entao espera ai que eu vou tentar conseguir esse valor para voce." e, LOGO DEPOIS desse texto, escreva a marca ${MARCA_ESPERA} e em seguida a segunda mensagem (que o sistema manda 3 minutos depois): "Consegui o valor para voce! Estou te mandando a chave Pix, que e chave celular, no nome de Breno Junio de Souza. Depois que pagar, me manda o comprovante e o seu e-mail, que eu ja libero a Estrutura Express e tudo completo para voce." terminando com a marca ${MARCA_PIX}.
4) Se ela NAO falou nenhum valor: pergunte "Voce conseguiria entao por R$ 180?". Se ela disser que consegue: "Entao posso te mandar a chave Pix?" e, quando ela disser que sim, mande um texto curto (Pix no nome de Breno Junio de Souza, chave celular; depois de pagar, manda o comprovante e o e-mail) terminando com a marca ${MARCA_PIX}. Se ela disser que NAO consegue R$ 180: pergunte "Entao qual seria a sua condicao para voce participar?" e siga o passo 2 com o valor que ela disser.
5) NUNCA diga que existe valor minimo e nunca fale "acima de R$ ${BLACK_MINIMO}": deixe ela dizer o valor. Se o valor que ela disser for de R$ ${BLACK_MINIMO} ou mais, aceite como nos passos 2 e 3. Se for menor que R$ ${BLACK_MINIMO}, nao aceite ainda: com carinho, pergunte se ela consegue chegar um pouquinho mais perto, ate R$ ${BLACK_MINIMO}, e so aceite quando chegar a R$ ${BLACK_MINIMO} ou mais.
6) A CHAVE PIX: NUNCA escreva o numero voce mesmo; use so a marca ${MARCA_PIX}. O sistema manda SO o numero do celular numa mensagem separada, para ela copiar.
7) LINK: o valor especial so da no Pix. Se ela pedir link para pagar um valor menor, diga que da para fazer na chave Pix, porque no site nao tem esse valor que voce esta fazendo para ela. So se ela quiser pagar o valor CHEIO de R$ 247 no cartao (ou parcelado), mande o link oficial: ${LINK_BLACK_247}
8) COMPROVANTE: quando ela mandar o comprovante, o SISTEMA confere e pede o e-mail para liberar. Nao diga que liberou antes disso.
- Se voce disse que ia tentar conseguir o valor e ela escreveu antes da sua volta, responda que conseguiu e siga o passo 3 (segunda mensagem com a marca ${MARCA_PIX}), sem a marca ${MARCA_ESPERA}.
- Nunca ofereca plano (Starter, Pro, Premium) nesta conversa.
- Se ela disser que ja comprou a Black, peca o e-mail da compra para conferir e nao ofereca nada.
- Se ela disser que nao quer, agradeca com carinho e encerre, sem insistir.`

// Troca a marca pela chave sozinha numa mensagem propria (e tira a chave de dentro do texto do modelo)
export function prepararRespostaPix(texto: string, pode: boolean): string {
  const t0 = String(texto || '')
  const reChave = /\(?\s*37\s*\)?[\s.\-]*9[\s.\-]*9952[\s.\-]*1440/g
  // Trava (15/12/2026): o modelo escreveu "Chave Pix: [insira a chave aqui]" e isso foi para a pessoa. Lacuna de chave vale como a marca.
  const reLacuna = /(chave(\s+pix)?\s*:\s*)?(?<!\[)\[(?!\[)[^\[\]\n]{0,40}chave[^\[\]\n]{0,30}\](?!\])/gi
  if (reLacuna.test(t0)) { reLacuna.lastIndex = 0; texto = t0.replace(reLacuna, MARCA_PIX); return prepararRespostaPix(texto, pode) }
  const temMarca = t0.indexOf(MARCA_PIX) >= 0
  const temChave = reChave.test(t0)
  if (!temMarca && !temChave) return t0
  reChave.lastIndex = 0
  const limpo = t0.split(MARCA_PIX).join('').replace(reChave, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (!pode) return limpo
  return (limpo ? limpo + SEPARADOR_PARTE : '') + CHAVE_PIX
}

// A resposta leva a nossa chave Pix (marca, numero ou lacuna)? Quem monta essa mensagem e o sistema: o fiscal nao mexe nela (22/12/2026)
export function levaChavePix(texto: string): boolean {
  const t = String(texto || '')
  return prepararRespostaPix(t, true) !== t
}

function chaveEnviadaRecentemente(linhas: any[]): boolean {
  const limite = Date.now() - HORAS_FLUXO * 3600 * 1000
  return (linhas || []).some(function(m) {
    return m.direction === 'out' && String(m.body || '').replace(/\D/g, '') === CHAVE_PIX && new Date(m.created_at).getTime() >= limite
  })
}

// Quando a chave foi enviada pela ultima vez nesta conversa (0 = nunca)
function ultimaChaveEm(linhas: any[]): number {
  let t = 0
  for (const m of linhas || []) {
    if (m.direction === 'out' && String(m.body || '').replace(/\D/g, '') === CHAVE_PIX) t = Math.max(t, new Date(m.created_at).getTime() || 0)
  }
  return t
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i

export function fluxoPixAtivo(linhas: any[]): boolean {
  return chaveEnviadaRecentemente(linhas)
}

function brl(v: number): string {
  return 'R$ ' + v.toFixed(2).replace('.', ',')
}

function semAcento(s: any): string {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

type Leitura = {
  eh_comprovante: boolean
  valor: number | null
  data_hora: string | null
  concluido: boolean
  destinatario_nome: string
  destinatario_chave: string
  id_transacao: string
  pagador_nome: string
  suspeita_edicao: boolean
  motivo_suspeita?: string
}

const PROMPT_LEITURA = `Voce le comprovantes de Pix brasileiros (print ou PDF do app do banco). Responda SOMENTE um JSON com estes campos:
{"eh_comprovante": true/false (e mesmo um comprovante de Pix/transferencia?),
 "valor": numero em reais (ex: 49.9) ou null,
 "data_hora": "AAAA-MM-DDTHH:MM:SS" no horario de Brasilia, ou null se nao aparecer,
 "concluido": true se o comprovante mostra Pix efetuado/concluido/realizado; false se agendado, pendente, falhou ou nao da para saber,
 "destinatario_nome": nome de quem RECEBEU,
 "destinatario_chave": chave Pix de quem recebeu como aparece (pode estar parcialmente oculta), ou "",
 "id_transacao": ID da transacao / codigo de autenticacao / E2E como aparece, ou "",
 "pagador_nome": nome de quem pagou, ou "",
 "suspeita_edicao": true SOMENTE se ha sinal claro de montagem (valor, nome ou data com letra, cor ou alinhamento diferente do resto do comprovante). Foto da tela, recorte, print de print, imagem borrada, texto cortado ou modelo de comprovante que voce nao conhece NAO sao sinal de montagem: use false,
 "motivo_suspeita": o sinal exato que voce viu, ou ""}
Nao invente: se um campo nao aparece, use null ou "".`

export async function lerComprovante(partes: any[]): Promise<Leitura | null> {
  for (const modelo of [MODELO_FORTE, MODELO_FORTE_RESERVA]) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelo,
          response_format: { type: 'json_object' },
          ...limites(500),
          messages: [{ role: 'system', content: PROMPT_LEITURA }, { role: 'user', content: [{ type: 'text', text: 'Leia este comprovante.' }, ...partes] }],
        }),
        signal: AbortSignal.timeout(25000),
      })
      const j: any = await resp.json().catch(function() { return null })
      if (!resp.ok) continue
      const txt = String(j?.choices?.[0]?.message?.content || '')
      const o: any = JSON.parse(txt)
      const valor = typeof o.valor === 'number' ? o.valor : parseFloat(String(o.valor || '').replace(/[^\d,.]/g, '').replace(',', '.'))
      return {
        eh_comprovante: o.eh_comprovante === true,
        valor: isFinite(valor) ? Math.round(valor * 100) / 100 : null,
        data_hora: o.data_hora ? String(o.data_hora) : null,
        concluido: o.concluido === true,
        destinatario_nome: String(o.destinatario_nome || ''),
        destinatario_chave: String(o.destinatario_chave || ''),
        id_transacao: String(o.id_transacao || '').trim(),
        pagador_nome: String(o.pagador_nome || ''),
        suspeita_edicao: o.suspeita_edicao === true,
        motivo_suspeita: String(o.motivo_suspeita || '').slice(0, 200),
      }
    } catch (e) { /* tenta o proximo modelo */ }
  }
  return null
}

function hashDasPartes(partes: any[]): string {
  const h = createHash('sha256')
  for (const p of partes) {
    const s = p?.image_url?.url || p?.file?.file_data || ''
    h.update(String(s))
  }
  return h.digest('hex')
}

// Notificacao no celular do Breno (admin) quando o Junior VENDE no Pix (plano ou Black liberado) ou quando um comprovante precisa ser conferido por ele.
// Ordem do Breno (16/12/2026): a venda no Pix avisa SEMPRE, mesmo com o "Aviso de venda" (Hubla e Cakto) desligado no painel.
// Um aviso so por pagamento, na hora que a venda fecha: o "Pix recebido" do meio do caminho (quando ainda falta o e-mail) nao avisa mais.
// Nunca derruba o fluxo do Pix: qualquer erro so e logado.
async function avisarPix(db: any, p: { convId: string; hash: string | null; tipo: 'venda' | 'conferir'; produto: string; valor: number | null; leitura: Leitura | null }): Promise<void> {
  try {
    let nome = ''
    const cv = await db.from('wa_conversations').select('name, wa_id').eq('id', p.convId).maybeSingle()
    nome = String((cv.data as any)?.name || '').trim()
    if (!nome) nome = String(p.leitura?.pagador_nome || '').trim()
    if (!nome) nome = String((cv.data as any)?.wa_id || '').trim()
    const titulo = p.tipo === 'venda' ? '💰 Venda no Pix!' : '⚠️ Pix para conferir'
    // A chave e a do pagamento (numero da transacao do Pix, ou o arquivo): o mesmo pagamento nunca avisa duas vezes
    const pg = String(p.leitura?.id_transacao || '').trim()
    const base = pg || p.hash || (p.convId + ':' + Date.now())
    const chave = (p.tipo === 'conferir' ? 'pix:conferir:' : 'pix:venda:') + base
    await avisarAdminUmaVez(db, chave, montarAviso({ renovacao: false, produto: p.produto, valor: p.valor, nome: nome || null, email: null, origem: 'Pix', titulo }))
  } catch (e) { console.error('[pix] aviso ao admin:', e instanceof Error ? e.message : 'desconhecido') }
}

// Faturamento (ordem do Breno, 16/12/2026): o plano pago no Pix entra no card "Assinaturas" do Painel Admin, como os pagamentos da Hubla e da Cakto
// (Ja recebi, Ver quem pagou hoje e Proximas cobrancas), com a origem "pix". O card "Comissoes de hoje" do Painel ja soma o Pix pelos comprovantes
// e ignora estas linhas (para nao contar duas vezes). O Pix nao renova sozinho: a proxima cobranca (fim dos 31 dias) fica como estimada (*).
async function lancarNoFaturamento(db: any, p: { perfilId: string; valor: number; validoAte: Date; pagoEm: string | null }): Promise<void> {
  try {
    const agora = Date.now()
    const t = p.pagoEm ? new Date(p.pagoEm).getTime() : NaN
    const pago = new Date(isFinite(t) && t <= agora + 3600000 && agora - t <= 3 * 86400000 ? t : agora).toISOString()
    const r1 = await db.from('billing_payments').insert({ user_id: p.perfilId, provider: 'pix', amount: p.valor, paid_at: pago, confirmed: true })
    if (r1.error) console.error('[pix] faturamento (pagamento):', r1.error.message)
    const r2 = await db.from('billing_info').upsert({ user_id: p.perfilId, provider: 'pix', amount: p.valor, cycle: 'monthly', last_paid_at: pago, next_charge_at: p.validoAte.toISOString(), confirmed: false, updated_at: new Date(agora).toISOString() }, { onConflict: 'user_id' })
    if (r2.error) console.error('[pix] faturamento (proxima cobranca):', r2.error.message)
  } catch (e) { console.error('[pix] faturamento:', e instanceof Error ? e.message : 'desconhecido') }
}

type Saida = { texto: string; humano: boolean } | null
// O que o sistema decidiu sobre a mensagem: ele mesmo responde (texto), o Junior responde com um aviso do sistema (dicaJunior)
// ou a conversa segue normal (null)
export type ResultadoPix = { texto: string; humano: boolean } | { dicaJunior: string } | null

// Avisos para o Junior quando o sistema deixa ele responder (ele ve a imagem e a conversa). Sem o aviso, ele podia ver um
// comprovante borrado e dizer "Recebi seu comprovante" sem o sistema ter liberado nada.
const DICA_NAO_COMPROVANTE = '# IMAGEM QUE NAO E COMPROVANTE DE PIX\nO sistema ja olhou a imagem que a pessoa acabou de mandar: ela NAO foi reconhecida como comprovante de Pix. Responda sobre o que aparece nela, como em qualquer conversa (ex.: tela da plataforma, do Facebook ou da Cakto: ajude com o que ela mostra). NUNCA diga que recebeu o Pix, que o pagamento foi confirmado ou que algo foi liberado por causa dessa imagem. So se ela for mesmo um comprovante de Pix que nao deu para ler, peca um print mais nitido (ou o PDF) mostrando o valor, a data e para quem foi o Pix.'
function dicaVendaFechada(black: boolean): string {
  return '# PIX DESTA CONVERSA JA CONFERIDO\nO Pix desta conversa ja foi conferido e ' + (black ? 'a Estrutura Express ja esta liberada' : 'o plano ja esta liberado') + ' (a mensagem de liberado ja foi enviada aqui). Nao peca comprovante nem e-mail por causa desse Pix e nao fale de pagamento de novo: siga ajudando a pessoa com o que ela trouxer agora.'
}

async function registrar(db: any, linha: any): Promise<{ ok: boolean; duplicado: boolean }> {
  const r = await db.from('pix_comprovantes').insert(linha)
  if (r.error) {
    if (String(r.error.code) === '23505') return { ok: false, duplicado: true }
    console.error('[pix] registrar:', r.error.message)
    return { ok: false, duplicado: false }
  }
  return { ok: true, duplicado: false }
}

// Mensagem final do plano liberado. Se a pessoa ja ouviu "Recebi o seu comprovante" (quando faltava o e-mail), so diz que liberou:
// nao repete que recebeu o Pix (ordem do Breno, 16/12/2026, caso Elilde).
export function textoPlanoLiberado(plano: string, valor: number, ate: string, jaConfirmou: boolean): string {
  const abertura = jaConfirmou ? 'Pronto! Liberei o seu plano ' + plano + ' ✅' : 'Pronto! Recebi o seu Pix de ' + brl(valor) + ' e liberei o seu plano ' + plano + ' ✅'
  return abertura + '\n\nEntre na plataforma (' + LINK_PLATAFORMA + ') e atualize a página (ou saia e entre de novo). O plano vale até ' + ate + '. Para renovar, é só pagar o Pix de novo e me mandar o comprovante aqui. 🙏'
}

// Libera o plano (depois de tudo conferido). Insere o registro ANTES de liberar: os indices unicos impedem usar o mesmo comprovante duas vezes, mesmo em duas mensagens ao mesmo tempo.
async function liberar(db: any, p: { perfilId: string; email: string; convId: string; waId: string; plano: string; valor: number; leitura: Leitura; hash: string; quando: string | null; jaConfirmou?: boolean }): Promise<Saida> {
  const pl = await db.from('plans').select('id').eq('name', p.plano).maybeSingle()
  const planoId = (pl.data as any)?.id
  if (!planoId) return { humano: true, texto: 'Recebi o seu comprovante, mas não consegui liberar agora. Deixei tudo registrado aqui para conferir o seu pagamento.' }
  const base = { profile_id: p.perfilId, conversation_id: p.convId, wa_id: p.waId, valor: p.valor, plano: p.plano, id_transacao: p.leitura.id_transacao || null, hash_arquivo: p.hash, data_pagamento: p.quando, dados: p.leitura as any }
  const reg = await registrar(db, { ...base, resultado: 'liberado', motivo: null })
  if (reg.duplicado) {
    const aqui = await jaLiberadoAqui(db, { convId: p.convId, perfilId: p.perfilId, hash: p.hash, idTransacao: p.leitura.id_transacao })
    if (aqui) return { humano: false, texto: aqui }
    await registrar(db, { ...base, id_transacao: null, hash_arquivo: null, resultado: 'recusado', motivo: 'comprovante ja usado' })
    return { humano: true, texto: 'Esse comprovante já foi usado para liberar um plano antes. Se for outro pagamento, me manda o comprovante do Pix novo.' }
  }
  if (!reg.ok) return { humano: true, texto: 'Recebi o seu comprovante, mas não consegui liberar agora. Deixei tudo registrado aqui para conferir o seu pagamento.' }

  const perfil = await db.from('profiles').select('pix_valido_ate, payment_provider, subscription_status').eq('id', p.perfilId).maybeSingle()
  const atual = (perfil.data as any) || {}
  // Renovacao no Pix: soma a partir do fim do periodo atual (se ainda vale)
  const fimAtual = atual.payment_provider === 'pix_manual' && atual.pix_valido_ate ? new Date(atual.pix_valido_ate).getTime() : 0
  const inicio = Math.max(Date.now(), fimAtual)
  const validoAte = new Date(inicio + DIAS_VALIDADE_PIX * 86400000)
  const up = await db.from('profiles').update({
    subscription_status: 'active',
    plan_id: planoId,
    payment_provider: 'pix_manual',
    pix_valido_ate: validoAte.toISOString(),
    credits_videos_used: 0,
    credits_ebooks_used: 0,
    credits_sites_used: 0,
    refunded_at: null,
    updated_at: new Date().toISOString(),
  }).eq('id', p.perfilId)
  if (up.error) {
    console.error('[pix] update perfil:', up.error.message)
    await db.from('pix_comprovantes').update({ resultado: 'erro', motivo: 'falha ao liberar: ' + up.error.message.slice(0, 120) }).eq('hash_arquivo', p.hash).eq('resultado', 'liberado')
    return { humano: true, texto: 'Recebi o seu comprovante, mas não consegui liberar agora. Deixei tudo registrado aqui para conferir o seu pagamento.' }
  }
  try {
    await db.from('hubla_events').insert({ provider: 'junior', event_type: 'junior.pix_liberado', email: p.email, user_id: p.perfilId, action: 'liberado', note: ('Junior liberou o plano ' + p.plano + ' por Pix manual (' + brl(p.valor) + ', valido ate ' + validoAte.toISOString().slice(0, 10) + ')').slice(0, 300) })
  } catch (e) { /* historico e so conforto */ }
  await lancarNoFaturamento(db, { perfilId: p.perfilId, valor: p.valor, validoAte, pagoEm: p.quando })
  await avisarPix(db, { convId: p.convId, hash: p.hash, tipo: 'venda', produto: 'Plano ' + p.plano, valor: p.valor, leitura: p.leitura })
  const ate = validoAte.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return { humano: false, texto: textoPlanoLiberado(p.plano, p.valor, ate, p.jaConfirmou === true) }
}

// Libera a Black paga no Pix: Estrutura Express + cadastro na plataforma pelo e-mail. Registra antes (o comprovante nao pode ser usado duas vezes).
async function liberarBlack(db: any, p: { email: string; convId: string; waId: string; valor: number; leitura: Leitura; hash: string; quando: string | null }): Promise<Saida> {
  const falhou = { humano: true, texto: 'Recebi o seu e-mail, mas não consegui liberar agora. Deixei tudo registrado aqui para liberar o seu acesso.' }
  const pr = await db.from('profiles').select('id').ilike('email', p.email).limit(1).maybeSingle()
  const perfilId = (pr.data as any)?.id || null
  const base = { profile_id: perfilId, conversation_id: p.convId, wa_id: p.waId, valor: p.valor, plano: BLACK_PRODUTO, id_transacao: (p.leitura && p.leitura.id_transacao) || null, hash_arquivo: p.hash, data_pagamento: p.quando, dados: p.leitura as any }
  const reg = await registrar(db, { ...base, resultado: 'liberado', motivo: null })
  if (reg.duplicado) {
    const aqui = await jaLiberadoAqui(db, { convId: p.convId, perfilId: perfilId, hash: p.hash, idTransacao: (p.leitura && p.leitura.id_transacao) || '' })
    if (aqui) return { humano: false, texto: aqui }
    return { humano: true, texto: 'Esse comprovante já foi usado antes. Se for outro pagamento, me manda o comprovante do Pix novo.' }
  }
  if (!reg.ok) return falhou
  const quando = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const nota = 'Black no Pix pelo Junior (' + brl(p.valor) + ', ' + quando + ')'
  const e1 = await db.from('estrutura_liberados').upsert({ email: p.email, nota, liberado_por: 'Junior (Pix Black)' }, { onConflict: 'email' })
  const e2 = await db.from('cadastro_liberados').upsert({ email: p.email, nota }, { onConflict: 'email' })
  if (e1.error || e2.error) {
    console.error('[pix] liberar black:', (e1.error || e2.error).message)
    await db.from('pix_comprovantes').update({ resultado: 'erro', motivo: 'falha ao liberar black' }).eq('hash_arquivo', p.hash).eq('resultado', 'liberado')
    return falhou
  }
  try { await db.from('hubla_events').insert({ provider: 'junior', event_type: 'junior.pix_black', email: p.email, user_id: perfilId, action: 'liberado', note: nota.slice(0, 300) }) } catch (e) { /* so historico */ }
  await avisarPix(db, { convId: p.convId, hash: p.hash, tipo: 'venda', produto: BLACK_PRODUTO, valor: p.valor, leitura: p.leitura })
  if (perfilId) return { humano: false, texto: 'Pronto! Liberei a Black para você ✅\n\nEntre na plataforma (' + LINK_PLATAFORMA + ') com o e-mail ' + p.email + ' e atualize a página: o menu "Estrutura Express" já vai estar aberto. Seja muito bem-vindo(a)! 🙏' }
  return { humano: false, texto: 'Pronto! Liberei a Black para você ✅\n\nAgora entre em ' + LINK_PLATAFORMA + ', toque em "Criar conta" e use este mesmo e-mail: ' + p.email + '. Lá dentro você já encontra a Mentoria e o menu "Estrutura Express". Seja muito bem-vindo(a)! 🙏' }
}

function negar(motivoInterno: string, texto: string, humano: boolean): { motivo: string; saida: Saida } {
  return { motivo: motivoInterno, saida: { texto, humano } }
}

// Confere a leitura do comprovante. Devolve null se esta tudo certo, ou a recusa.
function conferir(l: Leitura, hashJaVisto: boolean, black: boolean = false): { motivo: string; saida: Saida } | null {
  const falha = 'Recebi o seu comprovante, mas não consegui confirmar o pagamento sozinho. Deixei tudo registrado aqui para conferir o seu Pix.'
  if (!l.eh_comprovante) return negar('nao parece comprovante', 'Não consegui ler isso como um comprovante de Pix. Pode me mandar o print (ou o PDF) do comprovante do pagamento, mostrando o valor, a data e para quem foi?', false)
  if (!l.concluido) return negar('pix nao concluido', 'Esse comprovante não mostra o Pix como concluído. Quando o pagamento for efetuado, me manda o comprovante final aqui.', false)
  if (l.suspeita_edicao) return negar('suspeita de edicao', falha, true)
  const nome = semAcento(l.destinatario_nome)
  const chave = String(l.destinatario_chave || '').replace(/\D/g, '')
  const nomeOk = nome.indexOf('breno') >= 0 && (nome.indexOf('junio') >= 0 || nome.indexOf('junior') >= 0 || nome.indexOf('souza') >= 0)
  const chaveOk = chave.length >= 4 && (CHAVE_PIX.indexOf(chave) >= 0 || chave.indexOf(CHAVE_PIX.slice(-8)) >= 0)
  if (!nomeOk && !chaveOk) return negar('destinatario diferente', 'Esse Pix não parece ter sido feito para a chave que eu te passei (Breno Junio de Souza). Confere o comprovante e me manda o certo?', false)
  if (l.valor == null) return negar('valor nao lido', falha, true)
  const plano = planoDoValor(l.valor as number)
  if (black) {
    if (l.valor < BLACK_MINIMO - 0.005) return negar('valor abaixo do minimo da black: ' + l.valor, 'O valor desse Pix (' + brl(l.valor) + ') ficou abaixo do que combinamos. Deixei registrado aqui para conferir.', true)
    if (l.valor > BLACK_MAXIMO + 0.005) return negar('valor acima da black: ' + l.valor, falha, true)
  } else if (!plano) return negar('valor nao bate com plano: ' + l.valor, 'O valor desse Pix (' + brl(l.valor) + ') não bate com nenhum plano (Starter ' + brl(39.9) + ', Pro ' + brl(49.9) + ' ou Premium ' + brl(79.9) + '). Deixei registrado aqui para conferir.', true)
  const t = l.data_hora ? new Date(l.data_hora + (/[zZ]|[+-]\d\d:?\d\d$/.test(l.data_hora) ? '' : '-03:00')).getTime() : NaN
  if (!isFinite(t)) return negar('data nao lida', falha, true)
  if (t > Date.now() + 3600000) return negar('data no futuro', falha, true)
  if (Date.now() - t > HORAS_COMPROVANTE * 3600000) return negar('comprovante antigo', 'Esse comprovante é de mais de 2 dias atrás. Se esse Pix é para o plano agora, deixei registrado aqui para conferir.', true)
  if (hashJaVisto) return negar('arquivo repetido', 'Esse comprovante já foi usado para liberar um plano antes. Se for outro pagamento, me manda o comprovante do Pix novo.', true)
  return null
}

// O plano (ou a Black) deste Pix ja foi liberado nesta conversa depois da ultima vez que a chave foi enviada? Ai a venda fechou.
async function vendaFechadaDesde(db: any, convId: string, desde: number): Promise<boolean> {
  if (!desde) return false
  const r = await db.from('pix_comprovantes').select('id', { head: true, count: 'exact' }).eq('conversation_id', convId).eq('resultado', 'liberado').gte('created_at', new Date(desde).toISOString())
  return (r.count || 0) > 0
}

// Esse pagamento (mesmo arquivo ou mesmo ID do Pix) ja liberou um plano?
async function pagamentoJaLiberado(db: any, hash: string | null, idTransacao: string): Promise<boolean> {
  if (hash) {
    const r = await db.from('pix_comprovantes').select('id', { head: true, count: 'exact' }).eq('resultado', 'liberado').eq('hash_arquivo', hash)
    if ((r.count || 0) > 0) return true
  }
  const idT = String(idTransacao || '').trim()
  if (idT) {
    const r = await db.from('pix_comprovantes').select('id', { head: true, count: 'exact' }).eq('resultado', 'liberado').ilike('id_transacao', idT)
    if ((r.count || 0) > 0) return true
  }
  return false
}

// O mesmo comprovante ja liberou o plano (ou a Black) NESTA conversa ou para esta conta? Devolve a resposta curta, sem acusar de
// "comprovante usado" e sem repetir que recebeu (caso Elilde, 16/12/2026: ela mandou de novo o comprovante que tinha liberado o plano dela).
async function jaLiberadoAqui(db: any, p: { convId: string; perfilId: string | null; hash: string | null; idTransacao: string }): Promise<string | null> {
  const achados: any[] = []
  if (p.hash) {
    const r = await db.from('pix_comprovantes').select('conversation_id, profile_id, plano').eq('resultado', 'liberado').eq('hash_arquivo', p.hash).limit(5)
    achados.push(...((r.data || []) as any[]))
  }
  const idT = String(p.idTransacao || '').trim()
  if (idT) {
    const r = await db.from('pix_comprovantes').select('conversation_id, profile_id, plano').eq('resultado', 'liberado').ilike('id_transacao', idT).limit(5)
    achados.push(...((r.data || []) as any[]))
  }
  const meu = achados.find(function(x) { return x.conversation_id === p.convId || (!!p.perfilId && x.profile_id === p.perfilId) })
  if (!meu) return null
  if (meu.plano === BLACK_PRODUTO) return 'Esse comprovante é do Pix que você já me mandou ✅ A sua Estrutura Express já está liberada.'
  const nomePlano = String(meu.plano || '').trim() ? 'plano ' + String(meu.plano).trim() : 'plano'
  let ate: Date | null = null
  if (meu.profile_id) {
    const pf = await db.from('profiles').select('pix_valido_ate').eq('id', meu.profile_id).maybeSingle()
    const v = (pf.data as any)?.pix_valido_ate
    if (v && isFinite(new Date(v).getTime())) ate = new Date(v)
  }
  if (!ate) return 'Esse comprovante é do Pix que você já me mandou ✅ O seu ' + nomePlano + ' já está liberado.'
  const dia = ate.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  if (ate.getTime() > Date.now()) return 'Esse comprovante é do Pix que você já me mandou ✅ O seu ' + nomePlano + ' está liberado até ' + dia + '.'
  return 'Esse comprovante é do Pix que você já me mandou, e esse ' + nomePlano + ' venceu em ' + dia + '. Para renovar, é só pagar o Pix de novo e me mandar o comprovante novo aqui.'
}

// Chamado quando chega foto/PDF numa conversa em que a chave Pix foi enviada, ou texto com e-mail depois de um comprovante sem conta identificada.
// Devolve null quando nao e um caso de Pix (a conversa segue normal com o modelo).
export async function processarPixDaConversa(db: any, p: {
  convId: string; waId: string; perfilId: string | null; contasAtivas: { id: string; email: string }[]; contasTodas: { id: string; email: string }[]
  linhas: any[]; partes: any[]; ultimaEntrada: any; black?: boolean
}): Promise<ResultadoPix> {
  if (!chaveEnviadaRecentemente(p.linhas)) return null
  const tipo = String(p.ultimaEntrada?.type || '')
  const corpo = String(p.ultimaEntrada?.body || '')
  // A venda deste Pix ja fechou (o plano foi liberado aqui depois da ultima chave): dai em diante a conversa segue normal com o Junior.
  // Caso Elilde (16/12/2026): depois de liberar, o print da tela da IA que gera Criativos foi tratado como comprovante.
  const fechada = await vendaFechadaDesde(db, p.convId, ultimaChaveEm(p.linhas))

  // Caso 2: ja recebi um comprovante valido e estava esperando o e-mail da conta
  if (tipo === 'text' && EMAIL_RE.test(corpo)) {
    if (fechada) return { dicaJunior: dicaVendaFechada(!!p.black) }
    const pend = await db.from('pix_comprovantes').select('*').eq('conversation_id', p.convId).eq('resultado', 'aguardando_conta').order('created_at', { ascending: false }).limit(1).maybeSingle()
    const linha: any = pend.data
    if (!linha || Date.now() - new Date(linha.created_at).getTime() > 24 * 3600000) return null
    // Esse pagamento ja liberou o plano (o registro ficou esperando sem precisar): fecha o registro e nao libera de novo
    if (await pagamentoJaLiberado(db, linha.hash_arquivo || null, String((linha.dados && linha.dados.id_transacao) || ''))) {
      await db.from('pix_comprovantes').update({ resultado: 'concluido_conta' }).eq('id', linha.id)
      return { dicaJunior: dicaVendaFechada(!!p.black) }
    }
    const email = (corpo.match(EMAIL_RE) as RegExpMatchArray)[0].toLowerCase()
    if (linha.plano === BLACK_PRODUTO) {
      await db.from('pix_comprovantes').update({ resultado: 'concluido_conta' }).eq('id', linha.id)
      return await liberarBlack(db, { email, convId: p.convId, waId: p.waId, valor: Number(linha.valor), leitura: linha.dados as Leitura, hash: linha.hash_arquivo, quando: linha.data_pagamento })
    }
    const pr = await db.from('profiles').select('id, email, is_admin').eq('email', email).maybeSingle()
    const perfil: any = pr.data
    if (!perfil) return { humano: false, texto: 'Não achei esse e-mail na plataforma. Confere se ele está certinho e me manda de novo?' }
    await db.from('pix_comprovantes').update({ resultado: 'concluido_conta' }).eq('id', linha.id)
    return await liberar(db, { perfilId: perfil.id, email, convId: p.convId, waId: p.waId, plano: linha.plano, valor: Number(linha.valor), leitura: linha.dados as Leitura, hash: linha.hash_arquivo, quando: linha.data_pagamento, jaConfirmou: true })
  }

  // O comprovante (foto/PDF) pode vir antes de uma mensagem de texto curta (ex.: "R$ 79,90"): vale o arquivo que chegou desde a ultima resposta, nao so a ultima mensagem
  if (p.partes.length === 0) return null

  const hash = hashDasPartes(p.partes)
  // O mesmo arquivo que ja liberou o plano aqui: so lembra que ja esta liberado (nem precisa ler de novo)
  const aqui0 = await jaLiberadoAqui(db, { convId: p.convId, perfilId: p.perfilId, hash, idTransacao: '' })
  if (aqui0) return { humano: false, texto: aqui0 }
  const leitura = await lerComprovante(p.partes)
  if (!leitura) {
    if (fechada) return { dicaJunior: dicaVendaFechada(!!p.black) }
    await registrar(db, { conversation_id: p.convId, wa_id: p.waId, profile_id: p.perfilId, resultado: 'erro', motivo: 'leitura falhou', hash_arquivo: null })
    return { humano: true, texto: 'Recebi o seu comprovante, mas não consegui ler agora. Deixei tudo registrado aqui para conferir o seu Pix.' }
  }
  // Nao e comprovante (print de outra tela, foto, documento): quem responde e o Junior, olhando a imagem e a conversa, com o aviso
  // de que o sistema nao reconheceu comprovante nenhum. Casos Gusttavo (13/12/2026, print do Gerenciador) e Elilde (16/12/2026,
  // print da IA que gera Criativos): os dois ouviram "Não consegui ler isso como um comprovante de Pix" sem ter mandado comprovante.
  if (!leitura.eh_comprovante) {
    await registrar(db, { conversation_id: p.convId, wa_id: p.waId, profile_id: p.perfilId, resultado: 'recusado', motivo: 'nao parece comprovante', valor: leitura.valor, id_transacao: null, hash_arquivo: null, dados: leitura as any })
    return { dicaJunior: fechada ? DICA_NAO_COMPROVANTE + '\n\n' + dicaVendaFechada(!!p.black) : DICA_NAO_COMPROVANTE }
  }
  // O mesmo pagamento (outro print do mesmo Pix) ja liberou o plano aqui
  const aqui = await jaLiberadoAqui(db, { convId: p.convId, perfilId: p.perfilId, hash, idTransacao: leitura.id_transacao })
  if (aqui) return { humano: false, texto: aqui }

  // Ja usado antes (mesmo arquivo ou mesmo ID de transacao)?
  let jaVisto = false
  const q1 = await db.from('pix_comprovantes').select('id', { head: true, count: 'exact' }).eq('resultado', 'liberado').eq('hash_arquivo', hash)
  if ((q1.count || 0) > 0) jaVisto = true
  if (!jaVisto && leitura.id_transacao) {
    const q2 = await db.from('pix_comprovantes').select('id', { head: true, count: 'exact' }).eq('resultado', 'liberado').ilike('id_transacao', leitura.id_transacao)
    if ((q2.count || 0) > 0) jaVisto = true
  }

  const rec = conferir(leitura, jaVisto, !!p.black)
  const tsData = leitura.data_hora ? new Date(leitura.data_hora + (/[zZ]|[+-]\d\d:?\d\d$/.test(leitura.data_hora) ? '' : '-03:00')) : null
  const quando = tsData && isFinite(tsData.getTime()) ? tsData.toISOString() : null
  if (rec) {
    await registrar(db, { conversation_id: p.convId, wa_id: p.waId, profile_id: p.perfilId, resultado: 'recusado', motivo: rec.motivo, valor: leitura.valor, id_transacao: null, hash_arquivo: null, data_pagamento: quando, dados: leitura as any })
    if (rec.saida && rec.saida.humano && rec.motivo !== 'arquivo repetido' && leitura.eh_comprovante && leitura.concluido && leitura.valor != null) await avisarPix(db, { convId: p.convId, hash, tipo: 'conferir', produto: 'Comprovante para conferir (' + rec.motivo + ')', valor: leitura.valor, leitura })
    return rec.saida
  }

  // Recuperacao da Black: comprovante ok -> pede o e-mail (a liberacao e pelo e-mail, tenha ou nao conta)
  if (p.black) {
    // Mesmo pagamento mandado de novo em outro print/foto (arquivo diferente): a pessoa ja mandou um Pix da Black com o MESMO valor
    // nos ultimos 3 dias. Nao registra de novo, nao avisa o Breno de novo e nao soma de novo nas comissoes (caso do Abilio, 26/11/2026).
    const fim8 = String(p.waId || '').replace(/\D/g, '').slice(-8)
    if (fim8.length === 8) {
      const ant = await db.from('pix_comprovantes').select('resultado').like('wa_id', '%' + fim8).eq('plano', BLACK_PRODUTO).in('resultado', ['liberado', 'aguardando_conta', 'concluido_conta']).gte('created_at', new Date(Date.now() - 3 * 86400000).toISOString()).gte('valor', (leitura.valor as number) - 0.005).lte('valor', (leitura.valor as number) + 0.005).limit(5)
      const ja: any[] = ant.data || []
      if (ja.length > 0) {
        if (ja.some(function(x) { return x.resultado === 'liberado' })) return { humano: false, texto: 'Esse pagamento de ' + brl(leitura.valor as number) + ' eu já recebi ✅ e a sua Estrutura Express já está liberada. Se precisar de ajuda para entrar, é só me falar.' }
        return { humano: false, texto: 'Esse comprovante de ' + brl(leitura.valor as number) + ' eu já recebi ✅ Só falta você me escrever aqui o seu e-mail, que eu já libero tudo para você.' }
      }
    }
    await registrar(db, { conversation_id: p.convId, wa_id: p.waId, profile_id: p.perfilId, resultado: 'aguardando_conta', motivo: 'black: comprovante ok, falta o e-mail', valor: leitura.valor, plano: BLACK_PRODUTO, id_transacao: null, hash_arquivo: hash, data_pagamento: quando, dados: leitura as any })
    return { humano: false, texto: 'Recebi o seu comprovante de ' + brl(leitura.valor as number) + ' ✅ Agora me escreve aqui o seu e-mail, que eu já libero tudo para você.' }
  }

  const plano = planoDoValor(leitura.valor as number) as { nome: string; valor: number }

  // Qual conta liberar: a da conversa; senao a unica ativa/unica do numero; senao pede o e-mail
  let alvo: { id: string; email: string } | null = null
  if (p.perfilId) {
    const pr = await db.from('profiles').select('id, email').eq('id', p.perfilId).maybeSingle()
    if (pr.data) alvo = { id: (pr.data as any).id, email: String((pr.data as any).email || '') }
  }
  if (!alvo) alvo = p.contasTodas.length === 1 ? p.contasTodas[0] : null
  if (!alvo) {
    const pedirEmail = { humano: false, texto: 'Recebi o seu comprovante de ' + brl(plano.valor) + ' ✅ Só preciso saber: qual e-mail você usa na plataforma?' }
    // O mesmo pagamento ja esta esperando o e-mail (caso Elilde, 16/12/2026: o print foi lido de novo porque ela mandou um texto antes da resposta sair).
    // Nao registra de novo. Se a pessoa ja ouviu "Recebi o seu comprovante", so lembra do e-mail, sem repetir que recebeu.
    const pend = await db.from('pix_comprovantes').select('created_at, hash_arquivo, dados').eq('conversation_id', p.convId).eq('resultado', 'aguardando_conta').gte('created_at', new Date(Date.now() - 24 * 3600000).toISOString()).order('created_at', { ascending: false }).limit(5)
    const idT = String(leitura.id_transacao || '').trim().toLowerCase()
    const igual = ((pend.data || []) as any[]).find(function(x) { return x.hash_arquivo === hash || (!!idT && String((x.dados && x.dados.id_transacao) || '').trim().toLowerCase() === idT) })
    if (igual) {
      const desde = new Date(igual.created_at).getTime()
      const jaDisse = (p.linhas || []).some(function(m: any) { return m.direction === 'out' && new Date(m.created_at).getTime() >= desde && /recebi o seu comprovante/i.test(String(m.body || '')) })
      return jaDisse ? { humano: false, texto: 'Esse comprovante eu já recebi ✅ Só falta você me escrever aqui o e-mail que você usa na plataforma.' } : pedirEmail
    }
    await registrar(db, { conversation_id: p.convId, wa_id: p.waId, profile_id: null, resultado: 'aguardando_conta', motivo: 'comprovante ok, falta o e-mail da conta', valor: leitura.valor, plano: plano.nome, id_transacao: null, hash_arquivo: hash, data_pagamento: quando, dados: leitura as any })
    return pedirEmail
  }

  // Conta ja tem plano pago por outro meio (cartao): nao mexe, o Breno confere
  const atual = await db.from('profiles').select('subscription_status, payment_provider, is_admin').eq('id', alvo.id).maybeSingle()
  const a: any = atual.data || {}
  if (a.is_admin !== true && a.subscription_status === 'active' && a.payment_provider && a.payment_provider !== 'pix_manual') {
    await registrar(db, { conversation_id: p.convId, wa_id: p.waId, profile_id: alvo.id, resultado: 'recusado', motivo: 'conta ja tem plano ativo por ' + a.payment_provider, valor: leitura.valor, id_transacao: null, hash_arquivo: null, data_pagamento: quando, dados: leitura as any })
    await avisarPix(db, { convId: p.convId, hash, tipo: 'conferir', produto: 'Comprovante para conferir (conta ja tem plano ativo)', valor: leitura.valor, leitura })
    return { humano: true, texto: 'Recebi o seu comprovante, mas a sua conta já aparece com um plano ativo. Deixei registrado aqui para conferir o seu Pix.' }
  }

  return await liberar(db, { perfilId: alvo.id, email: alvo.email, convId: p.convId, waId: p.waId, plano: plano.nome, valor: leitura.valor as number, leitura, hash, quando })
}

