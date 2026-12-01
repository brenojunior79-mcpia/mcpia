'use client'
import { createClient } from '@/lib/supabase-browser'

const LINKS: Record<string, string> = {
  Starter: 'https://pay.hub.la/0AueQQcwJxUeV9BE1ax7',
  Pro: 'https://pay.hub.la/16HkQulcBTksGN8AEnow',
  Premium: 'https://pay.hub.la/TwrkZegsChmWcaJ9LO4z',
}

// Tela unica para quem teve o pagamento reembolsado/cancelado: nenhum menu fica disponivel.
// Ordem do Breno: em vez de "falar com o suporte", o botao leva direto ao pagamento do plano que a pessoa tinha.
export default function RefundBlocked({ name, planName }: { name: string; planName?: string }) {
  const link = LINKS[String(planName || '')] || ''
  async function logout() {
    try { await createClient().auth.signOut() } catch (e) {}
    window.location.href = '/login'
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 440, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 24, padding: '36px 28px', textAlign: 'center', boxShadow: '0 24px 64px rgba(0,0,0,0.12)' }}>
        <div style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: 26, marginBottom: 22 }}>
          MCP<span style={{ color: 'var(--accent2)' }}>.IA</span>
        </div>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(239,68,68,0.12)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, margin: '0 auto 16px' }}>
          <i className="ti ti-lock" />
        </div>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 21, fontWeight: 800, margin: '0 0 10px', color: 'var(--text)' }}>
          {name ? name + ', seu acesso foi encerrado' : 'Seu acesso foi encerrado'}
        </h1>
        <p style={{ fontSize: 14, color: 'var(--muted2)', lineHeight: 1.7, margin: '0 0 22px' }}>
          O pagamento do seu plano{planName ? ' ' + planName : ''} foi cancelado, por isso o acesso foi encerrado.
          Para voltar a usar a plataforma, é só regularizar o pagamento.
        </p>
        {link ? (
          <a href={link} style={{ display: 'block', padding: '14px 16px', borderRadius: 12, background: 'linear-gradient(135deg, #22c55e, #16a34a)', color: '#fff', fontWeight: 800, fontSize: 15, textDecoration: 'none', marginBottom: 12 }}>
            Regularizar pagamento
          </a>
        ) : (
          Object.keys(LINKS).map(function(n) {
            return <a key={n} href={LINKS[n]} style={{ display: 'block', padding: '13px 16px', borderRadius: 12, background: 'linear-gradient(135deg, #22c55e, #16a34a)', color: '#fff', fontWeight: 800, fontSize: 15, textDecoration: 'none', marginBottom: 10 }}>Regularizar pagamento · plano {n}</a>
          })
        )}
        <button onClick={logout} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted2)', fontSize: 13 }}>
          Sair da conta
        </button>
      </div>
    </div>
  )
}
