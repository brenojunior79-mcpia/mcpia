import { NextRequest, NextResponse } from 'next/server'
import { acessoPermitido, adminClient, requireStaff } from '@/lib/whatsapp'
import { normalizarNumero } from '@/lib/waBroadcast'

export const dynamic = 'force-dynamic'

// Abre (ou acha) uma conversa com um numero que ainda nao falou com a gente.
// A primeira mensagem tem que ser um modelo aprovado: a tela ja mostra os modelos quando a pessoa nunca escreveu.
export async function POST(req: NextRequest) {
  const staffId = await requireStaff()
  if (!staffId) return NextResponse.json({ error: 'Sem permissao.' }, { status: 403 })
  let input: any
  try { input = await req.json() } catch (e) { return NextResponse.json({ error: 'Pedido invalido.' }, { status: 400 }) }
  const wa = normalizarNumero(input?.numero)
  if (!wa) return NextResponse.json({ error: 'Número inválido. Use DDD + número, por exemplo 37 99999-9999.' }, { status: 400 })
  const nome = String(input?.nome || '').trim().slice(0, 80) || null
  const connId = typeof input?.connectionId === 'string' && input.connectionId ? input.connectionId : null

  const admin = adminClient()
  const perfil = await admin.from('profiles').select('is_admin, wa_scope').eq('id', staffId).maybeSingle()
  if (!acessoPermitido(staffId, perfil.data, { assigned_to: null, connection_id: connId })) return NextResponse.json({ error: 'Você não atende esse número.' }, { status: 403 })
  if (connId) {
    const cn = await admin.from('wa_connections').select('id').eq('id', connId).maybeSingle()
    if (!cn.data) return NextResponse.json({ error: 'Número de envio não encontrado.' }, { status: 400 })
  }

  // Numero brasileiro com e sem o 9 e a mesma pessoa
  const m9 = wa.match(/^55(\d{2})(9?)(\d{8})$/)
  const variantes = m9 ? [wa, '55' + m9[1] + (m9[2] ? '' : '9') + m9[3]] : [wa]
  let q = admin.from('wa_conversations').select('id, status').in('wa_id', variantes)
  q = connId ? q.eq('connection_id', connId) : q.is('connection_id', null)
  const ex = await q.order('last_message_at', { ascending: false }).limit(1)
  const achada: any = ex.data && ex.data[0]
  if (achada) {
    if (achada.status === 'resolvida') await admin.from('wa_conversations').update({ status: 'aberta' }).eq('id', achada.id)
    return NextResponse.json({ id: achada.id, existia: true })
  }
  const m = await admin.rpc('wa_match_profile', { p_wa: wa })
  const agora = new Date().toISOString()
  const ins = await admin.from('wa_conversations').insert({
    wa_id: wa, name: nome, profile_id: m.data?.id || null, profile_label: m.data?.label || null, connection_id: connId,
    status: 'aberta', last_message_at: agora, last_text: 'Conversa iniciada pela equipe', unread: 0, assigned_to: staffId,
  }).select('id').single()
  if (ins.error || !ins.data) return NextResponse.json({ error: 'Não consegui abrir a conversa.' }, { status: 500 })
  return NextResponse.json({ id: ins.data.id, existia: false })
}
