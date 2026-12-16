import { NextRequest, NextResponse } from 'next/server'
import { adminClient, requireAdmin } from '@/lib/whatsapp'
import { cancelarFluxo, dispararFluxo, ehUuid, estadoFluxos, type ConvFluxo } from '@/lib/waSeqConversa'

export const dynamic = 'force-dynamic'

async function lerConversa(admin: any, id: string): Promise<ConvFluxo | null> {
  if (!ehUuid(id)) return null
  const r = await admin.from('wa_conversations').select('id, wa_id, name, connection_id, last_inbound_at').eq('id', id).maybeSingle()
  return (r.data as ConvFluxo) || null
}

// Em qual fluxo a pessoa desta conversa esta e quais fluxos podem ser disparados para ela (so admin)
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Só administradores.' }, { status: 403 })
  const admin = adminClient()
  const c = await lerConversa(admin, req.nextUrl.searchParams.get('conv') || '')
  if (!c) return NextResponse.json({ error: 'Conversa não encontrada.' }, { status: 404 })
  return NextResponse.json(await estadoFluxos(admin, c))
}

// Cancela o fluxo em que a pessoa esta ou dispara um fluxo para ela (so admin)
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Só administradores.' }, { status: 403 })
  let b: any
  try { b = await req.json() } catch (e) { return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 }) }
  const admin = adminClient()
  const c = await lerConversa(admin, String((b && b.conv) || ''))
  if (!c) return NextResponse.json({ error: 'Conversa não encontrada.' }, { status: 404 })
  if (b.acao === 'cancelar') {
    const n = await cancelarFluxo(admin, c, String(b.run || ''))
    const estado = await estadoFluxos(admin, c)
    if (n === 0) return NextResponse.json({ error: 'Esse fluxo já tinha terminado.', ...estado }, { status: 409 })
    return NextResponse.json({ ok: true, ...estado })
  }
  if (b.acao === 'disparar') {
    const r = await dispararFluxo(admin, c, String(b.seq || ''))
    if (!r.ok) return NextResponse.json({ error: r.erro }, { status: r.status })
    return NextResponse.json({ ok: true, ...(await estadoFluxos(admin, c)) })
  }
  return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
}
