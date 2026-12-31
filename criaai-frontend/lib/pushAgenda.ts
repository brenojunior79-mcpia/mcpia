import { enviarParaPublico } from '@/lib/pushEnvio'
import { avisarAdminUmaVez } from '@/lib/pushAdmin'

// Notificacoes agendadas (pedido do Breno, 31/12/2026). Ficam em push_agendados; o relogio do banco (pg_cron "push-agendados") chama
// /api/push/agendar/run a cada minuto quando tem alguma na hora. Cada uma sai uma vez so: na duvida, nao manda de novo.
export const ATRASO_MAX_MIN = 60 // passou mais de 1 hora do horario (ex.: site fora do ar): nao manda atrasada
const TRAVOU_MIN = 10            // comecou a enviar e nao terminou

// "2027-01-05" + "19:00" no horario de Brasilia (o Brasil nao tem horario de verao)
export function horaDeBrasilia(data: string, hora: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return null
  const d = new Date(data + 'T' + hora + ':00-03:00')
  if (isNaN(d.getTime())) return null
  // 31/02 viraria marco: confere se o dia existe mesmo
  return new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10) === data ? d : null
}

async function falhou(db: any, id: string, titulo: string, erro: string) {
  await db.from('push_agendados').update({ status: 'falhou', erro: erro.slice(0, 300), terminado_em: new Date().toISOString() }).eq('id', id)
  await avisarAdminUmaVez(db, 'push-agendada:' + id, { title: '⚠️ Notificação agendada não saiu', body: '"' + titulo + '": ' + erro, url: '/dashboard/admin/notificacoes' })
}

export async function processarAgendados(db: any): Promise<{ enviadas: number; falhas: number }> {
  const comecou = Date.now()
  let enviadas = 0, falhas = 0

  const presas = await db.from('push_agendados').select('id, title').eq('status', 'enviando').lt('iniciado_em', new Date(comecou - TRAVOU_MIN * 60000).toISOString())
  for (const p of (presas.data || []) as any[]) {
    falhas++
    await falhou(db, p.id, p.title, 'O envio parou no meio. Uma parte dos alunos pode ter recebido.')
  }

  const r = await db.from('push_agendados').select('*').eq('status', 'agendado').lte('enviar_em', new Date(comecou).toISOString()).order('enviar_em', { ascending: true }).limit(5)
  if (r.error) { console.error('[push-agenda] leitura:', r.error.message); return { enviadas, falhas } }
  for (const a of (r.data || []) as any[]) {
    if (Date.now() - comecou > 180000) break // o resto sai no proximo minuto
    // Reserva: se foi cancelada ou outra chamada ja pegou, nao envia
    const pega = await db.from('push_agendados').update({ status: 'enviando', iniciado_em: new Date().toISOString() }).eq('id', a.id).eq('status', 'agendado').select('id')
    if (pega.error || !pega.data || pega.data.length === 0) continue
    if (Date.now() - new Date(a.enviar_em).getTime() > ATRASO_MAX_MIN * 60000) {
      falhas++
      await falhou(db, a.id, a.title, 'Passou mais de 1 hora do horário marcado, então ela não foi enviada.')
      continue
    }
    try {
      const e = await enviarParaPublico(db, { title: a.title, body: a.body, url: a.url, audience: a.audience }, a.criado_por, a.id)
      if (e.erro) { falhas++; await falhou(db, a.id, a.title, e.erro); continue }
      enviadas++
      await db.from('push_agendados').update({ status: 'enviado', terminado_em: new Date().toISOString() }).eq('id', a.id)
    } catch (e) {
      falhas++
      console.error('[push-agenda] envio:', e instanceof Error ? e.message : 'desconhecido')
      await falhou(db, a.id, a.title, 'Deu erro no meio do envio. Uma parte dos alunos pode ter recebido.')
    }
  }
  return { enviadas, falhas }
}
