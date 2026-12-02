import { NextRequest, NextResponse } from 'next/server'
import { generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server'
import { adminClient } from '@/lib/whatsapp'
import { COOKIE_DESAFIO, dominio, deB64 } from '@/lib/passkey'

export const dynamic = 'force-dynamic'

// GET: desafio para entrar com o rosto. POST: confere a assinatura do aparelho e devolve um codigo de login de uso unico.
export async function GET(req: NextRequest) {
  const { rpID } = dominio(req)
  const opcoes = await generateAuthenticationOptions({ rpID, userVerification: 'required' })
  const res = NextResponse.json(opcoes)
  res.cookies.set(COOKIE_DESAFIO, opcoes.challenge, { httpOnly: true, secure: true, sameSite: 'strict', maxAge: 300, path: '/' })
  return res
}

export async function POST(req: NextRequest) {
  const desafio = req.cookies.get(COOKIE_DESAFIO)?.value
  if (!desafio) return NextResponse.json({ erro: 'tempo' }, { status: 400 })
  const { rpID, origin } = dominio(req)
  const db = adminClient()
  try {
    const corpo = await req.json()
    const { data: cred } = await db.from('passkeys').select('*').eq('id', String((corpo && corpo.id) || '')).maybeSingle()
    if (!cred) return NextResponse.json({ erro: 'nao_cadastrado' }, { status: 404 })
    const v = await verifyAuthenticationResponse({
      response: corpo, expectedChallenge: desafio, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
      credential: { id: cred.id, publicKey: deB64(cred.public_key), counter: Number(cred.counter || 0), transports: cred.transports || undefined },
    })
    if (!v.verified) return NextResponse.json({ erro: 'falhou' }, { status: 401 })
    await db.from('passkeys').update({ counter: v.authenticationInfo.newCounter, last_used_at: new Date().toISOString() }).eq('id', cred.id)
    const { data: u } = await db.auth.admin.getUserById(cred.user_id)
    const email = u && u.user && u.user.email
    if (!email) return NextResponse.json({ erro: 'conta' }, { status: 404 })
    // Gera um codigo de login de uso unico (nao envia e-mail); o navegador troca pelo login normal.
    const { data: link, error } = await db.auth.admin.generateLink({ type: 'magiclink', email })
    if (error || !link || !link.properties) return NextResponse.json({ erro: 'sessao' }, { status: 500 })
    const res = NextResponse.json({ token_hash: link.properties.hashed_token })
    res.cookies.delete(COOKIE_DESAFIO)
    return res
  } catch (e) {
    return NextResponse.json({ erro: 'falhou' }, { status: 400 })
  }
}
