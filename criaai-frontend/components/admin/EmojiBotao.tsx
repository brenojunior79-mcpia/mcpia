'use client'
// Botao de emoji para os campos de notificacao: abre uma grade e coloca o emoji escolhido no texto.
import { useState } from 'react'

const EMOJIS = ['🙏', '🎉', '🔥', '🚀', '💰', '💸', '✅', '⭐', '🏆', '📲', '👉', '👀', '⏰', '❤️', '😊', '😍', '🤩', '👏', '💪', '🙌', '🎁', '📢', '⚡', '💡', '📚', '🎬', '🛒', '📈', '✨', '🙂', '😉', '🥳', '⚠️', '❗', '🕊️', '✝️']

export default function EmojiBotao({ onEscolher }: { onEscolher: (e: string) => void }) {
  const [aberto, setAberto] = useState(false)
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" aria-label="Colocar emoji" title="Colocar emoji" onClick={function() { setAberto(!aberto) }}
        style={{ border: '1px solid var(--border2)', background: 'var(--surface2)', borderRadius: 8, padding: '3px 8px', fontSize: 16, cursor: 'pointer', lineHeight: 1.2 }}>😊</button>
      {aberto && (
        <div style={{ position: 'absolute', zIndex: 50, top: '110%', left: 0, width: 260, padding: 8, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,.2)', display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
          {EMOJIS.map(function(e) {
            return <button key={e} type="button" onClick={function() { onEscolher(e); setAberto(false) }} style={{ border: 0, background: 'none', fontSize: 22, cursor: 'pointer', padding: 4, borderRadius: 8 }}>{e}</button>
          })}
        </div>
      )}
    </span>
  )
}
