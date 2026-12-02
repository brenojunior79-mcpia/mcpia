'use client'
// Pop-up "Acelere os seus resultados": aparece no primeiro acesso de cada dia para quem esta sem plano depois dos 7 dias.
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

function numeroDoDia(ms: number) {
  const d = new Date(ms)
  return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000)
}

const BENEFICIOS = [
  { icon: 'ti-sparkles', txt: 'Criativos prontos com a IA em minutos' },
  { icon: 'ti-book-2', txt: 'Seu e-book e site de vendas prontos em 1 minuto' },
  { icon: 'ti-brand-meta', txt: 'A IA analisa os seus anúncios' },
  { icon: 'ti-device-tv', txt: 'Aulas ao vivo e suporte para tirar dúvidas' },
]

export default function PopupPlano({ user, ativo, nome }: { user: any; ativo: boolean; nome: string }) {
  const [aberto, setAberto] = useState(false)
  const router = useRouter()
  const chave = 'mcpia_popup_plano_' + (user && user.id ? user.id : 'anon')

  useEffect(function() {
    if (!ativo) return
    try {
      const ultimo = Number(localStorage.getItem(chave) || 0)
      if (ultimo && numeroDoDia(Date.now()) === numeroDoDia(ultimo)) return
    } catch (e) { /* sem armazenamento: mostra mesmo assim */ }
    const t = setTimeout(function() {
      setAberto(true)
      try { localStorage.setItem(chave, String(Date.now())) } catch (e) { /* ignora */ }
    }, 1200)
    return function() { clearTimeout(t) }
  }, [ativo, chave])

  useEffect(function() {
    if (!aberto) return
    function tecla(e: KeyboardEvent) { if (e.key === 'Escape') setAberto(false) }
    window.addEventListener('keydown', tecla)
    return function() { window.removeEventListener('keydown', tecla) }
  }, [aberto])

  if (!aberto) return null
  return (
    <div onClick={function() { setAberto(false) }} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" onClick={function(e) { e.stopPropagation() }} style={{ position: 'relative', width: '100%', maxWidth: 420, background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,.35)' }}>
        <button onClick={function() { setAberto(false) }} aria-label="Fechar" style={{ position: 'absolute', top: 10, right: 10, width: 32, height: 32, borderRadius: '50%', border: 0, background: 'rgba(255,255,255,.2)', color: '#fff', cursor: 'pointer', fontSize: 16 }}><i className="ti ti-x" /></button>
        <div style={{ background: 'linear-gradient(135deg, #7c5cfc, #f97316)', color: '#fff', padding: '26px 22px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 40, lineHeight: 1 }}>🚀</div>
          <h2 style={{ fontFamily: 'Syne, sans-serif', fontSize: 23, fontWeight: 800, margin: '10px 0 6px' }}>{nome ? nome + ', acelere' : 'Acelere'} os seus resultados!</h2>
          <p style={{ margin: 0, fontSize: 14.5, opacity: 0.95, lineHeight: 1.45 }}>Com um plano você tem todas as ferramentas para vender mais rápido.</p>
        </div>
        <div style={{ padding: '18px 22px 22px' }}>
          {BENEFICIOS.map(function(b) {
            return (
              <div key={b.txt} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', fontSize: 14.5 }}>
                <span style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--surface2)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><i className={'ti ' + b.icon} /></span>
                {b.txt}
              </div>
            )
          })}
          <button onClick={function() { setAberto(false); router.push('/dashboard/planos') }} style={{ marginTop: 14, width: '100%', padding: '14px 16px', borderRadius: 12, border: 0, background: 'linear-gradient(135deg, #22c55e, #16a34a)', color: '#fff', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>Quero fazer meu plano</button>
          <button onClick={function() { setAberto(false) }} style={{ marginTop: 8, width: '100%', padding: 10, border: 0, background: 'none', color: 'var(--muted2)', fontSize: 13.5, cursor: 'pointer' }}>Agora não</button>
        </div>
      </div>
    </div>
  )
}
