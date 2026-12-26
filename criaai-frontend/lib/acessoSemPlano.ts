// Aluno SEM plano depois dos 7 primeiros dias: so ficam abertos os menus abaixo. O resto leva para a tela Planos.
// Nos 7 primeiros dias tudo fica normal (e ele nao pode saber que existem planos). Admin e suporte nunca sao bloqueados.
export const MENUS_ABERTOS_SEM_PLANO = [
  '/dashboard', // Painel do Aluno
  '/dashboard/comece-aqui', // aula inicial "Entendendo Tudo Agora"
  '/dashboard/chat', // chat do Junior (oculto do menu; abre pelo icone do cantinho)
  '/dashboard/suporte', // Suporte: WhatsApp da equipe
  '/dashboard/plataformas',
  '/dashboard/produtos',
  '/dashboard/vendas',
  '/dashboard/estrutura-express', // comprada a parte
  '/dashboard/criativos-manuais', // liberado para todos
  '/dashboard/biblioteca-criativos', // inspiracao de criativos: liberada para todos
  '/dashboard/ebook', // IA que gera Ebook: a Biblioteca de produtos e para todos; sem plano, no lugar do formulario aparece o aviso do plano (ordem do Breno, 10/12)
  '/dashboard/aulas', // Aulas ao Vivo: gratis para todos
  '/dashboard/planos',
  '/dashboard/perfil',
  '/dashboard/conta', // Minha conta: sempre abre
  '/dashboard/configuracoes',
]

export function bloqueadoSemPlano(profile: any): boolean {
  if (!profile || profile.is_admin || profile.is_support) return false
  const st = profile.subscription_status
  if (st === 'active' || st === 'trialing') return false
  const criado = profile.created_at ? new Date(profile.created_at).getTime() : 0
  if (!criado) return false
  return Date.now() - criado >= 7 * 24 * 60 * 60 * 1000
}

export function menuAbertoSemPlano(path: string): boolean {
  return MENUS_ABERTOS_SEM_PLANO.some(function(m) {
    return m === '/dashboard' ? path === '/dashboard' : (path === m || path.startsWith(m + '/'))
  })
}
