// Passos 1 e 2 da jornada (Plataformas/Produtos e Criativos). Enquanto o aluno nao concluir os dois, o menu
// "Vendendo no Automatico" fica travado com um aviso (ordem do Breno, 26/12/2026).
// O aluno confirma cada passo num botao (fica salvo na conta, em jornada_passos). O sistema marca sozinho quando consegue:
//  - Passo 2: se o aluno ja gerou criativos pela plataforma;
//  - os dois: se o aluno ja assistiu alguma aula do Vendendo no Automatico (quem ja usa nao e travado).
// Admin e suporte nunca sao travados.

// Videos das aulas da pagina /dashboard/vendas (mantenha igual a lista da pagina se entrar aula nova)
export const AULAS_VENDAS_IDS: string[] = ['1233834722', '1133546045', '1177382733', '1133467600', '1145980958', '1256181454', '1233834672', '1141148142', '1141147901', '1141148283', '1141148031', '1141148207', '1155004255', '1155004367', '1133467724', '1133467607']

export type EstadoPassos = { passo1: boolean; passo2: boolean; liberado: boolean; auto: boolean }

export async function lerPassos(admin: any, userId: string, ehEquipe: boolean): Promise<EstadoPassos> {
  if (ehEquipe) return { passo1: true, passo2: true, liberado: true, auto: true }
  const [jp, ja, cr] = await Promise.all([
    admin.from('jornada_passos').select('passo1, passo2').eq('user_id', userId).maybeSingle(),
    admin.from('aulas_assistidas').select('video_id', { count: 'exact', head: true }).eq('user_id', userId).in('video_id', AULAS_VENDAS_IDS),
    admin.from('criativos_gerados').select('id', { count: 'exact', head: true }).eq('user_id', userId),
  ])
  const jaUsava = (ja.count || 0) > 0
  const gerou = (cr.count || 0) > 0
  const passo1 = !!(jp.data && (jp.data as any).passo1) || jaUsava
  const passo2 = !!(jp.data && (jp.data as any).passo2) || jaUsava || gerou
  return { passo1, passo2, liberado: passo1 && passo2, auto: jaUsava }
}
