import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { enviarEmailAcesso } from '@/lib/contaAutomatica'

export const dynamic = 'force-dynamic'

// So o admin: manda para o proprio e-mail um exemplo do e-mail de acesso (nao cria conta nenhuma).
export async function GET() {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  const user = data.user
  if (!user || !user.email) return NextResponse.json({ erro: 'Entre na plataforma primeiro.' }, { status: 401 })
  const pf = await supabase.from('profiles').select('is_admin, full_name').eq('id', user.id).maybeSingle()
  if (!pf.data || !(pf.data as any).is_admin) return NextResponse.json({ erro: 'Somente o admin.' }, { status: 403 })
  const senha = process.env.SENHA_PADRAO_COMPRA || ''
  if (!senha) return NextResponse.json({ ok: false, mensagem: 'A senha padrao ainda nao esta na Vercel.' })
  const ok = await enviarEmailAcesso(user.email, String((pf.data as any).full_name || ''), senha)
  return NextResponse.json(ok ? { ok: true, mensagem: 'E-mail de teste enviado para ' + user.email } : { ok: false, mensagem: 'Nao consegui enviar.' })
}
