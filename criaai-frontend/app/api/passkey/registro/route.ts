import { NextRequest, NextResponse } from 'next/server'
import { generateRegistrationOptions, verifyRegistrationResponse } from '@simplewebauthn/server'
import { createClient } from '@/lib/supabase-server'
import { adminClient } from '@/lib/whatsapp'
import { COOKIE_DESAFIO, dominio, paraB64 } from '@/lib/passkey'

export const dynamic = 'force-dynamic'

// GET: opcoes para cadastrar o rosto deste aparelho. POST: confere e salva a chave publica.
export async function GET(req: NextRequest) {
  const { data } = await createClient().auth.getUser()
  const user = data.user
  if (!user) return NextResponse.json({ erro: 'login' }, { status: 401 })
  const { rpID } = dominio(req)
  const { data: atuais } = await adminClient().from('passkeys').select('id, transports').eq('user_id', user.id)
  const opcoes = await generateRegistrationOptions({
    rpName: 'Cristão Próspero',
    rpID,
    userName: user.email || user.id,
    userID: new TextEncoder().encode(user.id),
    attestationType: 'none',
    excludeCredentials: (atuais || []).map(function(c: any) { return { id: c.id, transports: c.transports || undefined } }),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
  })
  const res = NextResponse.json(opcoes)
  res.cookies.set(COOKIE_DESAFIO, opcoes.challenge, { httpOnly: true, secure: true, sameSite: 'strict', maxAge: 300, path: '/' })
  return res
}

export async function POST(req: NextRequest) {
  const { data } = await createClient().auth.getUser()
  const user = data.user
  if (!user) return NextResponse.json({ erro: 'login' }, { status: 401 })
  const desafio = req.cookies.get(COOKIE_DESAFIO)?.value
  if (!desafio) return NextResponse.json({ erro: 'tempo' }, { status: 400 })
  const { rpID, origin } = dominio(req)
  try {
    const corpo = await req.json()
    const v = await verifyRegistrationResponse({ response: corpo, expectedChallenge: desafio, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true })
    if (!v.verified || !v.registrationInfo) return NextResponse.json({ erro: 'falhou' }, { status: 400 })
    const c = v.registrationInfo.credential
    const { error } = await adminClient().from('passkeys').upsert({
      id: c.id, user_id: user.id, public_key: paraB64(c.publicKey), counter: c.counter,
      transports: c.transports || null, aparelho: (req.headers.get('user-agent') || '').slice(0, 200),
    })
    if (error) return NextResponse.json({ erro: 'salvar' }, { status: 500 })
    const res = NextResponse.json({ ok: true })
    res.cookies.delete(COOKIE_DESAFIO)
    return res
  } catch (e) {
    return NextResponse.json({ erro: 'falhou' }, { status: 400 })
  }
}
