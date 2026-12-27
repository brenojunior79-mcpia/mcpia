'use client'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { nomeAnexo, tipoAnexo } from '@/lib/chatAnexo'

const IcArquivo = <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" /></svg>

// Foto, video ou arquivo que a equipe mandou, no chat do aluno (tela cheia e bolinha do cantinho).
// "url" e o link temporario; sem ele (a internet falhou), tocar tenta de novo. "aoCarregar" avisa que o tamanho mudou, para rolar ate o fim.
export default function AnexoChat({ caminho, texto, url, tentar, aoCarregar }: { caminho: string; texto: string; url?: string; tentar: () => void; aoCarregar?: () => void }) {
  const [aberta, setAberta] = useState(false)
  const [semVideo, setSemVideo] = useState(false)
  const tipo = tipoAnexo(caminho)
  const nome = tipo === 'foto' ? 'Foto' : tipo === 'video' ? 'Vídeo' : nomeAnexo(caminho, texto)
  if (url && tipo === 'foto') {
    return (
      <>
        <button onClick={function() { setAberta(true) }} aria-label="Ver a foto maior" style={{ display: 'block', border: 0, background: 'none', padding: 0, margin: '0 0 4px', cursor: 'zoom-in', maxWidth: '100%' }}>
          <img src={url} alt="Foto enviada pela equipe" onLoad={aoCarregar} style={{ display: 'block', maxWidth: '100%', maxHeight: 320, borderRadius: 12 }} />
        </button>
        {aberta && createPortal(
          <div onClick={function() { setAberta(false) }} style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, cursor: 'zoom-out' }}>
            <img src={url} alt="Foto ampliada" style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 8 }} />
            <button aria-label="Fechar a foto" style={{ position: 'absolute', top: 'calc(12px + env(safe-area-inset-top))', right: 12, width: 48, height: 48, borderRadius: '50%', border: '1px solid rgba(255,255,255,.5)', background: 'rgba(0,0,0,.6)', color: '#fff', fontSize: 22, lineHeight: 1, cursor: 'pointer' }}>✕</button>
          </div>, document.body)}
      </>
    )
  }
  if (url && tipo === 'video' && !semVideo) return <video src={url} controls playsInline preload="metadata" onLoadedMetadata={aoCarregar} onError={function() { setSemVideo(true) }} style={{ display: 'block', width: 300, maxWidth: '100%', maxHeight: 360, borderRadius: 12, background: '#000', marginBottom: 4 }} />
  const jeito: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', textDecoration: 'none', cursor: 'pointer', background: 'rgba(127,127,127,.14)', border: 0, borderRadius: 12, padding: '10px 12px', marginBottom: 4 }
  const dentro = <>{IcArquivo}<span style={{ minWidth: 0 }}><b style={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{nome}</b><span style={{ display: 'block', fontSize: 13, opacity: .7 }}>Toque para abrir</span></span></>
  if (!url) return <button onClick={tentar} style={jeito}>{dentro}</button>
  return <a href={url} target="_blank" rel="noopener noreferrer" style={jeito}>{dentro}</a>
}
