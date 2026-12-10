// Chat de suporte dentro da plataforma (app/api/chat e o robo app/api/chat/auto/run): pedido de reembolso vai direto para o Breno.
// Ordem do Breno: o Junior nao fala NADA de reembolso (nem pergunta o motivo, nem "anotei o seu pedido", nem prazo).
// Igual ao WhatsApp (lib/waIA.ts): a conversa fica com a equipe (chat_takeovers, o aluno ve "Um atendente da equipe esta cuidando
// da sua conversa") e o Breno recebe um aviso no celular. Para o Junior voltar, e so devolver a conversa em Conversas do Suporte.
import { avisarAdminUmaVez } from '@/lib/pushAdmin'
import { conversaDeReembolso, JANELA_REEMBOLSO_MS, type FalaConversa } from '@/lib/juniorReembolso'

function diaBrasilia(): string { return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10) }

// A conversa do aluno esta num pedido de reembolso? Olha as ultimas 72 h guardadas (aluno, Junior e equipe) mais as falas do aluno
// que ainda nao foram guardadas. Se a equipe devolveu a conversa para o Junior, so conta o que veio depois.
export async function chatEmReembolso(admin: any, userId: string, falasNovas: string[]): Promise<boolean> {
  try {
    let desde: number | null = null
    const tk = await admin.from('chat_takeovers').select('active, updated_at').eq('user_id', userId).maybeSingle()
    if (tk.data && tk.data.active === false && tk.data.updated_at) desde = new Date(tk.data.updated_at).getTime()
    const r = await admin.from('chat_messages').select('role, content, created_at').eq('user_id', userId)
      .gte('created_at', new Date(Date.now() - JANELA_REEMBOLSO_MS).toISOString()).order('created_at', { ascending: false }).limit(60)
    const falas: FalaConversa[] = ((r.data || []) as any[]).reverse().map(function(l: any) {
      return { quem: l.role === 'user' ? 'pessoa' : l.role === 'admin' ? 'equipe' : 'junior', texto: String(l.content || ''), em: l.created_at } as FalaConversa
    })
    for (const t of falasNovas) if (String(t || '').trim()) falas.push({ quem: 'pessoa', texto: String(t), em: Date.now() })
    return conversaDeReembolso(falas, { desde })
  } catch (e) {
    console.error('[chat] reembolso: erro ao olhar a conversa')
    return false
  }
}

// Passa a conversa para o Breno: fica com a equipe (o Junior para de responder este aluno) em Conversas do Suporte.
// Sem aviso no celular (ordem do Breno, 10/12/2026): ele confere quando entrar.
export async function passarChatParaBrenoPorReembolso(admin: any, userId: string): Promise<void> {
  try {
    const dono = await admin.from('profiles').select('id').eq('is_admin', true).order('created_at', { ascending: true }).limit(1).maybeSingle()
    await admin.from('chat_takeovers').upsert({ user_id: userId, active: true, taken_by: (dono.data as any)?.id || null, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  } catch (e) { console.error('[chat] reembolso: nao deu para passar a conversa') }
}

// O Junior marcou [[HUMANO]] no chat do site (caso que ele nao resolve, ex.: pagamento que o sistema nao acha): avisa o Breno,
// porque no site nao existe "passar a conversa" automatico. Uma vez por aluno por dia.
export async function avisarBrenoCasoDoChat(admin: any, userId: string): Promise<void> {
  let prim = ''
  try {
    const pf = await admin.from('profiles').select('full_name').eq('id', userId).maybeSingle()
    prim = String((pf.data as any)?.full_name || '').trim().split(/\s+/)[0] || ''
  } catch (e) { /* segue sem o nome */ }
  await avisarAdminUmaVez(admin, 'humano-chat:' + userId + ':' + diaBrasilia(), {
    title: '🙋 Um aluno precisa de você no chat',
    body: (prim || 'Um aluno') + ' tem um caso que o Júnior não consegue resolver sozinho. Veja em Conversas do Suporte.',
    url: '/dashboard/admin/conversas',
  })
}
