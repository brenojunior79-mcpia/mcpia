import { NextRequest, NextResponse } from 'next/server'
import { adminClient, requireAdmin } from '@/lib/whatsapp'
import { conferirAviso } from '@/lib/pushEnvio'
import { horaDeBrasilia } from '@/lib/pushAgenda'

export const dynamic = 'force-dynamic'

const CAMPOS = 'id, title, body, url, audience, enviar_em, status, erro'

// Lista as que ainda vao sair e as que falharam nos ultimos 7 dias (so admin). As enviadas aparecem em "Ultimos envios".
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Somente o admin' }, { status: 403 })
  const r = await adminClient().from('push_agendados').select(CAMPOS).in('status', ['agendado', 'enviando', 'falhou'])
    .gte('enviar_em', new Date(Date.now() - 7 * 86400000).toISOString()).order('enviar_em', { ascending: true }).limit(100)
  if (r.error) return NextResponse.json({ error: 'Não consegui carregar as agendadas.' }, { status: 500 })
  return NextResponse.json({ agendadas: r.data || [] })
}

// Agenda uma notificacao, ou cancela ({ acao: 'cancelar', id })
export async function POST(req: NextRequest) {
  const adminId = await requireAdmin()
  if (!adminId) return NextResponse.json({ error: 'Somente o admin' }, { status: 403 })
  const b: any = await req.json().catch(function() { return {} })
  const db = adminClient()

  if (b.acao === 'cancelar') {
    // Se ela ja comecou a sair, nao da mais para cancelar
    const r = await db.from('push_agendados').update({ status: 'cancelado', terminado_em: new Date().toISOString() }).eq('id', String(b.id || '')).in('status', ['agendado', 'falhou']).select('id')
    if (r.error) return NextResponse.json({ error: 'Não consegui cancelar. Tente de novo.' }, { status: 500 })
    if (!r.data || r.data.length === 0) return NextResponse.json({ error: 'Essa notificação já saiu ou já foi cancelada.' }, { status: 409 })
    return NextResponse.json({ ok: true })
  }

  const c = conferirAviso(b)
  if (!c.aviso) return NextResponse.json({ error: c.erro }, { status: 400 })
  const quando = horaDeBrasilia(String(b.data || ''), String(b.hora || ''))
  if (!quando) return NextResponse.json({ error: 'Escolha o dia e o horário.' }, { status: 400 })
  if (quando.getTime() <= Date.now()) return NextResponse.json({ error: 'Esse horário já passou. Escolha um horário mais para frente.' }, { status: 400 })
  if (quando.getTime() > Date.now() + 366 * 86400000) return NextResponse.json({ error: 'Escolha uma data de até 1 ano.' }, { status: 400 })
  const r = await db.from('push_agendados').insert({ ...c.aviso, enviar_em: quando.toISOString(), criado_por: adminId }).select(CAMPOS).single()
  if (r.error) {
    if (r.error.code === '23505') return NextResponse.json({ error: 'Essa notificação já está agendada para esse horário.' }, { status: 409 })
    console.error('[push-agendar]', r.error.message)
    return NextResponse.json({ error: 'Não consegui agendar. Tente de novo.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, agendada: r.data })
}
