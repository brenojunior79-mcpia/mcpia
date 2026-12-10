'use client'

import { useState, useEffect } from 'react'
import { PRODUTOS_BIBLIOTECA, BIBLIOTECA_ATUALIZADA_EM, faturamentoExemplo, type ProdutoBiblioteca } from './produtosBiblioteca'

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
  const [aberto, setAberto] = useState<ProdutoBiblioteca | null>(null)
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
            <div role="button" tabIndex={0} aria-label={'Ver detalhes de ' + p.nome} onClick={() => setAberto(p)} onKeyDown={e => { if (e.key === 'Enter') setAberto(p) }} style={{ cursor: 'pointer' }}><Capa p={p} /></div>
            <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              <div onClick={() => setAberto(p)} style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13.5, lineHeight: 1.3, color: 'var(--text)' }}>{p.nome}</div>
              <div style={{ fontSize: 11.5, color: 'var(--muted2)', fontStyle: 'italic' }}>“{p.gancho}”</div>
              <div style={{ fontSize: 12, color: 'var(--muted2)' }}>{p.nicho} · <b style={{ color: 'var(--text)' }}>{p.anuncios} anúncios ativos</b></div>
              <button onClick={() => onCriar(p)} style={{ marginTop: 'auto', fontSize: 12.5, fontWeight: 800, padding: '8px 10px', borderRadius: 10, border: 'none', cursor: 'pointer', background: 'var(--accent)', color: '#fff' }}>✨ Criar um parecido</button>
              {p.site && <a href={p.site} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, fontWeight: 800, padding: '7px 10px', borderRadius: 10, textAlign: 'center', border: '1.5px solid var(--accent)', color: 'var(--accent)', textDecoration: 'none' }}>🌐 Ver o site</a>}
              <a href={'https://www.facebook.com/ads/library/?id=' + p.anuncioId} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', color: 'var(--accent)', textDecoration: 'none' }}>Ver anúncio →</a>
            </div>
          </div>
        ))}
      </div>
      {aberto && <Detalhes p={aberto} onFechar={() => setAberto(null)} onCriar={() => { const p = aberto; setAberto(null); onCriar(p) }} />}
    </div>
  )
}

const CONCORRENCIA_INFO: Record<string, { cor: string; texto: string }> = {
  Poucos: { cor: '#16a34a', texto: 'Poucos concorrentes: é mais fácil se destacar.' },
  'Médio': { cor: '#d97706', texto: 'Concorrência média: dá para entrar com um diferencial.' },
  Muitos: { cor: '#dc2626', texto: 'Muitos concorrentes: o público é grande, mas precisa de um ângulo novo.' },
}

function Detalhes({ p, onFechar, onCriar }: { p: ProdutoBiblioteca; onFechar: () => void; onCriar: () => void }) {
  useEffect(() => {
    function tecla(e: KeyboardEvent) { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onFechar])
  const fat = faturamentoExemplo(p)
  const conc = CONCORRENCIA_INFO[p.concorrencia]
  const bloco = { background: 'var(--surface2)', borderRadius: 12, padding: '10px 12px' }
  const rotulo = { fontSize: 11.5, fontWeight: 800, color: 'var(--muted2)', textTransform: 'uppercase' as const, letterSpacing: '0.04em', marginBottom: 4 }
  return (
    <div onClick={onFechar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label={p.nome} style={{ background: 'var(--surface)', color: 'var(--text)', borderRadius: 18, width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.35)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <button className="at-b" aria-label="Voltar" onClick={onFechar}><i className="ti ti-arrow-left" /></button>
          <div style={{ fontWeight: 800, fontSize: 16, fontFamily: 'Syne, sans-serif' }}>{p.nome}</div>
        </div>
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <div style={{ width: 120, flexShrink: 0, borderRadius: 12, overflow: 'hidden' }}><Capa p={p} /></div>
            <div style={{ fontSize: 14, lineHeight: 1.55 }}>
              <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginBottom: 4 }}>{p.nicho} · <b style={{ color: 'var(--text)' }}>{p.anuncios} anúncios ativos</b></div>
              {p.descricao}
            </div>
          </div>
          <div style={bloco}><div style={rotulo}>O que o produto faz</div><div style={{ fontSize: 14, lineHeight: 1.5 }}>{p.oQueFaz}</div></div>
          <div style={bloco}><div style={rotulo}>Para quem é</div><div style={{ fontSize: 14, lineHeight: 1.5 }}>{p.paraQuem}</div></div>
          <div style={bloco}>
            <div style={rotulo}>Possibilidade de faturamento</div>
            <div style={{ fontSize: 14, lineHeight: 1.5 }}>Vendendo <b>{fat.porDia} por dia</b> a <b>{fat.preco}</b>, são cerca de <b style={{ color: '#16a34a' }}>{fat.mes} por mês</b>.</div>
            <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 4 }}>É só um exemplo de conta, não é uma promessa. O resultado depende dos seus anúncios.</div>
          </div>
          <div style={bloco}>
            <div style={rotulo}>Concorrência</div>
            <div style={{ fontSize: 14, lineHeight: 1.5 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 99, background: conc.cor, marginRight: 6 }} />{conc.texto}</div>
          </div>
          <button onClick={onCriar} style={{ fontSize: 14, fontWeight: 800, padding: '12px', borderRadius: 12, border: 'none', cursor: 'pointer', background: 'var(--accent)', color: '#fff' }}>✨ Criar um parecido</button>
          <div style={{ display: 'flex', gap: 8 }}>
            {p.site && <a href={p.site} target="_blank" rel="noopener noreferrer" style={{ flex: 1, fontSize: 13, fontWeight: 800, padding: '10px', borderRadius: 12, textAlign: 'center', border: '1.5px solid var(--accent)', color: 'var(--accent)', textDecoration: 'none' }}>🌐 Ver o site</a>}
            <a href={'https://www.facebook.com/ads/library/?id=' + p.anuncioId} target="_blank" rel="noopener noreferrer" style={{ flex: 1, fontSize: 13, fontWeight: 800, padding: '10px', borderRadius: 12, textAlign: 'center', border: '1.5px solid var(--border)', color: 'var(--text)', textDecoration: 'none' }}>Ver anúncio →</a>
          </div>
        </div>
      </div>
    </div>
  )
}
