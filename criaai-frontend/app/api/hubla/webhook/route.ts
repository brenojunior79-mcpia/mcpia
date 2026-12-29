import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { recordPayment, clearBilling, firstFutureDate, toAmount } from '@/lib/billing'
import { recordSale, markRefunded } from '@/lib/sales-ledger'
import { criarContaDaCompra } from '@/lib/contaAutomatica'
import { trackReferralSale, trackReferralRefund } from '@/lib/referrals'
import { enviarBlackUtmify } from '@/lib/utmifyBlack'
import { tratarEventoHubla, lerEvento } from '@/lib/waAuto'
import { tratarEventoSequencias } from '@/lib/waSeq'
import { avisarVendaAdmin } from '@/lib/pushAdmin'
import { lerReembolso, marcarCompraDevolvida, comprasQueSobraram, decidirReembolso, type Decisao } from '@/lib/reembolsoCompra'

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
)

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// O slug que aparece no link de checkout (pay.hub.la/<slug>) geralmente e' o mesmo
// id usado internamente pela Hubla no produto/oferta. Mapeamos os 3 planos por ele,
// conferindo tanto o id do produto quanto o id da oferta no payload do evento.
const HUBLA_ID_TO_PLAN: Record<string, string> = {
  '0AueQQcwJxUeV9BE1ax7': 'Starter',
  '16HkQulcBTksGN8AEnow': 'Pro',
  'TwrkZegsChmWcaJ9LO4z': 'Premium',
}

async function getPlanIdByName(planName: string): Promise<string | null> {
  const { data } = await admin.from('plans').select('id').eq('name', planName).maybeSingle()
  return data?.id || null
}

function resolvePlanName(payload: any): string | null {
  const products = payload.event?.products || []
  // A OFERTA vem primeiro: os 3 planos sao ofertas do mesmo produto na Hubla, e o id do produto e o do Starter.
  // Se olhar o produto antes, quem compra Pro ou Premium e liberado como Starter.
  for (const product of products) {
    for (const offer of product?.offers || []) {
      if (offer?.id && HUBLA_ID_TO_PLAN[offer.id]) return HUBLA_ID_TO_PLAN[offer.id]
    }
  }
  for (const product of products) {
    if (product?.id && HUBLA_ID_TO_PLAN[product.id]) return HUBLA_ID_TO_PLAN[product.id]
  }
  const singleProduct = payload.event?.product
  if (singleProduct?.id && HUBLA_ID_TO_PLAN[singleProduct.id]) return HUBLA_ID_TO_PLAN[singleProduct.id]
  return null
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const { data } = await admin
    .from('profiles')
    .select('id')
    .eq('email', email.toLowerCase().trim())
    .maybeSingle()
  return data?.id || null
}

// Acha a conta da compra. A lista de e-mails alternativos (compra feita com outro e-mail, ligada a mao) vem primeiro:
// a conta criada sozinha com o e-mail da compra pode existir vazia, e o plano e da conta que o aluno usa (caso Janete, 28/12/2026).
async function acharConta(email: string): Promise<{ userId: string | null; viaAlias: boolean }> {
  try {
    const al = await admin.from('emails_alternativos').select('email_conta').eq('email_compra', email.toLowerCase().trim()).maybeSingle()
    const conta = String((al.data as any)?.email_conta || '')
    if (conta) {
      const id = await findUserIdByEmail(conta)
      if (id) return { userId: id, viaAlias: true }
    }
  } catch (e) { /* sem a lista, segue pelo e-mail da compra */ }
  return { userId: await findUserIdByEmail(email), viaAlias: false }
}

// Guarda um historico simples do que a Hubla avisou e do que fizemos (para o admin conferir).
// Cobrancas da Hubla com valor, para o card "Comissoes de hoje" do admin (pagas e pendentes)
async function registrarFatura(eventType: string, payload: any): Promise<void> {
  try {
    const inv = payload.event?.invoice || {}
    if (!inv.id) return
    const cents = Number(inv.amount?.totalCents ?? inv.amount?.subtotalCents)
    const valor = isFinite(cents) && cents > 0 ? cents / 100 : null
    const products: any[] = payload.event?.products || (payload.event?.product ? [payload.event.product] : [])
    const produto = String((products[0] && products[0].name) || '').slice(0, 120) || null
    const status = eventType === 'invoice.payment_succeeded' ? 'pago' : eventType === 'invoice.created' ? 'pendente' : eventType === 'invoice.expired' ? 'expirado' : eventType === 'invoice.refunded' ? 'reembolsado' : eventType === 'invoice.payment_failed' ? 'recusado' : ''
    if (!status) return
    const agora = new Date().toISOString()
    const ja = await admin.from('hubla_faturas').select('id, status').eq('id', String(inv.id)).maybeSingle()
    if (!ja.data) await admin.from('hubla_faturas').insert({ id: String(inv.id), valor, status, produto, criado_em: agora, atualizado_em: agora })
    else if (!(ja.data.status === 'pago' && status === 'pendente')) await admin.from('hubla_faturas').update({ status, ...(valor !== null ? { valor } : {}), atualizado_em: agora }).eq('id', String(inv.id))
  } catch (e) {}
}

async function logEvent(eventType: string, plano: string | null, email: string | null, userId: string | null, action: string, note: string): Promise<void> {
  try {
    await admin.from('hubla_events').insert({ event_type: eventType, email, user_id: userId, action, note: note.slice(0, 300), plano })
  } catch (e) {}
}


// Conta a venda (ou o reembolso) no card "Melhores meses de vendas" do admin.
// Roda antes de procurar o aluno: quem compra Mentoria/Express quase nunca tem cadastro na plataforma.
async function trackSale(admin2: any, eventType: string, payload: any, email: string | null): Promise<void> {
  const inv = payload.event?.invoice || {}
  if (eventType === 'invoice.payment_succeeded') {
    const products: any[] = payload.event?.products || (payload.event?.product ? [payload.event.product] : [])
    const a = inv.amount || {}
    const cents = Number(a.subtotalCents ?? a.totalCents)
    for (const pr of products) {
      await recordSale(admin2, { provider: 'hubla', externalId: inv.id, productName: pr?.name, amount: isFinite(cents) ? cents / 100 : null, paidAt: inv.paidAt || inv.createdAt, email })
    }
    // Indique e ganhe: compra da Mentoria feita pelo link de um aluno
    const u = payload.event?.user || {}
    await trackReferralSale(admin2, { provider: 'hubla', externalId: inv.id, productNames: products.map(function(x: any) { return x?.name }), email, name: u.firstName || u.name || u.fullName || '', paidAt: inv.paidAt || inv.createdAt, payload })
  } else if (eventType === 'invoice.refunded') {
    await markRefunded(admin2, { provider: 'hubla', externalId: inv.id, email })
    await trackReferralRefund(admin2, { provider: 'hubla', externalId: inv.id, email })
  }
}

// Avisa o admin no celular quando cai uma venda ou renovacao paga
async function avisarVendaHubla(payload: any, email: string | null): Promise<void> {
  try {
    const inv = payload.event?.invoice || {}
    const products: any[] = payload.event?.products || (payload.event?.product ? [payload.event.product] : [])
    const planName = resolvePlanName(payload)
    const nomes = products.map(function(x: any) { return String(x?.name || '').trim() }).filter(Boolean)
    const produto = planName ? 'Plano ' + planName : (nomes.join(' + ') || 'Produto')
    const a = inv.amount || {}
    const cents = Number(a.totalCents ?? a.subtotalCents)
    const u = payload.event?.user || {}
    const nome = String(u.fullName || u.name || ((u.firstName || '') + ' ' + (u.lastName || '')) || '').trim()
    // Renovacao: plano que a pessoa ja tinha ativo na mesma assinatura
    let renovacao = false
    const paidSub: string | null = inv.subscriptionId || payload.event?.subscription?.id || null
    if (planName && paidSub && email) {
      const conta = await acharConta(email)
      const cur = conta.userId ? await admin.from('profiles').select('hubla_subscription_id, subscription_status').eq('id', conta.userId).maybeSingle() : { data: null }
      renovacao = cur.data?.hubla_subscription_id === paidSub && cur.data?.subscription_status === 'active'
    }
    await avisarVendaAdmin(admin, { chave: 'hubla:' + (inv.id || (email + ':' + Date.now())), renovacao, produto, valor: isFinite(cents) && cents > 0 ? cents / 100 : null, email, nome, origem: 'Hubla' })
  } catch (e) { console.error('[hubla-webhook] aviso venda:', e) }
}

// Registra a data do pagamento e da proxima cobranca (card "Assinaturas" do admin)
async function trackBilling(userId: string, payload: any, planName: string | null): Promise<void> {
  const sub = payload.event?.subscription || {}
  const next = firstFutureDate([sub.nextBillingAt, sub.nextChargeAt, sub.nextInvoiceAt, sub.nextPaymentAt, sub.currentPeriodEnd, sub.expiresAt])
  const inv = payload.event?.invoice || {}
  const cents = Number(inv.amount?.totalCents ?? inv.amount?.subtotalCents)
  const amount = isFinite(cents) && cents > 0 ? toAmount(cents / 100) : null
  await recordPayment(admin, { userId, provider: 'hubla', amount, planName, nextChargeAt: next })
}

// Reembolso (lib/reembolsoCompra.ts): sai so a compra devolvida. A conta inteira so fecha quando nao sobra nenhuma compra paga.
async function aplicarReembolso(eventType: string, payload: any, email: string, userId: string, plano: string | null, marcou: boolean): Promise<void> {
  const ehPlano = !!plano
  let d: Decisao
  try {
    if (!marcou) throw new Error('a compra devolvida nao foi marcada')
    const prof = await admin.from('profiles').select('email, whatsapp, hubla_subscription_id, subscription_status, payment_provider, is_admin').eq('id', userId).maybeSingle()
    if (prof.error || !prof.data) throw new Error(prof.error?.message || 'conta nao lida')
    const c: any = prof.data
    const aviso = lerReembolso(payload)
    const resto = await comprasQueSobraram(admin, { emails: [c.email, email], whatsapp: c.whatsapp })
    d = decidirReembolso({ conta: c, nomes: aviso.nomes, ehPlano, assinaturas: aviso.assinaturas || [], sobrou: resto.sobrou, mentoriaDevolvida: resto.mentoriaDevolvida })
  } catch (e) {
    // Na duvida nao fecha a conta de quem pode ter outra compra paga: fica anotado no historico para conferir
    console.error('[hubla-webhook] reembolso, outras compras:', e)
    d = { acao: 'nada', nota: 'reembolso: não deu para conferir as outras compras; conta mantida, confira à mão' }
  }
  if (d.acao !== 'nada') {
    const agora = new Date().toISOString()
    await admin.from('profiles').update({ subscription_status: 'canceled', ...(d.acao === 'fecha' ? { refunded_at: agora } : {}), updated_at: agora }).eq('id', userId)
    await clearBilling(admin, userId, ehPlano)
  }
  await logEvent(eventType, plano, email, userId, d.acao === 'nada' ? 'ignorado' : 'removido', d.nota)
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json()

    // O aviso so vale com o token da Hubla (cabecalho x-hubla-token) OU com a chave na propria URL (?k=...).
    // Enquanto nenhum dos dois estiver configurado na Vercel, o aviso passa (para nao derrubar as vendas),
    // mas fica um alerta no log. Para fechar de vez: configure HUBLA_URL_KEY (e a mesma chave na URL do webhook na Hubla)
    // e depois ligue HUBLA_EXIGIR_CHAVE=1.
    const tokenEnv = process.env.HUBLA_WEBHOOK_TOKEN
    const keyEnv = process.env.HUBLA_URL_KEY
    const seguro = function(a: string | null | undefined, b: string | undefined): boolean {
      if (!a || !b) return false
      const x = Buffer.from(a), y = Buffer.from(b)
      return x.length === y.length && timingSafeEqual(x, y)
    }
    const okToken = seguro(req.headers.get('x-hubla-token'), tokenEnv)
    const okChave = seguro(req.nextUrl.searchParams.get('k'), keyEnv)
    if (!okToken && !okChave) {
      // Quem ja configurou o token da Hubla (HUBLA_WEBHOOK_TOKEN) ou ligou HUBLA_EXIGIR_CHAVE=1 so aceita aviso com segredo valido
      if (tokenEnv || process.env.HUBLA_EXIGIR_CHAVE === '1') return NextResponse.json({ error: 'Token invalido' }, { status: 401 })
      console.error('[hubla-webhook] ALERTA: aviso aceito SEM token/chave (configure HUBLA_URL_KEY e HUBLA_EXIGIR_CHAVE=1)')
    }

    const eventType: string = payload.type || ''
    const email = payload.event?.user?.email || null
    const planoDoAviso = resolvePlanName(payload) // Starter/Pro/Premium (vazio quando o aviso e de outro produto)

    await trackSale(admin, eventType, payload, email)
    await registrarFatura(eventType, payload)
    await enviarBlackUtmify(eventType, payload)
    if (eventType === 'invoice.payment_succeeded') await avisarVendaHubla(payload, email)

    let marcou = true
    // Reembolso: marca so a compra devolvida (a Mentoria, a Estrutura Express ou as duas, quando e o Black 2026)
    if (eventType === 'invoice.refunded') {
      const aviso = lerReembolso(payload)
      try {
        const info = lerEvento(eventType, payload)
        await marcarCompraDevolvida(admin, { ...aviso, email: info.email, wa: info.wa })
      } catch (e) { marcou = false; console.error('[hubla-webhook] marcar compra devolvida:', e) }
      // So a Estrutura Express (upsell): sai o menu dela e os fluxos do WhatsApp nao entram.
      // A conta so fecha se a Mentoria tambem ja foi devolvida e nao sobrou nada pago.
      const soExpress = aviso.nomes.length > 0 && aviso.nomes.every(function(n) { return n.toLowerCase().includes('express') })
      if (soExpress) {
        const dona = email ? await acharConta(email) : null
        if (email && dona?.userId) await aplicarReembolso(eventType, payload, email, dona.userId, planoDoAviso, marcou)
        else await logEvent(eventType, planoDoAviso, email, null, 'ignorado', 'reembolso da Estrutura Express: acesso ao menu removido (sem conta na plataforma)')
        return NextResponse.json({ received: true, express: true })
      }
    }

    // Guarda o dia da compra (com e-mail e telefone) para aparecer no cabecalho do chat de atendimento
    if (eventType === 'invoice.payment_succeeded' || eventType === 'customer.member_added' || eventType === 'subscription.activated') {
      try {
        const info = lerEvento(eventType, payload)
        const chave = (eventType === 'invoice.payment_succeeded' ? 'inv:' : 'ev:') + (info.chave || (info.email + ':' + Date.now()))
        const u = payload.event?.user || {}
        const nomeCompleto = String(u.fullName || u.name || ((u.firstName || '') + ' ' + (u.lastName || '')) || '').trim()
        const nomeNorm = nomeCompleto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
        const prodTxt = String(info.produto || '').toLowerCase()
        // Black 2026 (ordem do Breno, 23/11/2026) = Mentoria + Estrutura Express: libera as duas coisas
        const ehBlack = prodTxt.includes('black 2026')
        const cat = ehBlack ? 'm' : prodTxt.startsWith('mentoria') ? 'm' : prodTxt.includes('express') ? 'e' : 'p'
        const base = { email: info.email || null, wa: info.wa || null, produto: info.produto || null, paid_at: new Date().toISOString(), nome_norm: nomeNorm || null, tokens: nomeNorm ? nomeNorm.split(' ') : null, origem: 'webhook' }
        await admin.from('hubla_compras').upsert({ ...base, chave, cat, plano: cat === 'p' ? resolvePlanName(payload) : null }, { onConflict: 'chave', ignoreDuplicates: true })
        if (ehBlack) await admin.from('hubla_compras').upsert({ ...base, chave: chave + ':express', cat: 'e', plano: null }, { onConflict: 'chave', ignoreDuplicates: true })
        // Grupo VIP de network (order bump da Black, R$ 29,90): guarda a compra para o Junior conferir antes de mandar o link do grupo
        const todosProds: any[] = payload.event?.products || (payload.event?.product ? [payload.event.product] : [])
        const nomesProds = todosProds.map(function(pr: any) { return String(pr?.name || '').toLowerCase() }).concat([prodTxt])
        if (eventType === 'invoice.payment_succeeded' && nomesProds.some(function(n) { return n.indexOf('vip') >= 0 })) {
          await admin.from('hubla_compras').upsert({ ...base, chave: chave + ':vip', cat: 'v', plano: null }, { onConflict: 'chave', ignoreDuplicates: true })
        }
      } catch (e) { console.error('[hubla-webhook] compra:', e) }
    }

    // Compra paga: cria a conta na plataforma e manda o e-mail com o acesso (se a pessoa ainda nao tiver conta)
    // Compra com outro e-mail, ja ligada a uma conta (emails_alternativos): nao cria uma segunda conta
    if (eventType === 'invoice.payment_succeeded' && email && !(await acharConta(email)).viaAlias) {
      const u = payload.event?.user || {}
      const nome = String(u.fullName || u.name || ((u.firstName || '') + ' ' + (u.lastName || '')) || '').trim()
      const res = await criarContaDaCompra(admin, { email, nome, whatsapp: u.phone || null })
      if (res === 'criada') await logEvent(eventType, planoDoAviso, email, null, 'conta_criada', 'conta criada sozinha e e-mail de acesso enviado')
    }

    // Fluxos de WhatsApp por evento (recuperacao). Nunca pode atrapalhar o resto do aviso.
    try { await tratarEventoHubla(admin, eventType, payload) } catch (e) { console.error('[hubla-webhook] fluxos whatsapp:', e) }
    try { await tratarEventoSequencias(admin, eventType, payload) } catch (e) { console.error('[hubla-webhook] fluxos do construtor:', e) }

    if (!email) {
      console.error('[hubla-webhook] sem email no payload')
      await logEvent(eventType, planoDoAviso, null, null, 'ignorado', 'sem email no aviso')
      return NextResponse.json({ received: true, warning: 'sem email' })
    }

    // Aluno que digitou o e-mail errado na compra: a lista emails_alternativos diz de qual conta e essa compra
    const achado = await acharConta(email)
    const userId = achado.userId
    const viaAlias = achado.viaAlias
    if (!userId) {
      console.error('[hubla-webhook] usuario nao encontrado para email', email)
      await logEvent(eventType, planoDoAviso, email, null, 'ignorado', 'aluno nao encontrado na plataforma')
      return NextResponse.json({ received: true, warning: 'usuario nao encontrado' })
    }

    const subscriptionId = payload.event?.subscription?.id || null

    const grantAccess = async function(assinatura: string | null = subscriptionId): Promise<boolean> {
      const planName = resolvePlanName(payload)
      const planId = planName ? await getPlanIdByName(planName) : null

      // Log sempre (nao so quando falha), pra conseguirmos conferir se o plano batido
      // realmente corresponde ao que a pessoa comprou, mesmo quando parece ter dado certo.
      console.log(
        '[hubla-webhook] GRANT email:', email,
        '| planName resolvido:', planName,
        '| planId:', planId,
        '| products cru:', JSON.stringify(payload.event?.products),
        '| subscription cru:', JSON.stringify(payload.event?.subscription)
      )

      // Produto que nao e plano da plataforma (Estrutura Express, Mentoria...): nao mexe em nada do aluno
      if (!planId) {
        console.error('[hubla-webhook] produto nao e plano da plataforma, ignorado. products:', JSON.stringify(payload.event?.products))
        return false
      }

      await admin
        .from('profiles')
        .update({
          subscription_status: 'active',
          plan_id: planId,
          payment_provider: 'hubla',
          hubla_subscription_id: assinatura,
          credits_videos_used: 0,
          credits_ebooks_used: 0,
          credits_sites_used: 0,
          refunded_at: null, // se comprou de novo, o bloqueio por reembolso sai
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
      await trackBilling(userId, payload, planName)
      return true
    }

    const revokeAccess = async function(): Promise<boolean> {
      // Cancelamento de outro produto (Express/Mentoria) ou de uma assinatura antiga nao tira o plano atual
      const cur = await admin.from('profiles').select('hubla_subscription_id, is_admin').eq('id', userId).maybeSingle()
      if (cur.data?.is_admin) return false
      const sameSub = !!subscriptionId && subscriptionId === cur.data?.hubla_subscription_id
      if (subscriptionId && cur.data?.hubla_subscription_id && !sameSub) return false
      if (!sameSub && !resolvePlanName(payload)) return false

      await admin
        .from('profiles')
        .update({
          subscription_status: 'canceled',
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
      await clearBilling(admin, userId)
      return true
    }

    switch (eventType) {
      case 'customer.member_added':
      case 'subscription.activated': {
        const ok = await grantAccess()
        await logEvent(eventType, planoDoAviso, email, userId, ok ? 'liberado' : 'ignorado', ok ? 'plano: ' + resolvePlanName(payload) : 'produto não é plano da plataforma (nada alterado)')
        break
      }

      case 'customer.member_removed':
      case 'subscription.deactivated': {
        const ok = await revokeAccess()
        await logEvent(eventType, planoDoAviso, email, userId, ok ? 'removido' : 'ignorado', ok ? 'assinatura encerrada' : 'não era o plano atual (nada alterado)')
        break
      }

      // Renovacao mensal paga: so atualiza a data da proxima cobranca (nao mexe em plano nem creditos).
      // Conta sem plano e sem assinatura guardada: o pagamento libera o plano (veja o penultimo caso).
      case 'invoice.payment_succeeded': {
        const paidSub: string | null = payload.event?.invoice?.subscriptionId || payload.event?.subscription?.id || null
        const planName = resolvePlanName(payload)
        const cur = await admin.from('profiles').select('hubla_subscription_id, subscription_status, refunded_at, email, whatsapp').eq('id', userId).maybeSingle()
        if (planName && paidSub && cur.data?.hubla_subscription_id === paidSub && cur.data?.subscription_status === 'past_due') {
          // Estava em atraso e pagou: o acesso volta na hora
          await admin.from('profiles').update({ subscription_status: 'active', updated_at: new Date().toISOString() }).eq('id', userId)
          await trackBilling(userId, payload, planName)
          await logEvent(eventType, planoDoAviso, email, userId, 'liberado', 'pagamento em atraso regularizado: ' + planName)
        } else if (planName && paidSub && cur.data?.hubla_subscription_id === paidSub && cur.data?.subscription_status === 'active') {
          await trackBilling(userId, payload, planName)
          await logEvent(eventType, planoDoAviso, email, userId, 'registrado', 'pagamento registrado: ' + planName)
        } else if (viaAlias && planName && paidSub && !cur.data?.hubla_subscription_id && cur.data?.subscription_status === 'active') {
          // Conta liberada a mao (compra com e-mail errado): guarda a assinatura da Hubla para as proximas renovacoes e recusas
          await admin.from('profiles').update({ hubla_subscription_id: paidSub, updated_at: new Date().toISOString() }).eq('id', userId)
          await trackBilling(userId, payload, planName)
          await logEvent(eventType, planoDoAviso, email, userId, 'registrado', 'pagamento registrado pelo e-mail alternativo: ' + planName)
        } else if (planName && paidSub && !cur.data?.hubla_subscription_id && cur.data?.subscription_status !== 'active' && cur.data?.subscription_status !== 'trialing') {
          // Compra de quem ainda nao tinha conta: a Hubla avisa "assinatura ativada" segundos antes de a conta existir,
          // e o plano se perdia. O pagamento confirmado libera (caso Janete, 28/12/2026).
          const ok = await grantAccess(paidSub)
          await logEvent(eventType, planoDoAviso, email, userId, ok ? 'liberado' : 'ignorado', ok ? 'plano liberado pelo pagamento: ' + planName : 'produto não é plano da plataforma (nada alterado)')
        } else if (!planName && cur.data?.refunded_at && (await comprasQueSobraram(admin, { emails: [cur.data.email, email], whatsapp: cur.data.whatsapp })).sobrou.length > 0) {
          // Conta fechada por reembolso e a pessoa comprou de novo (Mentoria ou Estrutura Express): a conta volta
          await admin.from('profiles').update({ refunded_at: null, ...(cur.data.subscription_status === 'canceled' ? { subscription_status: 'inactive' } : {}), updated_at: new Date().toISOString() }).eq('id', userId)
          await logEvent(eventType, planoDoAviso, email, userId, 'liberado', 'comprou de novo depois do reembolso: conta reaberta')
        } else {
          await logEvent(eventType, planoDoAviso, email, userId, 'ignorado', 'pagamento de outro produto ou assinatura')
        }
        break
      }

      // Renovacao recusada: bloqueia ate o aluno pagar. So vale para a assinatura que o aluno ja tem ativa
      // (primeira compra que falha nao tem plano ainda, entao nao muda nada)
      case 'invoice.payment_failed': {
        const failedSub: string | null = payload.event?.invoice?.subscriptionId || payload.event?.subscription?.id || null
        const cur = await admin.from('profiles').select('hubla_subscription_id, subscription_status, is_admin').eq('id', userId).maybeSingle()
        if (!cur.data?.is_admin && failedSub && cur.data?.hubla_subscription_id === failedSub && cur.data?.subscription_status === 'active') {
          await admin.from('profiles').update({ subscription_status: 'past_due', updated_at: new Date().toISOString() }).eq('id', userId)
          await logEvent(eventType, planoDoAviso, email, userId, 'bloqueado', 'renovação recusada: assinatura em atraso')
        } else {
          await logEvent(eventType, planoDoAviso, email, userId, 'ignorado', 'pagamento recusado sem plano ativo (nada alterado)')
        }
        break
      }

      // Reembolso concluido: tira so a compra devolvida. (A Hubla tambem manda "invoice.status_updated" junto; so tratamos este.)
      case 'invoice.refunded': {
        await aplicarReembolso(eventType, payload, email, userId, planoDoAviso, marcou)
        break
      }

      // Eventos apenas informativos, nao mudam o acesso
      case 'subscription.created':
      case 'subscription.expiring':
      case 'subscription.renewal_disabled':
      case 'subscription.renewal_enabled':
        console.log('[hubla-webhook] evento informativo:', eventType)
        break

      default:
        console.log('[hubla-webhook] evento nao tratado:', eventType)
        await logEvent(eventType, planoDoAviso, email, userId, 'ignorado', 'evento sem acao')
        break
    }

    return NextResponse.json({ received: true })
  } catch (err: any) {
    console.error('[hubla-webhook] erro:', err)
    return NextResponse.json({ error: err.message || 'Erro interno' }, { status: 500 })
  }
}
