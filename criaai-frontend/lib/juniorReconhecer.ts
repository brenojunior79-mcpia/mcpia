// Reconhece quem JA E ALUNA mas escreve de um numero que o sistema nao conhece (caso Mari Orleide, 21/12/2026: aluna antiga, numero novo,
// foi tratada como quem nunca comprou e, quando mandou o comprovante, recebeu as mensagens de reembolso).
// Vale quando: (1) ha compra com este telefone nos relatorios antigos; (2) ela escreveu um e-mail que tem conta ou compra;
// (3) ela mandou o comprovante de um pagamento concluido (o sistema le a imagem e deixa um aviso na conversa para o Breno conferir).
import { lerComprovante } from '@/lib/juniorPix'

export const AVISO_COMPROVANTE = '🧾 Comprovante de pagamento recebido'
export type Reconhecida = { aluna: boolean; como: '' | 'telefone' | 'email' | 'comprovante' | 'comprovante-antes'; email?: string; temConta?: boolean; valor?: number }

const NAO: Reconhecida = { aluna: false, como: '' }
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
// Mentoria (R$ 97 a R$ 297) e Estrutura Express (R$ 247 a R$ 397). Pix de plano mensal (menos de R$ 90) tem caminho proprio: lib/juniorPix.ts
const VALOR_MIN = 90, VALOR_MAX = 2000

function emailsDela(linhas: any[]): string[] {
  const out: string[] = []
  const ins = (linhas || []).filter(function(m: any) { return m.direction === 'in' }).slice(-40).reverse()
  for (const m of ins) for (const e of String(m.body || '').match(EMAIL_RE) || []) { const x = e.toLowerCase(); if (out.indexOf(x) < 0) out.push(x) }
  return out.slice(0, 3)
}

export function reais(v: number): string { return 'R$ ' + v.toFixed(2).replace('.', ',') }

export async function reconhecerAluna(admin: any, p: { convId: string; waId: string; linhas: any[]; partes: any[] }): Promise<Reconhecida> {
  try {
    if ((p.linhas || []).some(function(m: any) { return m.type === 'system' && String(m.body || '').startsWith(AVISO_COMPROVANTE) })) return { aluna: true, como: 'comprovante-antes' }
    const cauda = String(p.waId || '').replace(/\D/g, '').slice(-8)
    if (cauda.length === 8) {
      const r = await admin.from('compras_externas').select('produtos').like('tel', '%' + cauda).eq('reembolsada', false).limit(5)
      if ((r.data || []).some(function(x: any) { return /[me]/.test(String(x.produtos || '')) })) return { aluna: true, como: 'telefone' }
    }
    for (const e of emailsDela(p.linhas)) {
      const c = await admin.from('profiles').select('id').ilike('email', e.replace(/[%_\\]/g, '\\$&')).limit(1)
      if (c.data && c.data.length) return { aluna: true, como: 'email', email: e, temConta: true }
      const h = await admin.from('hubla_compras').select('cat').eq('email', e).eq('reembolsado', false).limit(5)
      const x = await admin.from('compras_externas').select('produtos').eq('email', e).eq('reembolsada', false).limit(5)
      if ((h.data || []).some(function(l: any) { return /[me]/.test(String(l.cat || '')) }) || (x.data || []).some(function(l: any) { return /[me]/.test(String(l.produtos || '')) })) return { aluna: true, como: 'email', email: e, temConta: false }
    }
    if ((p.partes || []).length) {
      const l = await lerComprovante(p.partes.slice(-1))
      if (l && l.eh_comprovante && l.concluido && !l.suspeita_edicao && l.valor !== null && l.valor >= VALOR_MIN && l.valor <= VALOR_MAX) {
        await admin.from('wa_messages').insert({ conversation_id: p.convId, direction: 'out', type: 'system', status: 'sent', sent_by: null, created_at: new Date().toISOString(),
          body: AVISO_COMPROVANTE + ': ' + reais(l.valor) + (l.destinatario_nome ? ' para ' + l.destinatario_nome.slice(0, 60) : '') + '. A compra não apareceu no sistema com este número: confira se o pagamento caiu.' })
        return { aluna: true, como: 'comprovante', valor: l.valor }
      }
    }
  } catch (e) { console.error('[junior-reconhecer]', e instanceof Error ? e.message : 'erro') }
  return NAO
}

// O que o Junior precisa saber sobre a pessoa reconhecida
export function linhaReconhecida(r: Reconhecida): string {
  if (!r.aluna) return ''
  const base = '# ESTA PESSOA JA E ALUNA (o sistema conferiu; ela escreve de um numero que nao esta no cadastro)\nNAO venda a mentoria para ela, nao fale preco e nao mande link de pagamento.'
  if (r.como === 'email' && r.temConta) return base + ' O e-mail ' + r.email + ' JA TEM CONTA na plataforma: para entrar, ela abre https://www.mcpia.site/login e toca em "Entrar" com esse e-mail (nao precisa criar conta nem liberar cadastro). Nao peca o e-mail de novo.'
  if (r.como === 'email') return base + ' O e-mail ' + r.email + ' e o da compra, mas ainda NAO tem conta: ela toca em "Criar conta" em https://www.mcpia.site/login com esse e-mail. Nao peca o e-mail de novo.'
  if (r.como === 'comprovante-antes') return base + ' Ela ja mandou o comprovante do pagamento nesta conversa. Se ela ainda nao entrou na plataforma e ainda nao escreveu o e-mail da compra, peca o e-mail; quando ela escrever, use a regra LIBERAR CADASTRO.'
  return base
}
