'use client'
import { useState, useEffect, useRef } from 'react'
import { rastrearAula } from '@/lib/vimeoAssistida'
import PlayerVimeo from '@/components/PlayerVimeo'

function VideoLesson({ videoId, title, color }: { videoId: string; title: string; color: string }) {
  const [playing, setPlaying] = useState(false)
  const [thumb, setThumb] = useState<string | null>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)

  // Conta a aula para o ranking quando o aluno assiste de verdade
  useEffect(function() {
    if (!playing || !frameRef.current) return
    return rastrearAula(frameRef.current, videoId)
  }, [playing, videoId])

  useEffect(function() {
    let active = true
    fetch('https://vimeo.com/api/oembed.json?url=' + encodeURIComponent('https://vimeo.com/' + videoId) + '&width=1280')
      .then(function(res) { return res.ok ? res.json() : null })
      .then(function(data) { if (active && data && data.thumbnail_url) setThumb(data.thumbnail_url) })
      .catch(function() {})
    return function() { active = false }
  }, [videoId])

  if (playing) {
    return (
      <PlayerVimeo videoId={videoId} title={title} radius={12} frameRef={frameRef} />
    )
  }

  return (
    <div
      onClick={function() { setPlaying(true) }}
      role="button"
      aria-label={'Assistir: ' + title}
      style={{
        position: 'relative', width: '100%', paddingBottom: '56.25%', height: 0, borderRadius: 12,
        overflow: 'hidden', cursor: 'pointer',
        backgroundColor: '#000',
        backgroundImage: thumb ? 'url(' + thumb + ')' : 'linear-gradient(135deg,' + color + 'dd,' + color + '88)',
        backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat',
      }}
    >
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.35) 100%)' }} />

      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: 60, height: 60, borderRadius: '50%', background: 'rgba(255,255,255,0.95)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
        }}>
          <div style={{ width: 0, height: 0, marginLeft: 4, borderTop: '11px solid transparent', borderBottom: '11px solid transparent', borderLeft: '18px solid ' + color }} />
        </div>
      </div>

      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <i className="ti ti-player-play" style={{ color: '#fff', fontSize: 13, opacity: 0.85 }} />
        <span style={{ color: '#fff', fontSize: 12, fontWeight: 700, textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>{title}</span>
      </div>
    </div>
  )
}

const aulas: { id: string; titulo: string; descricao: string; material?: { label: string; url: string } }[] = [
  {
    id: '1256181454',
    titulo: 'Aula 16/12/2026 - Configuração de anúncios na prática',
    descricao: 'Aula ao vivo de 16 de dezembro: as estruturas ABO e CBO e como eu faço na prática para testar, cortar e escalar',
    material: { label: 'A estrutura da campanha - ABO e CBO (PDF)', url: '/materiais/aula-estrutura-abo-cbo.pdf' },
  },
  {
    id: '1251858672',
    titulo: 'Aula 01/12/2026 - Breno Junio',
    descricao: 'Aula ao vivo de 1 de dezembro com a comunidade',
    material: { label: 'Checklist 5K - Etapas (PDF)', url: '/materiais/checklist-5k-etapas.pdf' },
  },
  {
    id: '1228228222',
    titulo: 'Aula 18/09/2026 - Breno Junio',
    descricao: 'Conhecendo a plataforma Cristao Prospero',
  },
]

export default function AulasPage() {
  const [ocultas, setOcultas] = useState<string[]>([])
  const [admin, setAdmin] = useState(false)
  const [pronto, setPronto] = useState(false)
  useEffect(function() {
    fetch('/api/aulas/ocultas', { cache: 'no-store' }).then(function(r) { return r.json() }).then(function(j) {
      setOcultas(j && Array.isArray(j.ocultas) ? j.ocultas : []); setAdmin(!!(j && j.admin))
    }).catch(function() {}).finally(function() { setPronto(true) })
  }, [])
  function mudar(id: string, voltar: boolean) {
    if (!voltar && !window.confirm('Remover esta aula? Os alunos deixam de ver. Você pode voltar com ela depois.')) return
    fetch('/api/aulas/ocultas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, voltar }) })
      .then(function(r) { return r.json() }).then(function(j) { if (j && j.ocultas) setOcultas(j.ocultas); else alert((j && j.error) || 'Não foi possível.') })
      .catch(function() { alert('Não foi possível.') })
  }
  const visiveis = aulas.filter(function(a) { return ocultas.indexOf(a.id) === -1 })
  const removidas = aulas.filter(function(a) { return ocultas.indexOf(a.id) !== -1 })
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <div style={{ padding: '20px 32px', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
        <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Aulas ao Vivo</div>
        <div style={{ fontSize: 13, color: 'var(--muted2)', marginTop: 2 }}>Gravacoes das nossas aulas ao vivo com a comunidade</div>
      </div>

      <div style={{ padding: '28px 32px', maxWidth: 720 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 28 }}>
          {pronto && visiveis.map(function(aula) {
            return (
              <div key={aula.id} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>
                <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{aula.titulo}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 2 }}>{aula.descricao}</div>
                  {admin && <button onClick={function() { mudar(aula.id, false) }} style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, border: '1px solid #ef4444', background: 'none', color: '#ef4444', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}><i className="ti ti-trash" /> Remover aula</button>}
                </div>
                <div style={{ padding: 20 }}>
                  <VideoLesson videoId={aula.id} title={aula.titulo} color="#7c5cfc" />
                  {aula.material && (
                    <a href={aula.material.url} target="_blank" rel="noreferrer" download
                      style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderRadius: 12, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', textDecoration: 'none', fontWeight: 700, fontSize: 14 }}>
                      <i className="ti ti-file-text" style={{ fontSize: 22, color: '#7c5cfc' }} />
                      <span style={{ flex: 1 }}>Material da aula: {aula.material.label}</span>
                      <span style={{ fontSize: 12.5, color: '#7c5cfc' }}>Baixar</span>
                    </a>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {admin && removidas.length > 0 && (
          <div style={{ marginBottom: 24, padding: '14px 18px', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--surface)' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted2)', marginBottom: 8 }}>Aulas removidas (só você vê)</div>
            {removidas.map(function(a) {
              return (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', fontSize: 13.5 }}>
                  <span style={{ flex: 1 }}>{a.titulo}</span>
                  <button onClick={function() { mudar(a.id, true) }} style={{ padding: '5px 10px', borderRadius: 8, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>Voltar com a aula</button>
                </div>
              )
            })}
          </div>
        )}

        <div style={{ background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: 16, padding: '24px', textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: 'var(--muted2)', marginBottom: 14 }}>Mais aulas ao vivo em breve. Entre no grupo para ser avisado quando lançar uma nova.</div>
          <a
            href="https://chat.whatsapp.com/EQOJkJWilLjES81OIl6UWg"
            target="_blank"
            rel="noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#16a34a', color: '#fff', fontWeight: 700, fontSize: 14, padding: '12px 24px', borderRadius: 12, textDecoration: 'none' }}
          >
            <i className="ti ti-brand-whatsapp" style={{ fontSize: 18 }} />
            Avisar quando lancar
          </a>
        </div>
      </div>
    </div>
  )
}
