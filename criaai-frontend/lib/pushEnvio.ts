import { randomUUID } from 'crypto'
import webpush from 'web-push'
import { VAPID_PUBLIC_KEY } from '@/lib/push-config'

// Envio de uma notificacao escrita pelo admin (Admin > Notificacoes). Usado na hora (/api/push/send) e pelas agendadas (lib/pushAgenda.ts).
export const PUBLICOS_PUSH = ['teste', 'todos', 'sem_plano', 'com_plano', 'pro_premium', 'sem_pro_premium']
export type AvisoPush = { title: string; body: string; url: string; audience: string }
export type EnvioPush = { erro?: string; status?: number; total: number; sent: number; failed: number; removed: number }

function hasPlan(status: any) {
  return status === 'active' || status === 'trialing'
}

// Plano Pro ou Premium ativo (o que libera o Gerenciando seus anuncios)
function isProPremium(prof: any) {
  if (!prof || !hasPlan(prof.subscription_status)) return false
  const pl: any = Array.isArray(prof.plans) ? prof.plans[0] : prof.plans
  const n = String((pl && pl.name) || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
  return n === 'pro' || n === 'premium'
}

// Confere o que o admin escreveu. Devolve o aviso pronto ou o texto do erro.
export function conferirAviso(b: any): { aviso: AvisoPush | null; erro: string } {
  const title = String((b && b.title) || '').trim()
  const body = String((b && b.body) || '').trim()
  // Somente links dentro da propria plataforma
  const url = String((b && b.url) || '').trim() || '/dashboard'
  const audience = String((b && b.audience) || 'teste')
  if (!title || title.length > 65) return { aviso: null, erro: 'O título precisa ter entre 1 e 65 letras.' }
  if (!body || body.length > 240) return { aviso: null, erro: 'A mensagem precisa ter entre 1 e 240 letras.' }
  if (PUBLICOS_PUSH.indexOf(audience) === -1) return { aviso: null, erro: 'Público inválido.' }
  if (url.charAt(0) !== '/' || url.charAt(1) === '/') return { aviso: null, erro: 'O link precisa começar com / (página da própria plataforma).' }
  return { aviso: { title, body, url, audience }, erro: '' }
}

// db: cliente do Supabase do admin logado ou o do servidor. adminId: quem mandou (o publico "teste" sao os aparelhos dele).
export async function enviarParaPublico(db: any, a: AvisoPush, adminId: string, id?: string): Promise<EnvioPush> {
  const nada = { total: 0, sent: 0, failed: 0, removed: 0 }
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!privateKey) return { ...nada, erro: 'A chave VAPID_PRIVATE_KEY ainda não foi colocada na Vercel.', status: 500 }
  webpush.setVapidDetails('https://mcpia.site', VAPID_PUBLIC_KEY, privateKey)

  // Busca todos os aparelhos cadastrados (em blocos de 1000)
  let subs: any[] = []
  let from = 0
  while (true) {
    const page = await db
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, user_id, profiles(subscription_status, plans(name))')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + 999)
    if (page.error) return { ...nada, erro: 'Erro ao carregar os aparelhos: ' + page.error.message, status: 500 }
    const rows = page.data || []
    subs = subs.concat(rows)
    if (rows.length < 1000) break
    from += 1000
  }

  const targets = subs.filter(function(s: any) {
    const prof: any = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles
    const status = prof?.subscription_status
    if (a.audience === 'teste') return s.user_id === adminId
    if (a.audience === 'sem_plano') return !hasPlan(status)
    if (a.audience === 'com_plano') return hasPlan(status)
    if (a.audience === 'pro_premium') return isProPremium(prof)
    if (a.audience === 'sem_pro_premium') return !isProPremium(prof)
    return a.audience === 'todos'
  })
  if (targets.length === 0) {
    return {
      ...nada, status: 400,
      erro: a.audience === 'teste'
        ? 'O seu aparelho ainda não está cadastrado. Abra a plataforma no seu celular ou computador e toque em "Ativar notificações".'
        : 'Nenhum aparelho cadastrado para esse público.',
    }
  }

  const broadcastId = id || randomUUID()
  // Envios de teste nao entram no relatorio
  const base = { title: a.title, body: a.body, url: a.url }
  const payload = JSON.stringify(a.audience === 'teste' ? base : { ...base, tipo: 'broadcast', ref: broadcastId })
  let sent = 0
  let failed = 0
  const deadIds: string[] = []

  const CHUNK = 25
  for (let i = 0; i < targets.length; i += CHUNK) {
    const chunk = targets.slice(i, i + CHUNK)
    const results = await Promise.allSettled(chunk.map(function(s: any) {
      return webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 60 * 60 * 24, timeout: 10000 }
      )
    }))
    results.forEach(function(r, idx) {
      if (r.status === 'fulfilled') {
        sent++
      } else {
        failed++
        const code = (r.reason as any)?.statusCode
        // 404/410 = o aparelho nao existe mais (app desinstalado ou permissao removida)
        if (code === 404 || code === 410) deadIds.push(chunk[idx].id)
      }
    })
  }

  if (deadIds.length > 0) {
    await db.from('push_subscriptions').delete().in('id', deadIds)
  }

  await db.from('push_broadcasts').insert({
    id: broadcastId, title: a.title, body: a.body, url: a.url, audience: a.audience, sent_by: adminId,
    total: targets.length, sent_count: sent, failed_count: failed,
  })
  return { total: targets.length, sent, failed, removed: deadIds.length }
}
