import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { createClient as createAdmin } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NOMES: Record<string, string> = { mentoria: 'Plataforma do Cristão Próspero', express: 'Estrutura Express' }

// Compras do proprio aluno (tela Minha conta): so as dele, pelo e-mail e pelo id.
export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
  const email = String(user.email || '').toLowerCase().trim()
  const admin = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const hash = createHash('sha256').update(email).digest('hex').slice(0, 20)

  const [vendas, planos, hubla] = await Promise.all([
    admin.from('sales_ledger').select('product, amount, paid_at, refunded_at').eq('email_hash', hash).order('paid_at', { ascending: false }).limit(50),
    admin.from('billing_payments').select('amount, paid_at').eq('user_id', user.id).order('paid_at', { ascending: false }).limit(50),
    admin.from('hubla_compras').select('produto, cat, paid_at, reembolsado').ilike('email', email).order('paid_at', { ascending: false }).limit(50),
  ])

  const compras: { nome: string; valor: number | null; data: string; reembolsada: boolean }[] = []
  for (const v of (vendas.data || []) as any[]) {
    compras.push({ nome: NOMES[v.product] || 'Plataforma do Cristão Próspero', valor: Number(v.amount) || null, data: v.paid_at, reembolsada: !!v.refunded_at })
  }
  for (const p of (planos.data || []) as any[]) {
    compras.push({ nome: 'Plano de IA (mensalidade)', valor: Number(p.amount) || null, data: p.paid_at, reembolsada: false })
  }
  // Compras antigas que nao tem valor registrado: mostra so o produto e a data
  let temMentoria = compras.some(function(c) { return c.nome === NOMES.mentoria })
  let temExpress = compras.some(function(c) { return c.nome === NOMES.express })
  for (const h of (hubla.data || []) as any[]) {
    if (h.cat === 'm' && !temMentoria) { compras.push({ nome: NOMES.mentoria, valor: null, data: h.paid_at, reembolsada: !!h.reembolsado }); temMentoria = true }
    if (h.cat === 'e' && !temExpress) { compras.push({ nome: NOMES.express, valor: null, data: h.paid_at, reembolsada: !!h.reembolsado }); temExpress = true }
  }
  compras.sort(function(a, b) { return String(b.data).localeCompare(String(a.data)) })
  return NextResponse.json({ compras })
}
