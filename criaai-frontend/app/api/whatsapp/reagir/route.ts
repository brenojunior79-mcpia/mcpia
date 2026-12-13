import { NextRequest, NextResponse } from 'next/server'
import { acessoPermitido, adminClient, graphError, phoneIdDaConversa, postMessage, requireStaff, waConfig } from '@/lib/whatsapp'

export const dynamic = 'force-dynamic'

// Emojis que o painel oferece para reagir (o WhatsApp aceita qualquer emoji, mas o painel so manda estes)
const PERMITIDOS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

// Reage (ou tira a reacao) a uma mensagem da conversa, igual ao WhatsApp do celular
export async function POST(req: NextRequest) {
  const staffId = await requireStaff()
  if (!staffId) return NextResponse.json({ error: 'Sem permissao.' }, { status: 403 })
  const cfg = waConfig()
  if (!cfg.token) return NextResponse.json({ error: 'O WhatsApp ainda nao foi conectado.' }, { status: 400 })

  let input: any
  try { input = await req.json() } catch (e) { return NextResponse.json({ error: 'Pedido invalido.' }, { status: 400 }) }
  const convId = String(input?.conversationId || '')
  const msgId = String(input?.messageId || '')
  const emoji = typeof input?.emoji === 'string' ? input.emoji : ''
  if (!convId || !msgId) return NextResponse.json({ error: 'Pedido invalido.' }, { status: 400 })
  if (emoji && PERMITIDOS.indexOf(emoji) < 0) return NextResponse.json({ error: 'Emoji invalido.' }, { status: 400 })

  const admin = adminClient()
  const [perfil, c, m] = await Promise.all([
    admin.from('profiles').select('is_admin, wa_scope').eq('id', staffId).maybeSingle(),
    admin.from('wa_conversations').select('id, wa_id, assigned_to, connection_id').eq('id', convId).maybeSingle(),
    admin.from('wa_messages').select('id, wa_message_id').eq('id', msgId).eq('conversation_id', convId).maybeSingle(),
  ])
  if (!c.data) return NextResponse.json({ error: 'Conversa nao encontrada.' }, { status: 404 })
  if (!acessoPermitido(staffId, perfil.data, c.data)) return NextResponse.json({ error: 'Essa conversa nao esta com voce.' }, { status: 403 })
  const waMsg = (m.data as any)?.wa_message_id
  if (!waMsg) return NextResponse.json({ error: 'Nao da para reagir a esta mensagem.' }, { status: 400 })
  const phoneId = await phoneIdDaConversa(admin, (c.data as any).connection_id || null)
  if (!phoneId) return NextResponse.json({ error: 'O numero desta conversa nao esta mais cadastrado em Conexoes.' }, { status: 400 })

  // emoji vazio = tira a reacao
  const r = await postMessage({ messaging_product: 'whatsapp', recipient_type: 'individual', to: (c.data as any).wa_id, type: 'reaction', reaction: { message_id: waMsg, emoji } }, phoneId)
  if (!r.ok) return NextResponse.json({ error: graphError(r.data) }, { status: 400 })
  const up = await admin.from('wa_messages').update({ reacao_out: emoji || null }).eq('id', msgId)
  if (up.error) return NextResponse.json({ error: 'A reacao foi enviada, mas nao consegui guardar no painel.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
