'use client'
import { useEffect, useState } from 'react'

type Dia = { nome: string; on: boolean; start: string; end: string }

// Horario padrao enquanto carrega (o real vem do painel de Atendimento)
const PADRAO: Dia[] = [
  { nome: 'Segunda', on: true, start: '09:00', end: '18:00' }, { nome: 'Terça', on: true, start: '09:00', end: '18:00' },
  { nome: 'Quarta', on: true, start: '09:00', end: '18:00' }, { nome: 'Quinta', on: true, start: '09:00', end: '18:00' },
  { nome: 'Sexta', on: true, start: '09:00', end: '18:00' }, { nome: 'Sábado', on: true, start: '09:00', end: '13:00' },
  { nome: 'Domingo', on: false, start: '09:00', end: '13:00' },
]

function hora(hm: string): string {
  const p = String(hm || '').split(':')
  return String(Number(p[0] || 0)) + 'h' + (p[1] && p[1] !== '00' ? p[1] : '')
}

export default function SuportePage() {
  const WHATSAPP = '553791348869'
  const [dias, setDias] = useState<Dia[]>(PADRAO)
  const [aberto, setAberto] = useState<boolean | null>(null)
  const [hojeIdx, setHojeIdx] = useState(-1)

  useEffect(function() {
    // Dia da semana de hoje no horario de Brasilia (segunda = 0)
    try {
      const wd = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' }).format(new Date()).slice(0, 3).toLowerCase()
      setHojeIdx(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(wd))
    } catch (e) {}
    function carregar() {
      fetch('/api/suporte/horario', { cache: 'no-store' }).then(function(r) { return r.ok ? r.json() : null }).then(function(j) {
        if (!j) return
        if (Array.isArray(j.dias) && j.dias.length === 7) setDias(j.dias)
        setAberto(!!j.aberto)
      }).catch(function() {})
    }
    carregar()
    const t = setInterval(carregar, 5 * 60 * 1000)
    return function() { clearInterval(t) }
  }, [])

  const cor = aberto ? '#16a34a' : '#b45309'

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '28px 16px', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 500, margin: '0 auto', width: '100%' }}>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div style={{ width: 48, height: 48, background: 'linear-gradient(135deg, #16a34a, #4ade80)', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <i className="ti ti-brand-whatsapp" style={{ fontSize: 26, color: '#fff' }} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 800, margin: 0 }}>Suporte</h1>
            <div style={{ fontSize: 13, color: 'var(--muted2)', marginTop: 2 }}>Atendimento da nossa equipe pelo WhatsApp</div>
          </div>
        </div>

        {aberto !== null && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: aberto ? 'rgba(22,163,74,0.08)' : 'rgba(180,83,9,0.08)', border: '1px solid ' + (aberto ? 'rgba(22,163,74,0.25)' : 'rgba(180,83,9,0.25)'), borderRadius: 14, padding: '14px 16px', marginBottom: 16 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: cor, flexShrink: 0 }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: cor }}>
              {aberto ? 'Equipe online agora' : 'Fora do horário de atendimento'}
              <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--muted2)', marginTop: 2 }}>
                {aberto ? 'Pode chamar que a gente responde.' : 'Pode deixar sua mensagem: respondemos assim que a equipe voltar.'}
              </div>
            </div>
          </div>
        )}

        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '18px 18px 8px', marginBottom: 18, boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15, marginBottom: 10, color: 'var(--text)' }}>
            <i className="ti ti-clock" style={{ fontSize: 18, color: 'var(--accent)' }} /> Horário de atendimento
          </div>
          {dias.map(function(d, i) {
            const hoje = i === hojeIdx
            return (
              <div key={d.nome} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderTop: i === 0 ? 'none' : '1px solid var(--border)', fontSize: 14, fontWeight: hoje ? 800 : 500, color: d.on ? 'var(--text)' : 'var(--muted2)' }}>
                <span>{d.nome}{hoje ? ' · hoje' : ''}</span>
                <span>{d.on ? hora(d.start) + ' às ' + hora(d.end) : 'Sem atendimento'}</span>
              </div>
            )
          })}
          <div style={{ fontSize: 11.5, color: 'var(--muted2)', padding: '8px 0 10px' }}>Horário de Brasília.</div>
        </div>

        <a
          href={'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('Olá, preciso de suporte na Plataforma do Cristão Próspero')}
          target="_blank"
          rel="noreferrer"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, background: '#16a34a', color: '#fff', fontWeight: 700, fontSize: 16, padding: '16px 24px', borderRadius: 14, textDecoration: 'none', boxShadow: '0 8px 20px rgba(22,163,74,0.35)', width: '100%', boxSizing: 'border-box' }}
        >
          <i className="ti ti-brand-whatsapp" style={{ fontSize: 24 }} />
          Chamar o suporte agora
        </a>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginTop: 18, fontSize: 13, color: 'var(--muted2)', lineHeight: 1.5 }}>
          <i className="ti ti-message" style={{ fontSize: 18, color: 'var(--accent)', flexShrink: 0, marginTop: 1 }} />
          <span>Dúvida rápida sobre a plataforma? Toque no ícone roxo <strong>Suporte online</strong>, no cantinho da tela, e fale com o Júnior a qualquer hora.</span>
        </div>
      </div>
    </div>
  )
}
