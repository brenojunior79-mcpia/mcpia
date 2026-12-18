import { NextRequest, NextResponse } from 'next/server'
import { adminClient } from '@/lib/whatsapp'

export const dynamic = 'force-dynamic'

// "Esqueci minha senha": confere se existe conta com o e-mail antes de mandar o link
// (antes a tela dizia "Link enviado" para e-mail que nao existe e a pessoa ficava esperando um e-mail que nunca chegava).
// Freio por IP para ninguem ficar testando e-mails dos outros.
const tentativas = new Map<string, number[]>()

export async function POST(req: NextRequest) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sem-ip'
  const agora = Date.now()
  const lista = (tentativas.get(ip) || []).filter(function(t) { return agora - t < 10 * 60 * 1000 })
  if (lista.length >= 15) return NextResponse.json({ ok: false, erro: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 })
  lista.push(agora)
  tentativas.set(ip, lista)
  if (tentativas.size > 5000) tentativas.clear()

  let email = ''
  try { email = String((await req.json())?.email || '').trim().toLowerCase().slice(0, 200) } catch (e) {}
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ ok: false, existe: false })

  const padrao = email.replace(/[\\%_]/g, function(c) { return '\\' + c })
  const r = await adminClient().from('profiles').select('id').ilike('email', padrao).limit(1)
  if (r.error) {
    console.error('[senha] conferir conta:', r.error.message)
    // Se a conferencia falhar, nao trava a pessoa: segue mandando o link como antes
    return NextResponse.json({ ok: true, existe: true, conferido: false })
  }
  return NextResponse.json({ ok: true, existe: (r.data || []).length > 0, conferido: true })
}
