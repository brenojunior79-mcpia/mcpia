import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import Sidebar from '@/components/layout/Sidebar'
import Topbar from '@/components/layout/Topbar'
import InstallTracker from '@/components/layout/InstallTracker'
import PushSetup from '@/components/layout/PushSetup'
import PresenceTracker from '@/components/layout/PresenceTracker'
import JuniorFlutuante from '@/components/layout/JuniorFlutuante'
import RefundBlocked from '@/components/layout/RefundBlocked'
import PagamentoAtrasado from '@/components/layout/PagamentoAtrasado'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import ReferralClaim from '@/components/referral/ReferralClaim'
import PopupPlano from '@/components/layout/PopupPlano'
import GuardaPlano from '@/components/layout/GuardaPlano'
import { bloqueadoSemPlano } from '@/lib/acessoSemPlano'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*, plans(name, credits_videos, credits_ebooks, is_unlimited, price_monthly)')
    .eq('id', user.id)
    .single()

  // Reembolsado: sem acesso a nenhum menu (admin nunca e bloqueado; quem comprar de novo volta a ter acesso)
  const hasPlan = profile?.subscription_status === 'active' || profile?.subscription_status === 'trialing'
  if (profile?.refunded_at && !profile?.is_admin && !hasPlan) {
    // Plano que a pessoa tinha (para o botao levar direto ao pagamento dele); sem plano na conta, olha a ultima compra
    let planoAntigo = String((profile as any)?.plans?.name || '')
    if (!planoAntigo && user.email) {
      try {
        const adm = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
        const c = await adm.from('hubla_compras').select('plano').eq('email', user.email.toLowerCase()).eq('cat', 'p').not('plano', 'is', null).order('paid_at', { ascending: false }).limit(1)
        planoAntigo = String((c.data && c.data[0] && (c.data[0] as any).plano) || '')
      } catch (e) {}
    }
    return <RefundBlocked name={(profile?.full_name || '').split(' ')[0] || ''} planName={planoAntigo} />
  }

  // Pagamento em atraso: nenhum menu ate regularizar (admin e suporte nunca sao bloqueados)
  if (profile?.subscription_status === 'past_due' && !profile?.is_admin && !profile?.is_support) {
    return <PagamentoAtrasado name={(profile?.full_name || '').split(' ')[0] || ''} planName={String((profile as any)?.plans?.name || '')} />
  }

  // Sem plano depois dos 7 dias: so Plataformas, Produtos em Alta, Vendendo no Automatico e Estrutura Express
  const semPlano7 = bloqueadoSemPlano(profile)

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar profile={profile} user={user} />
      {/* Pop-up de plano (cupom FE10) desligado. Para voltar: importe PlanPopup de '@/components/layout/PlanPopup' e coloque <PlanPopup profile={profile} user={user} /> aqui. */}
      {/* Pop-up do dia: Black Friday da Estrutura Express 2.0 (antes era o da aula de anuncios: components/layout/PopupAnuncios.tsx) */}
      <PopupPlano user={user} ativo={semPlano7} nome={(profile?.full_name || '').split(' ')[0] || ''} />
      <GuardaPlano ativo={semPlano7} />
      {/* Pop-up "Quer entrar com o rosto" desligado a pedido do Breno. Para voltar: coloque <OfertaRosto /> aqui de novo. */}
      <InstallTracker />
      <PresenceTracker />
      <ReferralClaim />
      <PushSetup user={user} />
      <JuniorFlutuante />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Topbar profile={profile} user={user} />
        <main style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', minHeight: 0, minWidth: 0, maxWidth: '100vw' }}>{children}</main>
      </div>
    </div>
  )
}
