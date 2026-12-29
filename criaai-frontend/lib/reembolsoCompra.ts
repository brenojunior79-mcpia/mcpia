// Reembolso tira SO a compra devolvida (caso Maria Vasconcelos, 29/12/2026).
// Antes, qualquer reembolso fechava a conta inteira, mesmo com a Mentoria ou a Estrutura Express ainda pagas,
// e a compra devolvida quase nunca era marcada (Mentoria nunca; Black com o Grupo VIP junto tambem nao).
// Agora: 1) marca exatamente a compra devolvida; 2) procura o que a pessoa ainda tem pago; 3) so fecha a conta se nao sobrou nada.

const NOME: Record<string, string> = { m: 'Mentoria', e: 'Estrutura Express' }

function limpo(s: any): string { return String(s || '').toLowerCase().trim() }
function final8(t: any): string { const d = String(t || '').replace(/\D/g, ''); return d.length >= 8 ? d.slice(-8) : '' }
function dia(d: any): string {
  const t = d ? new Date(d) : null
  return t && !isNaN(t.getTime()) ? t.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''
}
function conferir(r: any): any[] {
  if (r?.error) throw new Error(r.error.message || 'erro ao ler as compras')
  return r?.data || []
}

// m = Mentoria, e = Estrutura Express, v = Grupo VIP. Black 2026 = Mentoria + Estrutura Express. Outros produtos: lista vazia.
export function categoriasDosProdutos(nomes: string[]): string[] {
  const cats: string[] = []
  const por = function(c: string) { if (cats.indexOf(c) < 0) cats.push(c) }
  for (const nome of nomes) {
    const n = limpo(nome)
    if (n.indexOf('black 2026') >= 0) { por('m'); por('e') }
    else if (n.indexOf('vip') >= 0) por('v')
    else if (n.indexOf('mentoria') === 0) por('m')
    else if (n.indexOf('express') >= 0) por('e')
  }
  return cats
}

export type AvisoReembolso = { faturaId?: string | null; assinaturas?: (string | null | undefined)[]; email?: string | null; wa?: string | null; nomes: string[] }

// Le o aviso da Hubla. Uma fatura pode ter mais de um produto (ex.: Black + Grupo VIP) e mais de uma assinatura.
export function lerReembolso(payload: any): AvisoReembolso {
  const ev = payload?.event || {}
  const inv = ev.invoice || {}
  const prods: any[] = Array.isArray(ev.products) && ev.products.length ? ev.products : (ev.product ? [ev.product] : [])
  const subs: any[] = Array.isArray(ev.subscriptions) ? ev.subscriptions : []
  return {
    faturaId: inv.id ? String(inv.id) : null,
    assinaturas: [inv.subscriptionId].concat(subs.map(function(s) { return s?.id })).filter(Boolean).map(String),
    nomes: prods.map(function(p) { return String(p?.name || '').trim() }).filter(Boolean),
  }
}

// Marca so a compra devolvida: pela fatura e pela assinatura dela, nunca "tudo o que a pessoa tem daquele produto".
// Compra antiga (veio de relatorio, sem fatura guardada): marca a mais recente daquele produto pelo telefone, ou pelo e-mail na lista de compras externas.
export async function marcarCompraDevolvida(db: any, a: AvisoReembolso): Promise<void> {
  const chaves: string[] = []
  const por = function(base: string) { chaves.push(base, base + ':express', base + ':vip') }
  if (a.faturaId) por('inv:' + a.faturaId)
  for (const s of a.assinaturas || []) if (s) por('ev:' + s)
  const marcadas = chaves.length ? conferir(await db.from('hubla_compras').update({ reembolsado: true }).in('chave', chaves).select('cat')) : []
  if (marcadas.length) return
  const faltam = categoriasDosProdutos(a.nomes).filter(function(c) { return c !== 'v' })

  const tel = final8(a.wa)
  const email = limpo(a.email)
  for (const cat of faltam) {
    if (tel) {
      const antigas = conferir(await db.from('hubla_compras').select('id').eq('cat', cat).eq('reembolsado', false).is('email', null).like('wa', '%' + tel).order('paid_at', { ascending: false }).limit(1))
      if (antigas.length) { conferir(await db.from('hubla_compras').update({ reembolsado: true }).eq('id', antigas[0].id).select('id')); continue }
    }
    if (email) await tirarCompraExterna(db, email, cat)
  }
}

// compras_externas guarda uma linha por e-mail com as letras dos produtos ("em" = Estrutura e Mentoria). Tira so a letra devolvida.
export async function tirarCompraExterna(db: any, email: string, letra: string): Promise<void> {
  const linha = conferir(await db.from('compras_externas').select('produtos').eq('email', limpo(email)).eq('reembolsada', false).limit(1))[0]
  const produtos = String(linha?.produtos || '')
  if (produtos.indexOf(letra) < 0) return
  const resto = produtos.split(letra).join('')
  conferir(await db.from('compras_externas').update(resto ? { produtos: resto } : { reembolsada: true }).eq('email', limpo(email)).select('email'))
}

// O que a pessoa ainda tem pago (Mentoria ou Estrutura Express), em qualquer e-mail ligado a conta.
// O telefone so vale para compra sem e-mail (mesma regra do acesso a Estrutura Express).
export async function comprasQueSobraram(db: any, p: { emails: (string | null | undefined)[]; whatsapp?: string | null }): Promise<{ sobrou: string[]; mentoriaDevolvida: boolean }> {
  const emails = Array.from(new Set(p.emails.map(limpo).filter(Boolean)))
  if (emails.length) {
    const outros = conferir(await db.from('emails_alternativos').select('email_compra').in('email_conta', emails))
    for (const o of outros) if (o.email_compra && emails.indexOf(limpo(o.email_compra)) < 0) emails.push(limpo(o.email_compra))
  }
  const cols = 'cat, paid_at, reembolsado'
  const linhas: any[] = []
  if (emails.length) linhas.push(...conferir(await db.from('hubla_compras').select(cols).in('cat', ['m', 'e']).in('email', emails)))
  const tel = final8(p.whatsapp)
  if (tel) linhas.push(...conferir(await db.from('hubla_compras').select(cols).in('cat', ['m', 'e']).is('email', null).like('wa', '%' + tel)))

  const sobrou: string[] = []
  const por = function(t: string) { if (sobrou.indexOf(t) < 0) sobrou.push(t) }
  for (const l of linhas) if (l.reembolsado !== true) por(NOME[l.cat] + (dia(l.paid_at) ? ' de ' + dia(l.paid_at) : ''))
  if (emails.length) {
    for (const x of conferir(await db.from('compras_externas').select('produtos').in('email', emails).eq('reembolsada', false))) {
      for (const c of ['m', 'e']) if (String(x.produtos || '').indexOf(c) >= 0) por(NOME[c] + ' (relatório de vendas)')
    }
    if (conferir(await db.from('estrutura_liberados').select('email').in('email', emails)).length) por('Estrutura Express liberada à mão')
  }
  return { sobrou, mentoriaDevolvida: linhas.some(function(l) { return l.cat === 'm' && l.reembolsado === true }) }
}

export type ContaReembolso = { is_admin?: boolean | null; subscription_status?: string | null; hubla_subscription_id?: string | null; payment_provider?: string | null }
export type Decisao = { acao: 'nada' | 'tira_plano' | 'fecha'; nota: string }

// nada = a conta fica como esta; tira_plano = so o plano mensal sai; fecha = a conta inteira e encerrada.
export function decidirReembolso(d: { conta: ContaReembolso; nomes: string[]; ehPlano: boolean; assinaturas: (string | null | undefined)[]; sobrou: string[]; mentoriaDevolvida: boolean }): Decisao {
  const c = d.conta
  if (c.is_admin) return { acao: 'nada', nota: 'conta admin' }
  const oQue = d.nomes.join(' + ') || 'compra'
  const temPlano = ['active', 'trialing', 'past_due'].indexOf(String(c.subscription_status || '')) >= 0
  const ainda = d.sobrou.length ? 'ainda tem ' + d.sobrou.slice(0, 3).join(', ') : ''

  if (d.ehPlano) {
    if (temPlano) {
      // Ja assinou de novo (outra assinatura) ou o plano de hoje e pago por outro lugar (Pix, Cakto...): o reembolso antigo nao tira o plano atual
      const sub = c.hubla_subscription_id
      if (sub && d.assinaturas.length && d.assinaturas.indexOf(sub) < 0) return { acao: 'nada', nota: 'reembolso de uma assinatura antiga; o plano atual foi mantido' }
      if (!sub && ['pix_manual', 'mercadopago', 'cakto'].indexOf(String(c.payment_provider || '')) >= 0) return { acao: 'nada', nota: 'reembolso de um plano da Hubla; o plano atual é pago por outro lugar e foi mantido' }
    }
    return ainda ? { acao: 'tira_plano', nota: 'reembolso do plano; conta mantida: ' + ainda } : { acao: 'fecha', nota: 'reembolso' }
  }

  const cats = categoriasDosProdutos(d.nomes)
  if (d.nomes.length && cats.indexOf('m') < 0 && cats.indexOf('e') < 0) return { acao: 'nada', nota: 'reembolso de ' + oQue + ': não muda o acesso' }
  if (temPlano) return { acao: 'nada', nota: 'reembolso de ' + oQue + ': o plano mensal pago foi mantido' }
  if (ainda) return { acao: 'nada', nota: 'reembolso de ' + oQue + '; conta mantida: ' + ainda }
  // So a Estrutura Express voltou e a Mentoria nao consta como devolvida (pode ter sido comprada com outro e-mail): sai so o menu da Estrutura
  if (cats.length && cats.indexOf('m') < 0 && !d.mentoriaDevolvida) return { acao: 'nada', nota: 'reembolso da Estrutura Express: acesso ao menu removido, conta mantida' }
  return { acao: 'fecha', nota: 'reembolso' }
}
