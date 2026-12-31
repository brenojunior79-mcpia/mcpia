import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { conferirAviso, enviarParaPublico } from '@/lib/pushEnvio'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Envio na hora (so admin). Para agendar: /api/push/agendar
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

    const me = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
    if (!me.data?.is_admin) return NextResponse.json({ error: 'Somente o admin pode enviar' }, { status: 403 })

    const c = conferirAviso(await req.json())
    if (!c.aviso) return NextResponse.json({ error: c.erro }, { status: 400 })
    const r = await enviarParaPublico(supabase, c.aviso, user.id)
    if (r.erro) return NextResponse.json({ error: r.erro }, { status: r.status || 500 })
    return NextResponse.json({ ok: true, total: r.total, sent: r.sent, failed: r.failed, removed: r.removed })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Erro ao enviar' }, { status: 500 })
  }
}
