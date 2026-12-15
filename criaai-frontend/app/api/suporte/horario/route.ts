import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { adminClient } from '@/lib/whatsapp'
import { abertoAgora, normalizar, DIAS, horarioPorExtenso } from '@/lib/waHours'

export const dynamic = 'force-dynamic'

// Horario de atendimento da equipe no WhatsApp, para a tela "Suporte" do aluno.
// Le o mesmo horario configurado no painel (Atendimento > Horario), entao a tela sempre bate com o aviso automatico.
export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Nao autenticado.' }, { status: 401 })
  const r = await adminClient().from('wa_settings').select('value').eq('key', 'hours').maybeSingle()
  const h = normalizar(r.data ? (r.data as any).value : null)
  return NextResponse.json({
    aberto: abertoAgora(h),
    resumo: horarioPorExtenso(h),
    dias: DIAS.map(function(d) { return { nome: d.nome, on: h.days[d.k].on, start: h.days[d.k].start, end: h.days[d.k].end } }),
  })
}
