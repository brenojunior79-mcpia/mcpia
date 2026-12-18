'use client'
import { useState } from 'react'
import PlayerVimeo from '@/components/PlayerVimeo'
import CarrosselResultados from '@/components/CarrosselResultados'
import GruposESuporte from '@/components/GruposESuporte'
import { COMECE_AQUI_VIDEO, COMECE_AQUI_TITULO } from '@/lib/acessoComeceAqui'

// Conteudo do Comece aqui: a aula principal e, embaixo, os resultados de alunos e os grupos/suporte (ordem do Breno, 18/12/2026)
export default function ComeceAquiConteudo({ onVoltar }: { onVoltar: () => void }) {
  const [zoomSrc, setZoomSrc] = useState<string | null>(null)
  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '24px 16px 48px' }}>
      <style>{`@keyframes caPop { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.12) } }`}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <button className="at-b" aria-label="Voltar" onClick={onVoltar}><i className="ti ti-arrow-left" /></button>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 26, fontWeight: 800, margin: 0, color: 'var(--text)' }}>Comece aqui</h1>
      </div>
      <p style={{ color: 'var(--muted2)', fontSize: 15, margin: '0 0 18px', lineHeight: 1.5 }}>Assista esta aula antes de tudo. Ela mostra como usar a plataforma e o caminho do Passo 1 ao Passo 3.</p>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16, marginBottom: 28 }}>
        {/* Titulo da aula em cima do video (pedido do Breno, 18/12/2026) */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent2)', letterSpacing: 0.5 }}>AULA</div>
          <div style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: 20, color: 'var(--text)', marginTop: 2 }}>{COMECE_AQUI_TITULO}</div>
        </div>
        <PlayerVimeo videoId={COMECE_AQUI_VIDEO} title={COMECE_AQUI_TITULO} radius={12} />
        <div style={{ color: 'var(--muted2)', fontSize: 14, marginTop: 12, lineHeight: 1.5 }}>Depois de assistir, siga os menus na ordem: Passo 1, Passo 2 e Passo 3.</div>
      </div>

      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <span style={{ fontSize: 22, display: 'inline-block', animation: 'caPop 1.8s ease-in-out infinite' }}>💰</span>
          <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'Syne, sans-serif', color: 'var(--text)' }}>Resultados recentes de alunos</div>
        </div>
        <CarrosselResultados onOpen={setZoomSrc} />
      </div>

      <GruposESuporte />

      {zoomSrc && (
        <div onClick={function() { setZoomSrc(null) }} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, cursor: 'zoom-out' }}>
          <img src={zoomSrc} alt="Resultado de aluno" style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }} />
        </div>
      )}
    </div>
  )
}
