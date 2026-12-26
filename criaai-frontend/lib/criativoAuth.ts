import { createClient } from '@/lib/supabase-server'
import { createClient as createAdminClient } from '@supabase/supabase-js'

// IA que gera Criativos liberada para os alunos. Cada criativo pronto gasta 1 credito do plano
// (mesmos creditos mostrados em Planos / Conta). Admin nao gasta. Para fechar de novo, volte para false.
export const LIBERADO_ALUNOS = true

// Aluno novo (menos de 7 dias de cadastro) e sem plano: pode gerar so 2 criativos de teste e nao pode saber que existem planos.
export const DIAS_ALUNO_NOVO = 7
export const CRIATIVOS_TESTE = 2

export type SaldoCriativo = { logado: boolean; admin: boolean; ilimitado: boolean; temPlano: boolean; novo: boolean; limite: number; usados: number; restante: number; semanal: number; restanteCreditos: number }

// Le o perfil e calcula o saldo de criativos (credits_videos do plano + creditos extras - usados)
export async function saldoCriativo(): Promise<(SaldoCriativo & { id: string }) | null> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const p = await supabase.from('profiles').select('is_admin, created_at, subscription_status, credits_videos_used, credits_videos_extra, criativos_semana, plans(credits_videos, is_unlimited)').eq('id', user.id).maybeSingle()
  const d: any = p.data || {}
  const admin = !!d.is_admin
  const planoAtivo = d.subscription_status === 'active' || d.subscription_status === 'trialing'
  const plano: any = Array.isArray(d.plans) ? d.plans[0] : d.plans
  const base = planoAtivo ? Number(plano?.credits_videos || 0) : 0
  const criado = d.created_at ? new Date(d.created_at).getTime() : 0
  const novo = !admin && !planoAtivo && criado > 0 && (Date.now() - criado) < DIAS_ALUNO_NOVO * 24 * 60 * 60 * 1000
  const limite = base + Number(d.credits_videos_extra || 0) + (novo ? CRIATIVOS_TESTE : 0)
  const usados = Number(d.credits_videos_used || 0)
  const ilimitado = admin || (planoAtivo && !!plano?.is_unlimited)
  const restanteCreditos = Math.max(0, limite - usados)
  // Liberacao por semana (feita pelo Breno para alunos especificos): renova toda segunda-feira, horario de Brasilia
  const semanal = Number(d.criativos_semana || 0)
  let restanteSemana = 0
  if (semanal > 0 && !ilimitado) {
    const br = new Date(Date.now() - 3 * 3600 * 1000)
    const diasDesdeSegunda = (br.getUTCDay() + 6) % 7
    const inicio = new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate() - diasDesdeSegunda, 3, 0, 0)).toISOString()
    // A tabela de registros so e lida pelo servidor (sem acesso direto do aluno)
    const adm = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
    const ev = await adm.from('criativo_eventos').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', inicio)
    restanteSemana = Math.max(0, semanal - Number(ev.count || 0))
  }
  return { id: user.id, logado: true, admin, ilimitado, temPlano: planoAtivo, novo, limite: limite + semanal, usados, semanal, restanteCreditos, restante: ilimitado ? 999999 : restanteCreditos + restanteSemana }
}

export async function usuarioCriativo(): Promise<{ id: string; admin: boolean } | null> {
  const s = await saldoCriativo()
  if (!s) return null
  if (s.admin) return { id: s.id, admin: true }
  if (!LIBERADO_ALUNOS) return null
  if (s.restante <= 0) return null
  return { id: s.id, admin: false }
}

// Mensagem de quando usuarioCriativo() nega o acesso
export async function msgBloqueioCriativo(): Promise<string> {
  const s = await saldoCriativo()
  if (!s) return 'Entre na sua conta para usar a IA que gera Criativos.'
  if (!LIBERADO_ALUNOS && !s.admin) return 'Este recurso esta em atualizacao no momento.'
  // Aluno novo nunca fica sabendo de plano: depois dos 2 criativos de teste aparece "em atualizacao"
  if (s.novo) return 'Este recurso esta em atualizacao no momento.'
  if (!s.temPlano && s.limite <= 0) return 'Assine um plano para usar a IA que gera Criativos.'
  return 'Seus creditos de criativo acabaram. Veja em Planos como conseguir mais.'
}
