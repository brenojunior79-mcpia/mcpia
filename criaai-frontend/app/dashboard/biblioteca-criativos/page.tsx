'use client'
import { useEffect, useState } from 'react'
import PlayerVimeo from '@/components/PlayerVimeo'
import { CRIATIVOS_BIB, CriativoBib } from './dados'

// Proporcao dos videos (vertical, estilo Reels): 1280 x 2276
const RATIO = 1280 / 2276

const COR_TIPO: Record<string, string> = { 'UGC': '#db2777', 'Narrando o produto': '#7c5cfc', 'Mostrando o produto': '#0891b2' }

function VideoCriativo({ videoId, titulo, cor }: { videoId: string; titulo: string; cor: string }) {
  const [tocando, setTocando] = useState(false)
  const [thumb, setThumb] = useState<string | null>(null)
  useEffect(function() {
    let ativo = true
    fetch('https://vimeo.com/api/oembed.json?url=' + encodeURIComponent('https://vimeo.com/' + videoId) + '&width=640')
      .then(function(r) { return r.ok ? r.json() : null })
      .then(function(d) { if (ativo && d && d.thumbnail_url) setThumb(d.thumbnail_url) })
      .catch(function() {})
    return function() { ativo = false }
  }, [videoId])
  if (tocando) return <PlayerVimeo videoId={videoId} title={titulo} radius={14} ratio={RATIO} />
  return (
    <div onClick={function() { setTocando(true) }} role="button" aria-label={'Assistir: ' + titulo}
      style={{ position: 'relative', width: '100%', paddingBottom: (100 / RATIO).toFixed(2) + '%', height: 0, borderRadius: 14, overflow: 'hidden', cursor: 'pointer', backgroundColor: '#000', backgroundImage: thumb ? 'url(' + thumb + ')' : 'linear-gradient(135deg,' + cor + 'dd,' + cor + '88)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.1) 45%, rgba(0,0,0,0.25) 100%)' }} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 58, height: 58, borderRadius: '50%', background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}>
          <div style={{ width: 0, height: 0, marginLeft: 4, borderTop: '11px solid transparent', borderBottom: '11px solid transparent', borderLeft: '18px solid ' + cor }} />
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

function Card({ c, n }: { c: CriativoBib; n: number }) {
  const cor = (c.tipo && COR_TIPO[c.tipo]) || '#7c5cfc'
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden', boxShadow: 'var(--shadow-sm)', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--border)' }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: cor + '22', color: cor, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{n}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', lineHeight: 1.25 }}>{c.titulo}</div>
          {c.tipo && <span style={{ display: 'inline-block', marginTop: 4, fontSize: 11, fontWeight: 800, color: cor, background: cor + '1f', borderRadius: 99, padding: '2px 9px' }}>{c.tipo}</span>}
        </div>
      </div>
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ width: '100%', maxWidth: 300, margin: '0 auto' }}><VideoCriativo videoId={c.videoId} titulo={c.titulo} cor={cor} /></div>
        {c.descricao && <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: 'var(--text2)' }}>{c.descricao}</p>}
        {c.gancho && <Bloco rotulo="Gancho" icone="ti-bolt" texto={c.gancho} />}
        {c.corpo && <Bloco rotulo="Corpo" icone="ti-message" texto={c.corpo} />}
        {c.cta && <Bloco rotulo="CTA (chamada para a ação)" icone="ti-pointer" texto={c.cta} />}
        {c.ideias && c.ideias.length > 0 && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)', marginBottom: 6 }}>💡 Ideias para você usar</div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5 }}>
              {c.ideias.map(function(i, k) { return <li key={k} style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text2)' }}>{i}</li> })}
            </ul>
          </div>
        )}
        {!c.descricao && !c.gancho && (
          <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: '10px 12px', fontSize: 12.5, lineHeight: 1.6, color: 'var(--text2)' }}>
            <b style={{ color: 'var(--text)' }}>O que observar neste vídeo:</b>
            <div><b>Gancho:</b> qual promessa ele faz para prender a atenção?</div>
            <div><b>Corpo:</b> como ele explica ou mostra o mecanismo?</div>
            <div><b>CTA:</b> como ele leva a pessoa para o site?</div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function BibliotecaCriativosPage() {
  return (
    <div style={{ maxWidth: 1100, width: '100%', boxSizing: 'border-box', margin: '0 auto', padding: '22px 16px 60px' }}>
      <div style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent2)', letterSpacing: '.05em', textTransform: 'uppercase' }}>Passo 2 · Crie seus criativos</div>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 24, fontWeight: 800, margin: '4px 0 6px', color: 'var(--text)' }}>Biblioteca de Criativos</h1>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--muted2)', maxWidth: 680 }}>Aqui você se inspira. Assista aos criativos abaixo e veja como cada um prende a atenção (gancho), explica a ideia (corpo) e chama a pessoa para agir (CTA). Use como referência para criar o seu, com as suas palavras. Não é para copiar igual.</p>
      </div>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '16px 16px 14px', marginBottom: 18 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', marginBottom: 10 }}>Todo criativo bom tem 3 partes</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 10 }}>
          <Bloco rotulo="1. Gancho" icone="ti-bolt" texto="Os primeiros segundos. Faz uma promessa forte que chama a atenção da pessoa e a faz parar de rolar o feed. Ex.: o resultado que ela quer, ou um problema que ela sente." />
          <Bloco rotulo="2. Corpo" icone="ti-message" texto="O meio do vídeo. Aplica o conhecimento: mostra o mecanismo, ou seja, como a promessa do gancho acontece na prática, de um jeito simples e fácil de entender." />
          <Bloco rotulo="3. CTA" icone="ti-pointer" texto="O final. A chamada para ação: diz exatamente o que fazer e leva a pessoa para o site (clique no botão ou no link para conhecer o produto)." />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 16 }}>
        {CRIATIVOS_BIB.map(function(c, i) { return <Card key={c.videoId} c={c} n={i + 1} /> })}
      </div>
    </div>
  )
}
