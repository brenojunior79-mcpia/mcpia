'use client'
// Os 3 cards de link: Grupo de avisos, Grupo de depoimentos e Suporte (ficam no Comece aqui, embaixo da aula).

const LINKS = [
  { href: 'https://chat.whatsapp.com/EQOJkJWilLjES81OIl6UWg', icon: 'ti-bell-ringing', label: 'Grupo de avisos', sub: 'Entre no grupo do WhatsApp', color: '#16a34a' },
  { href: 'https://chat.whatsapp.com/FMK11OpmjIPIO24ByPNME6', icon: 'ti-messages', label: 'Grupo de depoimentos', sub: 'Veja os resultados dos alunos', color: '#0ea5e9' },
  { href: 'https://wa.me/553791348869', icon: 'ti-brand-whatsapp', label: 'Suporte', sub: 'Fale com a gente no WhatsApp', color: '#7c5cfc' },
]

export default function GruposESuporte() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
      <style>{`.gs-link { transition: transform 0.2s, box-shadow 0.2s; } .gs-link:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(0,0,0,0.18); }`}</style>
      {LINKS.map(function(item) {
        return (
          <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className="gs-link" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', borderRadius: 16, background: 'var(--surface)', border: '1px solid ' + item.color + '55' }}>
            <div style={{ width: 46, height: 46, borderRadius: 14, background: item.color + '1f', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className={'ti ' + item.icon} style={{ fontSize: 24, color: item.color }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>{item.label}</div>
              <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 2 }}>{item.sub}</div>
            </div>
            <i className="ti ti-external-link" style={{ marginLeft: 'auto', fontSize: 16, color: item.color, flexShrink: 0 }} />
          </a>
        )
      })}
    </div>
  )
}
