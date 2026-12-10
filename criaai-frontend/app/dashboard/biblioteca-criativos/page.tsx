'use client'
import { useEffect, useRef, useState } from 'react'
import PlayerVimeo from '@/components/PlayerVimeo'
import { carregarPlayerJs } from '@/lib/vimeoAssistida'
import { CRIATIVOS_BIB, CriativoBib, Etapa } from './dados'

// Proporcao dos videos (vertical, estilo Reels): 1280 x 2276
const RATIO = 1280 / 2276

const COR_TIPO: Record<string, string> = { 'UGC': '#db2777', 'Narrando o produto': '#7c5cfc', 'Mostrando o produto': '#0891b2' }
const COR_ETAPA: Record<Etapa, string> = { 'Gancho': '#2563eb', 'Problema': '#64748b', 'Virada': '#d97706', 'Demonstração': '#7c5cfc', 'Prova': '#0891b2', 'Oferta': '#16a34a', 'CTA': '#db2777' }

function segundos(t: string): number {
  const p = t.split(':').map(function(x) { return parseInt(x, 10) || 0 })
  return p.length === 2 ? p[0] * 60 + p[1] : p[0] || 0
}

// Capa do Vimeo (miniatura) e duracao do video
function useCapa(videoId: string) {
  const [capa, setCapa] = useState<{ thumb: string | null; dur: number }>({ thumb: null, dur: 0 })
  useEffect(function() {
    let ativo = true
    fetch('https://vimeo.com/api/oembed.json?url=' + encodeURIComponent('https://vimeo.com/' + videoId) + '&width=480')
      .then(function(r) { return r.ok ? r.json() : null })
      .then(function(d) { if (ativo && d) setCapa({ thumb: d.thumbnail_url || null, dur: Number(d.duration) || 0 }) })
      .catch(function() {})
    return function() { ativo = false }
  }, [videoId])
  return capa
}

function duracao(s: number): string {
  if (!s) return ''
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
}

function BotaoBaixar({ c }: { c: CriativoBib }) {
  if (!c.baixar) return null
  return (
    <a href={c.baixar} download target="_blank" rel="noopener noreferrer" onClick={function(e) { e.stopPropagation() }}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 10, padding: '7px 12px', textDecoration: 'none', background: 'var(--surface)' }}>
      <i className="ti ti-download" style={{ fontSize: 15 }} />Baixar
    </a>
  )
}

function Card({ c, aoAbrir }: { c: CriativoBib; aoAbrir: () => void }) {
  const cor = (c.tipo && COR_TIPO[c.tipo]) || '#7c5cfc'
  const capa = useCapa(c.videoId)
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden', boxShadow: 'var(--shadow-sm)', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <div onClick={aoAbrir} role="button" aria-label={'Abrir: ' + c.titulo}
        style={{ position: 'relative', width: '100%', paddingBottom: '125%', cursor: 'pointer', backgroundColor: '#000', backgroundImage: capa.thumb ? 'url(' + capa.thumb + ')' : 'linear-gradient(135deg,' + cor + 'dd,' + cor + '88)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 40%)' }} />
        {capa.dur > 0 && <div style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: 12, fontWeight: 700, borderRadius: 8, padding: '3px 8px' }}>▶ {duracao(capa.dur)}</div>}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 46, height: 46, borderRadius: '50%', background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}>
            <div style={{ width: 0, height: 0, marginLeft: 3, borderTop: '9px solid transparent', borderBottom: '9px solid transparent', borderLeft: '14px solid ' + cor }} />
          </div>
        </div>
      </div>
      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        <div onClick={aoAbrir} style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', lineHeight: 1.3, cursor: 'pointer' }}>{c.titulo}</div>
        {c.descricao && <div style={{ fontSize: 12.5, color: 'var(--muted2)', lineHeight: 1.4 }}>{c.descricao}</div>}
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {c.tipo ? <span style={{ fontSize: 11, fontWeight: 800, color: cor, background: cor + '1f', borderRadius: 99, padding: '3px 9px' }}>{c.tipo}</span> : <span />}
          <BotaoBaixar c={c} />
        </div>
      </div>
    </div>
  )
}

function Janela({ c, aoFechar }: { c: CriativoBib; aoFechar: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [ativa, setAtiva] = useState(0)
  useEffect(function() {
    function tecla(e: KeyboardEvent) { if (e.key === 'Escape') aoFechar() }
    window.addEventListener('keydown', tecla)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return function() { window.removeEventListener('keydown', tecla); document.body.style.overflow = antes }
  }, [aoFechar])

  function irPara(i: number, tempo: string) {
    setAtiva(i)
    carregarPlayerJs().then(function(V: any) {
      if (!frame.current) return
      const p = new V.Player(frame.current)
      p.setCurrentTime(segundos(tempo)).then(function() { return p.play() }).catch(function() {})
    }).catch(function() {})
  }

  const cenas = c.cenas || []
  function copiar() {
    const txt = cenas.map(function(s) { return s.tempo + ' (' + s.etapa + ') ' + s.fala }).join('\n')
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(function() {})
  }

  return (
    <div onClick={aoFechar} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={function(e) { e.stopPropagation() }} role="dialog" aria-label={c.titulo}
        style={{ background: 'var(--surface)', borderRadius: 18, width: '100%', maxWidth: 1000, maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.35)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <button className="at-b" onClick={aoFechar} aria-label="Voltar"><i className="ti ti-arrow-left" /></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{c.titulo}</div>
            {c.tipo && <div style={{ fontSize: 12.5, color: 'var(--muted2)' }}>{c.tipo}</div>}
          </div>
          <BotaoBaixar c={c} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, padding: 18, overflow: 'auto' }}>
          <div style={{ flex: '0 1 300px', minWidth: 220, margin: '0 auto' }}>
            <PlayerVimeo videoId={c.videoId} title={c.titulo} radius={14} ratio={RATIO} frameRef={frame} />
          </div>
          <div style={{ flex: '1 1 380px', minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text)' }}>Transcrição por cena</div>
            {cenas.length > 0 ? (
              <>
                <div style={{ fontSize: 13, color: 'var(--muted2)', margin: '2px 0 12px' }}>Clique numa cena para ir até ela no vídeo.</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {cenas.map(function(s, i) {
                    const cor = COR_ETAPA[s.etapa] || '#7c5cfc'
                    const sel = i === ativa
                    return (
                      <div key={i} onClick={function() { irPara(i, s.tempo) }} role="button"
                        style={{ display: 'flex', gap: 14, padding: '12px 14px', borderRadius: 12, cursor: 'pointer', border: '1px solid ' + (sel ? 'var(--accent)' : 'var(--border)'), background: sel ? 'rgba(91,78,248,0.07)' : 'var(--surface)' }}>
                        <div style={{ width: 96, flexShrink: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{s.tempo}</div>
                          <span style={{ display: 'inline-block', marginTop: 4, fontSize: 11.5, fontWeight: 700, color: cor, background: cor + '1a', borderRadius: 6, padding: '2px 7px' }}>{s.etapa}</span>
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--text)' }}>{s.fala}</div>
                          {s.visual && <div style={{ fontSize: 12.5, lineHeight: 1.45, color: 'var(--muted2)', marginTop: 4 }}>Visual: {s.visual}</div>}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <button onClick={copiar} style={{ marginTop: 12, fontSize: 13, fontWeight: 700, color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 14px', background: 'var(--surface)', cursor: 'pointer' }}>Copiar transcrição</button>
              </>
            ) : (
              <div style={{ marginTop: 10, background: 'var(--surface2)', borderRadius: 12, padding: '12px 14px', fontSize: 13, lineHeight: 1.6, color: 'var(--text2)' }}>
                A transcrição deste criativo ainda vai ser adicionada. Enquanto isso, observe:
                <div><b>Gancho:</b> qual promessa ele faz para prender a atenção?</div>
                <div><b>Corpo:</b> como ele explica ou mostra o mecanismo?</div>
                <div><b>CTA:</b> como ele leva a pessoa para o site?</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Bloco({ rotulo, texto, icone }: { rotulo: string; texto: string; icone: string }) {
  return (
    <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: '10px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 800, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--accent2)', marginBottom: 4 }}><i className={'ti ' + icone} style={{ fontSize: 13 }} />{rotulo}</div>
      <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text)' }}>{texto}</div>
    </div>
  )
}

export default function BibliotecaCriativosPage() {
  const [aberto, setAberto] = useState<CriativoBib | null>(null)
  return (
    <div style={{ maxWidth: 1100, width: '100%', boxSizing: 'border-box', margin: '0 auto', padding: '22px 16px 60px' }}>
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent2)', letterSpacing: '.05em', textTransform: 'uppercase' }}>Passo 2 · Crie seus criativos</div>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 24, fontWeight: 800, margin: '4px 0 6px', color: 'var(--text)' }}>Biblioteca de Criativos</h1>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--muted2)', maxWidth: 680 }}>Aqui você se inspira. Clique num criativo para assistir e ver o que é dito em cada cena: como ele prende a atenção (gancho), explica a ideia (corpo) e chama a pessoa para agir (CTA). Use como referência para criar o seu, com as suas palavras. Não é para copiar igual.</p>
      </div>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '16px 16px 14px', marginBottom: 18 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', marginBottom: 10 }}>Todo criativo bom tem 3 partes</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 10 }}>
          <Bloco rotulo="1. Gancho" icone="ti-bolt" texto="Os primeiros segundos. Faz uma promessa forte que chama a atenção da pessoa e a faz parar de rolar o feed. Ex.: o resultado que ela quer, ou um problema que ela sente." />
          <Bloco rotulo="2. Corpo" icone="ti-message" texto="O meio do vídeo. Aplica o conhecimento: mostra o mecanismo, ou seja, como a promessa do gancho acontece na prática, de um jeito simples e fácil de entender." />
          <Bloco rotulo="3. CTA" icone="ti-pointer" texto="O final. A chamada para ação: diz exatamente o que fazer e leva a pessoa para o site (clique no botão ou no link para conhecer o produto)." />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))', gap: 14 }}>
        {CRIATIVOS_BIB.map(function(c) { return <Card key={c.videoId} c={c} aoAbrir={function() { setAberto(c) }} /> })}
      </div>
      {aberto && <Janela c={aberto} aoFechar={function() { setAberto(null) }} />}
    </div>
  )
}
