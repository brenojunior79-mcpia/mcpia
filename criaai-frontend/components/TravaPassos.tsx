'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'

// Trava do menu "Vendendo no Automatico": so abre depois que o aluno conclui o Passo 1 e o Passo 2.
// O estado vem de /api/jornada/passos (lib/jornadaPassos.ts). Equipe e quem ja usa o menu nao sao travados.
type Estado = { passo1: boolean; passo2: boolean; liberado: boolean }
export const CHAVE_PASSOS = 'jornada_passos_v1'

export function guardarEstadoPassos(e: Estado) {
  try { sessionStorage.setItem(CHAVE_PASSOS, JSON.stringify(e)); window.dispatchEvent(new Event('jornada-passos')) } catch (err) { /* sem storage */ }
}

export default function TravaPassos({ children }: { children: React.ReactNode }) {
  const [est, setEst] = useState<Estado | null>(null)
  const [salvando, setSalvando] = useState(0)
  const [erro, setErro] = useState('')

  useEffect(function() {
    let vivo = true
    fetch('/api/jornada/passos', { cache: 'no-store' }).then(function(r) { return r.ok ? r.json() : null }).then(function(j) {
      if (!vivo) return
      if (j && typeof j.liberado === 'boolean') { setEst(j); guardarEstadoPassos(j) }
      else setEst({ passo1: true, passo2: true, liberado: true }) // se der erro, nao trava o aluno
    }).catch(function() { if (vivo) setEst({ passo1: true, passo2: true, liberado: true }) })
    return function() { vivo = false }
  }, [])

  async function confirmar(passo: 1 | 2) {
    if (!window.confirm('Confirma que você já concluiu o Passo ' + passo + '?')) return
    setSalvando(passo); setErro('')
    try {
      const r = await fetch('/api/jornada/passos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passo }) })
      const j = await r.json().catch(function() { return null })
      if (r.ok && j) { setEst(j); guardarEstadoPassos(j) } else setErro('Não foi possível salvar. Tente de novo.')
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
    setSalvando(0)
  }

  if (est === null) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted2)' }}>Carregando…</div>
  if (est.liberado) return <>{children}</>

  const feitos = (est.passo1 ? 1 : 0) + (est.passo2 ? 1 : 0)
  const proximo: 1 | 2 = est.passo1 ? 2 : 1
  const passos = [
    { n: 1 as const, titulo: 'Passo 1 · Plataformas e produtos', desc: 'Cadastro nas plataformas e produto escolhido.', ok: est.passo1, href: '/dashboard/plataformas' },
    { n: 2 as const, titulo: 'Passo 2 · Crie seus criativos', desc: 'Tenha seus criativos prontos (assista às aulas e crie os seus).', ok: est.passo2, href: '/dashboard/criativos-manuais' },
  ]
  return (
    <div style={{ padding: '24px 16px', boxSizing: 'border-box', width: '100%' }}>
      <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 24, fontWeight: 800, margin: '0 auto 16px', maxWidth: 640 }}>🚀 Vendendo no Automático</h1>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, padding: '26px 20px', boxShadow: 'var(--shadow-sm)', textAlign: 'center', maxWidth: 640, margin: '0 auto', boxSizing: 'border-box' }}>
        <div style={{ fontSize: 44, marginBottom: 8 }}>🔒</div>
        <h2 style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.25, margin: '0 0 10px', color: 'var(--text)' }}>Conclua o Passo 1 e o Passo 2 para liberar o aplicativo de vendas</h2>
        <p style={{ fontSize: 14.5, color: 'var(--muted2)', lineHeight: 1.55, margin: '0 0 20px' }}>Para começar a vender no automático, você precisa ter feito os dois primeiros passos. Assim o aplicativo já nasce funcionando para você.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left' }}>
          {passos.map(function(p) {
            return (
              <div key={p.n} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', border: '1px solid ' + (p.ok ? 'rgba(22,163,74,0.35)' : 'var(--border)'), background: p.ok ? 'rgba(22,163,74,0.08)' : 'var(--surface2)', borderRadius: 14, padding: '13px 14px' }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: p.ok ? '#16a34a' : 'rgba(91,78,248,0.14)', color: p.ok ? '#fff' : '#5b4ef8', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{p.ok ? '✓' : p.n}</div>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--text)' }}>{p.titulo}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 2 }}>{p.desc}</div>
                </div>
                <span style={{ fontSize: 11.5, fontWeight: 800, padding: '5px 10px', borderRadius: 999, background: p.ok ? 'rgba(22,163,74,0.15)' : 'rgba(245,158,11,0.18)', color: p.ok ? '#15803d' : '#b45309', whiteSpace: 'nowrap' }}>{p.ok ? 'Concluído' : 'Falta fazer'}</span>
              </div>
            )
          })}
        </div>
        <div style={{ height: 8, background: 'var(--surface2)', borderRadius: 99, margin: '18px 0 6px', overflow: 'hidden' }}><div style={{ width: (feitos * 50) + '%', height: '100%', background: 'linear-gradient(90deg,#5b4ef8,#8b7dff)', borderRadius: 99 }} /></div>
        <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginBottom: 16, fontWeight: 600 }}>{feitos} de 2 passos concluídos</div>
        <Link href={passos[proximo - 1].href} style={{ display: 'block', background: '#5b4ef8', color: '#fff', fontWeight: 800, padding: 14, borderRadius: 13, fontSize: 15, textDecoration: 'none', boxShadow: '0 8px 20px rgba(91,78,248,0.35)' }}>Ir para o Passo {proximo} →</Link>
        <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--muted2)' }}>
          Já fez o Passo {proximo}?{' '}
          <button type="button" disabled={salvando > 0} onClick={function() { confirmar(proximo) }} style={{ cursor: 'pointer', border: 0, background: 'transparent', color: '#5b4ef8', fontWeight: 700, textDecoration: 'underline', fontSize: 12.5, padding: 0 }}>{salvando ? 'Salvando…' : 'Confirmar que concluí'}</button>
        </div>
        {erro && <div style={{ marginTop: 8, fontSize: 12.5, color: '#b91c1c', fontWeight: 700 }}>{erro}</div>}
      </div>
    </div>
  )
}
