import { NextRequest, NextResponse } from 'next/server'
import { adminClient, requireAdmin, requireStaff } from '@/lib/whatsapp'
import { responderUltimaPendente, responderPendentesGeral, estadoAgendaIA, assistenteAtendendoAgora, resumoSemana } from '@/lib/waIA'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// Le se o assistente esta ligado para TODAS as conversas (qualquer pessoa da equipe pode ver)
export async function GET() {
  const uid = await requireStaff()
  if (!uid) return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })
  const a = await estadoAgendaIA(adminClient())
  // geral = o assistente esta atendendo todas as conversas AGORA (ligado a mao ou dentro da agenda)
  return NextResponse.json({ geral: assistenteAtendendoAgora(a), manual: a.geral, agenda: a.agendaAtiva, recuperacao: a.recuperacao, inicio: a.inicio || a.horario.days.mon.start, fim: a.fim || a.horario.days.mon.end, dentro: a.dentro, resumo: resumoSemana(a.horario) })
}

// Liga ou desliga o assistente de IA numa conversa (ids + ativo) ou em todas (geral). SOMENTE o admin (atendentes nao conseguem).
export async function POST(req: NextRequest) {
  const adminId = await requireAdmin()
  if (!adminId) return NextResponse.json({ error: 'Somente o admin pode ligar ou desligar o assistente.' }, { status: 403 })
  let body: any = {}
  try { body = await req.json() } catch (e) {}

  // Agenda diaria: o assistente liga sozinho dentro da janela (ex.: 08:00 as 20:00, todos os dias)
  if (typeof body?.agenda === 'boolean') {
    const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/
    const upd: any = { id: 1, agenda_ativa: body.agenda, atualizado_em: new Date().toISOString() }
    if (hhmm.test(String(body.inicio))) upd.agenda_inicio = String(body.inicio)
    if (hhmm.test(String(body.fim))) upd.agenda_fim = String(body.fim)
    const r = await adminClient().from('wa_ia_config').upsert(upd)
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  // Junior na Recuperacao (24 horas, todos os dias): chave propria, separada do horario do suporte (ordem do Breno, 15/12/2026)
  if (typeof body?.recuperacao === 'boolean') {
    const db = adminClient()
    const r = await db.from('wa_settings').upsert({ key: 'ia_recuperacao', value: { ativo: body.recuperacao }, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
    // Ligou: responde quem ficou sem resposta na Recuperacao (ultimas 24 horas)
    const respondendo = body.recuperacao ? await responderPendentesGeral(db, 'recuperacao') : 0
    return NextResponse.json({ ok: true, recuperacao: body.recuperacao, respondendo })
  }

  // Todas as conversas (inclusive as novas que chegarem)
  if (typeof body?.geral === 'boolean') {
    const r = await adminClient().from('wa_ia_config').upsert({ id: 1, geral: body.geral, atualizado_em: new Date().toISOString() })
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
    // Ligou para todas: o assistente tambem responde as mensagens que ja estavam sem resposta
    const respondendo = body.geral ? await responderPendentesGeral(adminClient()) : 0
    return NextResponse.json({ ok: true, geral: body.geral, respondendo })
  }

  const ids: string[] = (Array.isArray(body?.ids) ? body.ids : body?.id ? [body.id] : []).map(function(x: any) { return String(x) }).filter(Boolean).slice(0, 500)
  if (ids.length === 0 || typeof body?.ativo !== 'boolean') return NextResponse.json({ error: 'Pedido invalido.' }, { status: 400 })
  const ativo: boolean = body.ativo
  // Desligar numa conversa vale mesmo com o assistente geral ligado (ia_humano); ligar tira essa marca
  const r = await adminClient().from('wa_conversations').update({ ia_ativa: ativo, ia_humano: !ativo, ia_ativada_em: ativo ? new Date().toISOString() : null }).in('id', ids).select('id')
  if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 })
  // Ligou: o assistente responde na hora a ultima mensagem que ainda estava sem resposta (ate 20 conversas por vez, 5 de cada vez)
  let respondendo = 0
  if (ativo) {
    const db = adminClient()
    const fila = (r.data || []).map(function(x: any) { return String(x.id) }).slice(0, 20)
    const inicio = Date.now()
    for (let i = 0; i < fila.length; i += 5) {
      if (Date.now() - inicio > 40000) break
      const lote = fila.slice(i, i + 5)
      const res = await Promise.all(lote.map(function(id: string) { return responderUltimaPendente(db, id) }))
      respondendo += res.filter(Boolean).length
    }
  }
  return NextResponse.json({ ok: true, ativo, total: (r.data || []).length, respondendo })
}
