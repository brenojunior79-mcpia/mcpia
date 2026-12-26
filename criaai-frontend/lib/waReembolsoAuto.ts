// Pedido de reembolso, compra em dobro ou cancelamento do plano mensal no WhatsApp: a conversa vai para o Breno e nada e enviado.
// Ate 22/12/2026 o sistema tambem mandava sozinho a resposta rapida "REEMBOLSO"; o Breno mandou desligar em 23/12/2026
// ("Nao precisa enviar nada. Apenas transfira para mim. E nao responda nada."). O botao "REEMBOLSO" do Atendimento continua, para ele mandar na mao.
import { avisoDoPedido, ehAvisoDePedido, type MotivoPedido } from '@/lib/juniorReembolso'

// A conversa vai para o Breno (ordem do Breno, 16/12/2026): assistente desligado nela, conversa com a equipe e atribuida a ele
// (se ninguem pegou), respostas do Junior que ainda nao sairam canceladas e uma nota dizendo o caso (reembolso, comprou 2 vezes
// ou cancelar o plano), uma vez so depois da ultima resposta da equipe. Vale tambem com o assistente desligado na conversa.
// Sem aviso no celular (ordem do Breno, 10/12/2026): ele confere quando entrar no Atendimento.
export async function passarPedidoParaBreno(admin: any, convId: string, motivo: MotivoPedido): Promise<void> {
  const agoraIso = new Date().toISOString()
  try { await admin.from('wa_ia_fila').update({ estado: 'cancelado', erro: 'reembolso', finalizado_em: agoraIso }).eq('conversation_id', convId).eq('estado', 'pendente') } catch (e) { /* segue */ }
  try {
    const ult = await admin.from('wa_messages').select('type, body, direction, sent_by').eq('conversation_id', convId).order('created_at', { ascending: false }).limit(80)
    let jaTem = false
    for (const m of ((ult.data || []) as any[])) {
      if (m.type === 'system') { if (ehAvisoDePedido(String(m.body || ''))) { jaTem = true; break } continue }
      if (m.direction === 'out' && m.sent_by) break
    }
    if (!jaTem) await admin.from('wa_messages').insert({ conversation_id: convId, direction: 'out', type: 'system', body: avisoDoPedido(motivo), status: 'sent', sent_by: null, created_at: agoraIso })
    // Ordem do Breno (26/12/2026): conversa de reembolso (e compra em dobro / cancelar plano) vai para a aba Arquivadas, onde ele confere
    const upd: any = { ia_ativa: false, ia_humano: true, arquivada: true }
    const atual = await admin.from('wa_conversations').select('assigned_to').eq('id', convId).maybeSingle()
    if (atual.data && !(atual.data as any).assigned_to) {
      const dono = await admin.from('profiles').select('id').eq('is_admin', true).order('created_at', { ascending: true }).limit(1).maybeSingle()
      if (dono.data?.id) upd.assigned_to = (dono.data as any).id
    }
    await admin.from('wa_conversations').update(upd).eq('id', convId)
  } catch (e) { console.error('[wa-reembolso] nao deu para passar a conversa') }
}
