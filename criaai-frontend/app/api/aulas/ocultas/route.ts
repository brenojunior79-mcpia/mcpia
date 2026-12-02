import { NextRequest, NextResponse } from 'next/server'
import { adminClient, requireAdmin } from '@/lib/whatsapp'
import { createClient } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

// Aulas ao vivo removidas pelo admin (guardadas em wa_settings, chave 'aulas_ocultas'). Qualquer aluno logado le; so admin muda.
function limpar(l: any): string[] {
  return (Array.isArray(l) ? l : []).map(function(x: any) { return String(x).replace(/[^0-9a-zA-Z]/g, '').slice(0, 20) }).filter(Boolean).slice(0, 200)
}

async function ler(): Promise<string[]> {
  const r = await adminClient().from('wa_settings').select('value').eq('key', 'aulas_ocultas').maybeSingle()
  return limpar((r.data?.value as any)?.lista)
}

export async function GET() {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) return NextResponse.json({ ocultas: [] }, { status: 401 })
  return NextResponse.json({ ocultas: await ler(), admin: !!(await requireAdmin()) })
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So administradores.' }, { status: 403 })
  let input: any
  try { input = await req.json() } catch (e) { return NextResponse.json({ error: 'Pedido invalido.' }, { status: 400 }) }
  const id = limpar([input?.id])[0]
  if (!id) return NextResponse.json({ error: 'Aula invalida.' }, { status: 400 })
  let lista = await ler()
  lista = input?.voltar ? lista.filter(function(x) { return x !== id }) : (lista.indexOf(id) === -1 ? lista.concat(id) : lista)
  const up = await adminClient().from('wa_settings').upsert({ key: 'aulas_ocultas', value: { lista }, updated_at: new Date().toISOString() })
  if (up.error) return NextResponse.json({ error: 'Nao foi possivel salvar.' }, { status: 500 })
  return NextResponse.json({ ok: true, ocultas: lista })
}
