import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { adminClient } from '@/lib/whatsapp'
import { lerPassos } from '@/lib/jornadaPassos'

export const dynamic = 'force-dynamic'

async function quem() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const admin = adminClient()
  const p = await admin.from('profiles').select('is_admin, is_support').eq('id', user.id).maybeSingle()
  const equipe = !!(p.data && ((p.data as any).is_admin || (p.data as any).is_support))
  return { admin, id: user.id, equipe }
}

// Estado dos passos 1 e 2 do aluno logado
export async function GET() {
  const q = await quem()
  if (!q) return NextResponse.json({ error: 'Nao autenticado.' }, { status: 401 })
  return NextResponse.json(await lerPassos(q.admin, q.id, q.equipe))
}

// O aluno confirma que concluiu o passo 1 ou o passo 2
export async function POST(req: NextRequest) {
  const q = await quem()
  if (!q) return NextResponse.json({ error: 'Nao autenticado.' }, { status: 401 })
  let body: any = {}
  try { body = await req.json() } catch (e) { /* vazio */ }
  const passo = Number(body && body.passo)
  if (passo !== 1 && passo !== 2) return NextResponse.json({ error: 'Passo invalido.' }, { status: 400 })
  const campo = passo === 1 ? 'passo1' : 'passo2'
  const up = await q.admin.from('jornada_passos').upsert({ user_id: q.id, [campo]: true, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  if (up.error) return NextResponse.json({ error: 'Nao foi possivel salvar.' }, { status: 500 })
  return NextResponse.json(await lerPassos(q.admin, q.id, q.equipe))
}
