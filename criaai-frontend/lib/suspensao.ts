// Quando a conta pode ficar SUSPENSA por falta de pagamento (tela vermelha, components/layout/PagamentoAtrasado.tsx).
// Caso Mari Orleide (23/12/2026): a Cakto avisa "cartao recusado" para qualquer compra, e o site suspendia a conta de quem nem tinha plano.
// Agora so suspende quem TEM plano ativo pago por ali e teve a RENOVACAO dele recusada. Sem plano nao existe divida.

export type PerfilSuspensao = {
  subscription_status?: string | null
  plan_id?: string | null
  payment_provider?: string | null
  is_admin?: boolean | null
  is_support?: boolean | null
}

// Aviso da Cakto: 'purchase_refused' (compra nova recusada) nunca suspende. 'subscription_renewal_refused' so vale para o plano que a pessoa usa hoje.
export function suspendePelaCakto(evento: string, perfil: PerfilSuspensao | null | undefined, planoDoAviso: string | null, planoAtual: string | null): boolean {
  if (evento !== 'subscription_renewal_refused' || !perfil) return false
  if (perfil.is_admin || perfil.is_support) return false
  if (perfil.subscription_status !== 'active' || !perfil.plan_id || perfil.payment_provider !== 'cakto') return false
  return !planoDoAviso || !planoAtual || planoDoAviso === planoAtual
}

// Tela vermelha: so para quem tem plano e esta em atraso (admin e suporte nunca sao bloqueados)
export function contaSuspensa(perfil: PerfilSuspensao | null | undefined): boolean {
  return !!perfil && perfil.subscription_status === 'past_due' && !!perfil.plan_id && !perfil.is_admin && !perfil.is_support
}
