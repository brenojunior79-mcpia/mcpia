'use client'

import { useState } from 'react'
import { PRODUTOS_BIBLIOTECA, BIBLIOTECA_ATUALIZADA_EM, type ProdutoBiblioteca } from './produtosBiblioteca'

function Capa({ p }: { p: ProdutoBiblioteca }) {
  return (
    <div style={{ position: 'relative', aspectRatio: '4 / 5', background: `linear-gradient(160deg, ${p.cor[0]}, ${p.cor[1]})`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 12, color: '#fff', overflow: 'hidden' }}>
      <img src={'/biblioteca-produtos/' + p.anuncioId + '.jpg'} alt={p.nome} loading="lazy" onError={function(e) { e.currentTarget.style.display = 'none' }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0) 100%)' }} />
      <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ background: '#16a34a', fontSize: 10, fontWeight: 800, padding: '3px 7px', borderRadius: 99, whiteSpace: 'nowrap', letterSpacing: '0.03em' }}>🔥 ESCALANDO</span>
        {p.preco && <span style={{ background: 'rgba(0,0,0,0.35)', fontSize: 10.5, fontWeight: 800, whiteSpace: 'nowrap', padding: '3px 7px', borderRadius: 99 }}>{p.preco}</span>}
      </div>
    </div>
  )
}

export default function BibliotecaProdutos({ onCriar }: { onCriar: (p: ProdutoBiblioteca) => void }) {
  const nichos = ['Todos', ...Array.from(new Set(PRODUTOS_BIBLIOTECA.map(p => p.nicho)))]
  const [nicho, setNicho] = useState('Todos')
  const lista = PRODUTOS_BIBLIOTECA.filter(p => nicho === 'Todos' || p.nicho === nicho)

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden', boxShadow: 'var(--shadow-sm)', marginBottom: 24 }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 38, height: 38, background: 'var(--surface2)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>📚</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', fontFamily: 'Syne, sans-serif' }}>Biblioteca de produtos</div>
            <div style={{ fontSize: 12.5, color: 'var(--muted2)' }}>Produtos com vários anúncios rodando no Facebook agora. Atualizado em {BIBLIOTECA_ATUALIZADA_EM}.</div>
          </div>
        </div>
        <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text)', background: 'rgba(91,78,248,0.08)', borderLeft: '4px solid var(--accent)', borderRadius: 8, padding: '8px 12px', lineHeight: 1.5 }}>
          Use como <b>inspiração</b>, não copie. Escolha um tema e clique em <b>Criar um parecido</b>: a IA monta o seu próprio ebook.
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          {nichos.map(n => (
            <button key={n} onClick={() => setNicho(n)} style={{ fontSize: 12.5, fontWeight: 700, padding: '6px 12px', borderRadius: 99, cursor: 'pointer', border: '1px solid ' + (nicho === n ? 'var(--accent)' : 'var(--border)'), background: nicho === n ? 'var(--accent)' : 'var(--surface2)', color: nicho === n ? '#fff' : 'var(--text)' }}>{n}</button>
          ))}
        </div>
      </div>
      <div style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
        {lista.map(p => (
          <div key={p.anuncioId} style={{ border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
            <Capa p={p} />
            <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              <div style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: 13.5, lineHeight: 1.2, color: 'var(--text)' }}>{p.nome}</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted2)', fontStyle: 'italic' }}>“{p.gancho}”</div>
              <div style={{ fontSize: 12, color: 'var(--muted2)' }}>{p.nicho} · <b style={{ color: 'var(--text)' }}>{p.anuncios} anúncios ativos</b></div>
              <button onClick={() => onCriar(p)} style={{ marginTop: 'auto', fontSize: 12.5, fontWeight: 800, padding: '8px 10px', borderRadius: 10, border: 'none', cursor: 'pointer', background: 'var(--accent)', color: '#fff' }}>✨ Criar um parecido</button>
              <a href={'https://www.facebook.com/ads/library/?id=' + p.anuncioId} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', color: 'var(--accent)', textDecoration: 'none' }}>Ver anúncio →</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
