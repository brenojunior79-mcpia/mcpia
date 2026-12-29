import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { recordPayment, clearBilling, firstFutureDate, toAmount } from '@/lib/billing'
import { recordSale, markRefunded } from '@/lib/sales-ledger'
import { tirarCompraExterna } from '@/lib/reembolsoCompra'
import { avisarVendaAdmin } from '@/lib/pushAdmin'
import { trackReferralSale, trackReferralRefund } from '@/lib/referrals'
import { suspendePelaCakto } from '@/lib/suspensao'

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } }
)

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CAKTO_OFFER_TO_PLAN: Record<string, string> = {
  'jkx9urd_929562': 'Starter',
  'hqhmn8e': 'Pro',
  'kbwoae2': 'Premium',
}

const CAKTO_OFFER_TO_CREDITS: Record<string, number> = {
  'i74jv7b_943777': 10,
  '35j9btc_943780': 30,
  'bjwi3d9_943781': 100,
}

async function getPlanIdByName(planName: string): Promise<string | null> {
  const { data } = await admin.from('plans').select('id').eq('name', planName).maybeSingle()
  return data?.id || null
}

function resolvePlanName(payload: any): string | null {
  const offerId = payload.data?.offer?.id
  if (offerId && CAKTO_OFFER_TO_PLAN[offerId]) return CAKTO_OFFER_TO_PLAN[offerId]
  const price = payload.data?.offer?.price ?? payload.data?.baseAmount
  if (price !== undefined && price !== null) {
    const rounded = Math.round(Number(price) * 100) / 100
    if (rounded === 29.9) return 'Starter'
    if (rounded === 39.9) return 'Pro'
    if (rounded === 69.9) return 'Premium'
  }
  return null
}

function resolveCreditsPackage(payload: any): number | null {
  const offerId = payload.data?.offer?.id
  if (offerId && CAKTO_OFFER_TO_CREDITS[offerId]) return CAKTO_OFFER_TO_CREDITS[offerId]
  const price = payload.data?.offer?.price ?? payload.data?.baseAmount
  if (price !== undefined && price !== null) {
    const rounded = Math.round(Number(price) * 100) / 100
    if (rounded === 19.9) return 10
    if (rounded === 49.9) return 30
    if (rounded === 149.9) return 100
  }
  return null
}

function isSubscription(payload: any): boolean {
  return !!(payload.data?.subscription?.id)
}

function getCustomerEmail(payload: any): string | null {
  return (
    payload.data?.customer?.email ||
    payload.data?.subscription?.customer?.email ||
    payload.customer?.email ||
    null
  )
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const { data } = await admin
    .from('profiles')
    .select('id')
    .eq('email', email.toLowerCase().trim())
    .maybeSingle()
  return data?.id || null
}


// Produto da compra na lista compras_externas: e = Estrutura Express, m = Mentoria, c = creditos, o = outro (inclusive os planos)
function letraDoProduto(payload: any): string {
  const n = String(payload.data?.product?.name || payload.data?.offer?.name || '').toLowerCase()
  return n.indexOf('express') >= 0 ? 'e' : n.indexOf('mentoria') >= 0 ? 'm' : n.indexOf('cr') >= 0 && n.indexOf('dito') >= 0 ? 'c' : 'o'
}

// Conta a venda (ou o reembolso) no card "Melhores meses de vendas" do admin.
// Roda antes de procurar o aluno: quem compra Mentoria/Express quase nunca tem cadastro na plataforma.
async function trackSale(eventName: string, payload: any, email: string | null): Promise<void> {
  const d = payload.data || {}
  // Lista de compradores: quem compra por aqui pode se cadastrar na plataforma com este e-mail
  try {
    const em = String(email || '').trim().toLowerCase()
    if (em && eventName === 'purchase_approved') {
      const prod = letraDoProduto(payload)
      const tel = String(d.customer?.phone || '').replace(/\D/g, '').slice(-11)
      const ex = await admin.from('compras_externas').select('plataformas, produtos').eq('email', em).maybeSingle()
      const plats = String((ex.data as any)?.plataformas || '')
      const prods = String((ex.data as any)?.produtos || '')
      await admin.from('compras_externas').upsert({
        email: em, tel: tel.length >= 10 ? tel : null,
        plataformas: plats.indexOf('k') >= 0 ? plats : plats + 'k',
        produtos: prods.indexOf(prod) >= 0 ? prods : prods + prod,
        pago_mes: new Date().toISOString().slice(2, 7).replace('-', ''), reembolsada: false, origem: 'webhook-cakto',
      }, { onConflict: 'email' })
    } else if (em && (eventName === 'refund' || eventName === 'chargeback')) {
      // So a compra devolvida sai da lista: quem comprou outra coisa continua com ela
      await tirarCompraExterna(admin, em, letraDoProduto(payload))
    }
  } catch (e) { console.error('[cakto-webhook] lista de compradores:', e) }
  const id = d.refId || d.id
  if (eventName === 'purchase_approved') {
    await recordSale(admin, { provider: 'cakto', externalId: id, productName: d.product?.name || d.offer?.name, amount: d.baseAmount ?? d.offer?.price ?? d.amount, paidAt: d.paidAt || d.paid_at, email })
    await trackReferralSale(admin, { provider: 'cakto', externalId: id, productNames: [d.product?.name || d.offer?.name], email, name: d.customer?.name || '', paidAt: d.paidAt || d.paid_at, payload })
  } else if (eventName === 'refund' || eventName === 'chargeback') {
    await markRefunded(admin, { provider: 'cakto', externalId: id, email })
    await trackReferralRefund(admin, { provider: 'cakto', externalId: id, email })
  }
}

// Avisa o admin no celular quando cai uma venda ou renovacao paga
async function avisarVendaCakto(eventName: string, payload: any, email: string | null): Promise<void> {
  try {
    if (eventName !== 'purchase_approved' && eventName !== 'subscription_renewed') return
    const d = payload.data || {}
    const planName = resolvePlanName(payload)
    const pack = resolveCreditsPackage(payload)
    const produto = planName ? 'Plano ' + planName : pack ? 'Pacote de ' + pack + ' criativos' : String(d.product?.name || d.offer?.name || 'Produto')
    const v = Number(d.amount ?? d.baseAmount ?? d.offer?.price)
    const renovacao = eventName === 'subscription_renewed'
    const dia = new Date().toISOString().slice(0, 10)
    const chave = renovacao ? 'cakto-ren:' + (d.subscription?.id || d.id) + ':' + dia : 'cakto:' + (d.refId || d.id)
    await avisarVendaAdmin(admin, { chave, renovacao, produto, valor: isFinite(v) && v > 0 ? v : null, email, nome: d.customer?.name || '', origem: 'Cakto' })
  } catch (e) { console.error('[cakto-webhook] aviso venda:', e) }
}

// Registra a data do pagamento e da proxima cobranca (card "Assinaturas" do admin)
async function trackBilling(userId: string, payload: any, planName: string | null): Promise<void> {
  const sub = payload.data?.subscription || {}
  const next = firstFutureDate([sub.next_payment_date, sub.nextPaymentDate, sub.next_payment_at, sub.next_charge_date])
  const amount = toAmount(payload.data?.amount ?? payload.data?.offer?.price ?? payload.data?.baseAmount)
  await recordPayment(admin, { userId, provider: 'cakto', amount, planName, nextChargeAt: next })
}

// Historico de compras e reembolsos para o painel Admin (mesma tabela da Hubla, com provider = 'cakto')
async function logCakto(eventType: string, email: string | null, userId: string | null, action: string, note: string): Promise<void> {
  try {
    await admin.from('hubla_events').insert({ provider: 'cakto', event_type: eventType, email, user_id: userId, action, note: note.slice(0, 300) })
  } catch (e) {}
}

// Compra nova = o aluno nao tinha nenhum pagamento nos ultimos 45 dias (senao e' renovacao e nao vai pro historico)
async function isNewCustomer(userId: string): Promise<boolean> {
  try {
    const since = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString()
    const r = await admin.from('billing_payments').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('paid_at', since)
    return (r.count || 0) === 0
  } catch (e) {
    return false
  }
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json()

    const secretEnv = process.env.CAKTO_WEBHOOK_SECRET
    const incomingSecret = payload.secret || req.headers.get('x-cakto-secret') || req.nextUrl.searchParams.get('secret')

    // Sem segredo configurado o aviso NUNCA e aceito (antes, sem o segredo, qualquer pessoa podia simular uma compra)
    if (!secretEnv) {
      console.error('[cakto-webhook] CAKTO_WEBHOOK_SECRET nao configurado: aviso recusado')
      return NextResponse.json({ error: 'Webhook nao configurado' }, { status: 500 })
    }
    const a = Buffer.from(String(incomingSecret || ''))
    const b = Buffer.from(secretEnv)
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Assinatura invalida' }, { status: 401 })
    }

    const eventName: string = payload.event || payload.type || ''
    const email = getCustomerEmail(payload)

    await trackSale(eventName, payload, email)
    await avisarVendaCakto(eventName, payload, email)

    if (!email) {
      console.error('[cakto-webhook] sem email no payload')
      return NextResponse.json({ received: true, warning: 'sem email' })
    }

    const userId = await findUserIdByEmail(email)
    if (!userId) {
      console.error('[cakto-webhook] usuario nao encontrado para email', email)
      if (eventName === 'purchase_approved' || eventName === 'subscription_created' || eventName === 'refund' || eventName === 'chargeback') {
        await logCakto(eventName, email, null, 'ignorado', 'aluno nao encontrado na plataforma')
      }
      return NextResponse.json({ received: true, warning: 'usuario nao encontrado' })
    }

    const orderId = payload.data?.id || null

    switch (eventName) {
      case 'purchase_approved': {
        if (isSubscription(payload)) {
          // Compra de assinatura
          const planName = resolvePlanName(payload)
          const planId = planName ? await getPlanIdByName(planName) : null

          await admin
            .from('profiles')
            .update({
              subscription_status: 'active',
              plan_id: planId,
              payment_provider: 'cakto',
              cakto_order_id: orderId,
              credits_videos_used: 0,
              credits_ebooks_used: 0,
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId)

          if (!planId) {
            console.error('[cakto-webhook] plano nao identificado, offer:', JSON.stringify(payload.data?.offer))
          } else {
            const novo = await isNewCustomer(userId)
            await trackBilling(userId, payload, planName)
            if (novo) await logCakto(eventName, email, userId, 'liberado', 'plano: ' + planName)
          }
        } else {
          // Compra de creditos avulsos (pagamento unico)
          const credits = resolveCreditsPackage(payload)

          if (credits) {
            const profileResult = await admin
              .from('profiles')
              .select('credits_videos_extra')
              .eq('id', userId)
              .single()

            const current = profileResult.data?.credits_videos_extra || 0

            await admin
              .from('profiles')
              .update({
                credits_videos_extra: current + credits,
                payment_provider: 'cakto',
                updated_at: new Date().toISOString(),
              })
              .eq('id', userId)

            console.log('[cakto-webhook] ' + credits + ' creditos adicionados para', email)
            await logCakto(eventName, email, userId, 'liberado', 'créditos avulsos: +' + credits + ' vídeos')
          } else {
            console.error('[cakto-webhook] creditos nao identificados, offer:', JSON.stringify(payload.data?.offer))
          }
        }
        break
      }

      case 'subscription_created':
      case 'subscription_renewed': {
        const planName = resolvePlanName(payload)
        const planId = planName ? await getPlanIdByName(planName) : null

        await admin
          .from('profiles')
          .update({
            subscription_status: 'active',
            plan_id: planId,
            payment_provider: 'cakto',
            cakto_order_id: orderId,
            credits_videos_used: 0,
            credits_ebooks_used: 0,
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId)
        if (planId) {
          const novo = await isNewCustomer(userId)
          await trackBilling(userId, payload, planName)
          if (novo && eventName === 'subscription_created') await logCakto(eventName, email, userId, 'liberado', 'plano: ' + planName)
        }
        break
      }

      case 'subscription_canceled': {
        await admin
          .from('profiles')
          .update({
            subscription_status: 'canceled',
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId)
        await clearBilling(admin, userId)
        break
      }

      case 'subscription_renewal_refused':
      case 'purchase_refused': {
        // So suspende quem tem plano ativo da Cakto e teve a renovacao dele recusada. Cartao recusado em compra nova nao mexe na conta (lib/suspensao.ts)
        const cur = await admin.from('profiles').select('subscription_status, plan_id, payment_provider, is_admin, is_support, plans(name)').eq('id', userId).maybeSingle()
        const pl: any = (cur.data as any)?.plans
        const planoAtual: string | null = (Array.isArray(pl) ? pl[0]?.name : pl?.name) || null
        if (suspendePelaCakto(eventName, cur.data as any, resolvePlanName(payload), planoAtual)) {
          await admin.from('profiles').update({ subscription_status: 'past_due', updated_at: new Date().toISOString() }).eq('id', userId)
          await logCakto(eventName, email, userId, 'bloqueado', 'renovação recusada: assinatura em atraso')
        } else {
          await logCakto(eventName, email, userId, 'ignorado', 'cartão recusado sem plano da Cakto em atraso (nada alterado)')
        }
        break
      }

      case 'refund':
      case 'chargeback': {
        // Devolveu a Mentoria, a Estrutura Express ou creditos: o plano mensal e outra compra e continua. Plano pago por outro lugar tambem.
        const cur = await admin.from('profiles').select('subscription_status, payment_provider, is_admin').eq('id', userId).maybeSingle()
        const ehPlano = isSubscription(payload) || !!resolvePlanName(payload)
        const outroProduto = !ehPlano && (letraDoProduto(payload) !== 'o' || !!resolveCreditsPackage(payload))
        const outroLugar = cur.data?.subscription_status === 'active' && ['hubla', 'pix_manual', 'mercadopago'].indexOf(String(cur.data?.payment_provider || '')) >= 0
        if (cur.data?.is_admin || outroProduto || outroLugar) {
          await logCakto(eventName, email, userId, 'ignorado', cur.data?.is_admin ? 'conta admin' : 'reembolso de outra compra: o plano atual foi mantido')
          break
        }
        await admin
          .from('profiles')
          .update({
            subscription_status: 'canceled',
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId)
        await clearBilling(admin, userId, true)
        await logCakto(eventName, email, userId, 'removido', eventName === 'chargeback' ? 'chargeback (contestação no cartão)' : 'reembolso')
        break
      }

      default:
        console.log('[cakto-webhook] evento nao tratado:', eventName)
        break
    }

    return NextResponse.json({ received: true })
  } catch (err: any) {
    console.error('[cakto-webhook] erro:', err)
    return NextResponse.json({ error: err.message || 'Erro interno' }, { status: 500 })
  }
}
