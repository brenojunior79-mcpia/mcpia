// Entrar com o rosto/digital (passkey). O rosto nunca sai do celular: guardamos so a chave publica do aparelho.
import { NextRequest } from 'next/server'

export const COOKIE_DESAFIO = 'mcpia_pk_desafio'

export function dominio(req: NextRequest) {
  const bruto = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'www.mcpia.site'
  const host = bruto.split(':')[0]
  const local = host === 'localhost'
  return { rpID: host, origin: (local ? 'http://' : 'https://') + (local ? bruto : host) }
}

export function paraB64(u: Uint8Array) { return Buffer.from(u).toString('base64url') }
export function deB64(s: string) { return new Uint8Array(Buffer.from(s, 'base64url')) }
