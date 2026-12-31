import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { adminClient } from '@/lib/whatsapp'
import { processarAgendados } from '@/lib/pushAgenda'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

// Envia as notificacoes agendadas que ja estao na hora. So o relogio do banco chama (pg_cron "push-agendados", mesmo segredo dos fluxos).
export async function POST(req: NextRequest) {
  const db = adminClient()
  const s = await db.from('wa_auto_secret').select('secret').eq('id', 1).maybeSingle()
  const a = Buffer.from(req.headers.get('x-auto-secret') || ''), b = Buffer.from(String((s.data as any)?.secret || ''))
  if (!b.length || a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: 'Sem permissao.' }, { status: 403 })
  return NextResponse.json({ ok: true, ...(await processarAgendados(db)) })
}
