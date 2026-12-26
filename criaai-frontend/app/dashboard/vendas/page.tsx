'use client'
import TravaPassos from '@/components/TravaPassos'
import { useState, useEffect, useRef } from 'react'
import PlayerVimeo from '@/components/PlayerVimeo'

const blocks = [
  {
    id: 'configurando',
    title: 'Configurando o aplicativo de vendas',
    icon: '🛠️',
    lessons: [
      {
        id: 1,
        title: 'Introducao',
        description: 'Visao geral do que voce vai aprender nesse modulo, do zero ao primeiro anuncio no ar.',
        videoId: '1233834722',
        icon: '👋',
      },
      {
        id: 2,
        title: 'Criando pagina',
        description: 'Passo a passo para criar a sua Pagina do Facebook, que aparece nos seus anuncios.',
        videoId: '1133546045',
        icon: '🖥️',
      },
      {
        id: 3,
        title: 'Criando conta no gerenciador de anuncios',
        description: 'Como criar e configurar sua conta no Meta Business Suite para ter acesso ao Gerenciador de Anuncios.',
        videoId: '1177382733',
        icon: '🏗️',
      },
      {
        id: 4,
        title: 'Criando pixel',
        description: 'Aprenda a criar o Pixel da Meta para rastrear os resultados dos seus anuncios.',
        videoId: '1133467600',
        icon: '🎯',
      },
      {
        id: 5,
        title: 'Adicionando Pixel na plataforma',
        description: 'Como instalar o Pixel dentro da sua plataforma de vendas para comecar a rastrear conversoes.',
        videoId: '1145980958',
        icon: '🔌',
      },
    ],
  },
  {
    id: 'digital',
    title: 'Vendendo produto digital no automatico',
    icon: '💻',
    lessons: [
      {
        id: 6,
        title: 'A estrutura da campanha (ABO e CBO)',
        description: 'As duas estruturas para comecar (ABO e CBO) e como eu faco na pratica: testar, cortar os ruins e escalar.',
        videoId: '1256181454',
        icon: '🧩',
        links: [
          { label: 'Material da aula', url: '/materiais/aula-estrutura-abo-cbo.pdf', baixar: 'Material - A estrutura da campanha.pdf' },
        ],
      },
      {
        id: 7,
        title: 'Subindo anuncio na pratica',
        description: 'Veja na pratica como subir seu primeiro anuncio do zero, direto no Gerenciador de Anuncios.',
        videoId: '1233834672',
        icon: '📤',
      },
    ],
  },
  {
    id: 'fisicos',
    title: 'Vendendo produtos fisicos',
    icon: '📦',
    lessons: [
      {
        id: 8,
        title: 'Introducao',
        description: 'Visao geral de como funciona a venda de produtos fisicos.',
        videoId: '1141148142',
        icon: '📦',
        links: [] as { label: string; url: string }[],
      },
      {
        id: 9,
        title: 'Script de conversa',
        description: 'Como conduzir a conversa com o cliente ate fechar a venda.',
        videoId: '1141147901',
        icon: '💬',
        links: [
          { label: 'Material da aula', url: 'https://drive.google.com/file/d/1ahfy26k-Olcl83mCypALKE6LC9D81i-p/view' },
        ],
      },
      {
        id: 10,
        title: 'Anunciando para WhatsApp',
        description: 'Como criar anuncios que direcionam o cliente direto para o WhatsApp de vendas.',
        videoId: '1141148283',
        icon: '🚚',
        links: [],
      },
      {
        id: 11,
        title: 'Metricas',
        description: 'Como acompanhar os resultados dos seus anuncios de produtos fisicos.',
        videoId: '1141148031',
        icon: '📊',
        links: [],
      },
      {
        id: 12,
        title: 'Remarketing',
        description: 'Como reimpactar quem ja demonstrou interesse e nao comprou ainda.',
        videoId: '1141148207',
        icon: '🔁',
        links: [],
      },
    ],
  },
  {
    id: 'restricao',
    title: 'Tomou restricao? Vamos solicitar analise',
    icon: '🛡️',
    lessons: [
      {
        id: 13,
        title: '5 coisas para evitar bloqueios',
        description: 'Os 5 cuidados que ajudam a manter sua conta de anuncios protegida e evitar novos bloqueios.',
        videoId: '1155004255',
        icon: '⚠️',
      },
      {
        id: 14,
        title: 'Solicitando analise para ativar sua conta de novo',
        description: 'Passo a passo para pedir a analise da Meta e reativar sua conta depois de uma restricao.',
        videoId: '1155004367',
        icon: '🔓',
      },
    ],
  },
  {
    id: 'metricas',
    title: 'Entendendo as métricas',
    icon: '📊',
    lessons: [
      {
        id: 15,
        title: 'Entendendo as métricas',
        description: 'Aprenda a ler os números dos seus anúncios e saber o que está funcionando.',
        videoId: '1133467724',
        icon: '📈',
      },
      {
        id: 16,
        title: 'Colunas de métricas',
        description: 'Veja quais colunas colocar no gerenciador para acompanhar os resultados do seu anúncio.',
        videoId: '1133467607',
        icon: '🧮',
      },
    ],
  },
]

function VideoLesson({ videoId, title, color }: { videoId: string; title: string; color: string }) {
  const [playing, setPlaying] = useState(false)
  const [thumb, setThumb] = useState<string | null>(null)

  useEffect(function() {
    if (!videoId) return
    let active = true
    fetch('https://vimeo.com/api/oembed.json?url=' + encodeURIComponent('https://vimeo.com/' + videoId) + '&width=1280')
      .then(function(res) { return res.ok ? res.json() : null })
      .then(function(data) { if (active && data && data.thumbnail_url) setThumb(data.thumbnail_url) })
      .catch(function() {})
    return function() { active = false }
  }, [videoId])

  if (playing) {
    return (
      <PlayerVimeo videoId={videoId} title={title} radius={12} />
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
          width: 52, height: 52, borderRadius: '50%', background: 'rgba(255,255,255,0.95)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
        }}>
          <div style={{ width: 0, height: 0, marginLeft: 4, borderTop: '10px solid transparent', borderBottom: '10px solid transparent', borderLeft: '16px solid ' + color }} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <i className="ti ti-player-play" style={{ color: '#fff', fontSize: 12, opacity: 0.85 }} />
        <span style={{ color: '#fff', fontSize: 12, fontWeight: 700, textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>{title}</span>
      </div>
    </div>
  )
}

function LessonCard({ lesson }: { lesson: any }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden', boxShadow: 'var(--shadow-sm)', flex: '0 0 340px', scrollSnapAlign: 'start' }}>
      <div style={{ padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 14, borderBottom: '1px solid var(--border)' }}>
        <div style={{ width: 46, height: 46, background: 'var(--surface2)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
          {lesson.icon}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent2)' }}>AULA</span>
            {!lesson.videoId && (
              <span style={{ fontSize: 10, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#f59e0b', borderRadius: 99, padding: '1px 8px', fontWeight: 600 }}>Em breve</span>
            )}
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lesson.title}</div>
        </div>
      </div>

      <div style={{ padding: '16px 18px' }}>
        <p style={{ fontSize: 12, color: 'var(--muted2)', margin: '0 0 14px', lineHeight: 1.55, minHeight: 36 }}>{lesson.description}</p>
        {lesson.videoId ? (
          <VideoLesson videoId={lesson.videoId} title={lesson.title} color="#7c5cfc" />
        ) : (
          <div style={{ position: 'relative', width: '100%', paddingBottom: '56.25%', height: 0, background: 'var(--surface2)', border: '1px dashed var(--border)', borderRadius: 12 }}>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <span style={{ fontSize: 22 }}>🎬</span>
              <span style={{ fontSize: 11, color: 'var(--muted2)', fontWeight: 600 }}>Aula em producao</span>
            </div>
          </div>
        )}
        {lesson.links && lesson.links.length > 0 && (
          <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {lesson.links.map(function(link: any) {
              return (
                <a
                  key={link.url}
                  href={link.url}
                  {...(link.baixar ? { download: link.baixar } : { target: '_blank', rel: 'noreferrer' })}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600,
                    color: 'var(--accent2)', background: 'var(--accent-glow)', border: '1px solid rgba(124,92,252,0.25)',
                    borderRadius: 99, padding: '5px 10px', textDecoration: 'none',
                  }}
                >
                  <i className={link.baixar ? 'ti ti-download' : 'ti ti-link'} style={{ fontSize: 11 }} />
                  {link.label}
                </a>
              )
            })}
          </div>
        )}

        {lesson.id === 3 && (
          <div style={{ marginTop: 14 }}>
            <a
              href="https://business.facebook.com/latest/business_home?nav_ref=bm_home_redirect&bm_redirect_migration=true"
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                background: 'linear-gradient(135deg, #7c5cfc, #9b6dfc)', color: '#fff', fontWeight: 700, fontSize: 13,
                padding: '12px 16px', borderRadius: 11, textDecoration: 'none',
                animation: 'pulseGerenciador 1.8s ease-in-out infinite',
              }}
            >
              Abrir Gerenciador →
            </a>
            <p style={{ fontSize: 11, color: '#b45309', marginTop: 10, marginBottom: 8, lineHeight: 1.5 }}>
              ⚠️ Se voce for fazer pelo celular, faca pelo navegador <strong>Google Chrome</strong>. Clique no botao para baixar no Android ou iPhone.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <a
                href="https://play.google.com/store/apps/details?id=com.android.chrome"
                target="_blank"
                rel="noreferrer"
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#fff', border: '1px solid rgba(245,158,11,0.35)', color: '#92400e', fontWeight: 600, fontSize: 12, padding: '9px 10px', borderRadius: 9, textDecoration: 'none' }}
              >
                <i className="ti ti-brand-android" style={{ fontSize: 14 }} />
                Chrome Android
              </a>
              <a
                href="https://apps.apple.com/app/google-chrome/id535886823"
                target="_blank"
                rel="noreferrer"
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#fff', border: '1px solid rgba(245,158,11,0.35)', color: '#92400e', fontWeight: 600, fontSize: 12, padding: '9px 10px', borderRadius: 9, textDecoration: 'none' }}
              >
                <i className="ti ti-brand-apple" style={{ fontSize: 14 }} />
                Chrome iPhone
              </a>
            </div>
          </div>
        )}

        {lesson.id === 7 && (
          <div style={{ marginTop: 14 }}>
            <a
              href="https://adsmanager.facebook.com/adsmanager/manage/campaigns"
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                background: 'linear-gradient(135deg, #7c5cfc, #9b6dfc)', color: '#fff', fontWeight: 700, fontSize: 13,
                padding: '12px 16px', borderRadius: 11, textDecoration: 'none',
                animation: 'pulseGerenciador 1.8s ease-in-out infinite',
              }}
            >
              Abrir Gerenciador de Anuncios →
            </a>
          </div>
        )}

        <style>{'@keyframes pulseGerenciador{0%,100%{box-shadow:0 0 0 0 rgba(124,92,252,0.5)}50%{box-shadow:0 0 0 8px rgba(124,92,252,0)}}'}</style>
      </div>
    </div>
  )
}

function LessonCarousel({ block }: { block: any }) {
  const scrollRef = useRef<HTMLDivElement>(null)

  function scroll(dir: number) {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: dir * 310, behavior: 'smooth' })
  }

  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18 }}>{block.icon}</span>
          <h2 style={{ fontFamily: 'Syne, sans-serif', fontSize: 15, fontWeight: 800, margin: 0 }}>{block.title}</h2>
          <span style={{ fontSize: 11, color: 'var(--muted2)', background: 'var(--surface2)', borderRadius: 99, padding: '2px 9px' }}>{block.lessons.length} aulas</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <button
            onClick={function() { scroll(-1) }}
            aria-label="Aula anterior"
            style={{ width: 30, height: 30, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <i className="ti ti-chevron-left" />
          </button>
          <button
            onClick={function() { scroll(1) }}
            aria-label="Proxima aula"
            style={{ width: 30, height: 30, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <i className="ti ti-chevron-right" />
          </button>
        </div>
      </div>
      <div
        ref={scrollRef}
        style={{ display: 'flex', gap: 16, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 8, marginBottom: -8, scrollbarWidth: 'none' }}
      >
        {block.lessons.map(function(lesson: any) {
          return <LessonCard key={lesson.id} lesson={lesson} />
        })}
      </div>
    </div>
  )
}

function VendasConteudo() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)', padding: '32px 24px' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div style={{ fontSize: 28 }}>🚀</div>
            <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 24, fontWeight: 800, margin: 0 }}>Vendendo no Automatico</h1>
          </div>
          <p style={{ fontSize: 15.5, fontWeight: 500, color: 'var(--text)', margin: '6px 0 0', lineHeight: 1.65, background: 'rgba(91,78,248,0.08)', borderLeft: '4px solid var(--accent)', borderRadius: 12, padding: '14px 18px', maxWidth: 760 }}>
            Chegou a hora de vender o produto que você escolheu. Até aqui você já deve ter feito o cadastro na plataforma, escolhido um produto em alta (ou criado o seu próprio produto) e ter 5 criativos prontos. Agora nós vamos configurar e ativar o aplicativo que vai vender no automático para você.
          </p>
        </div>

        {/* 3 blocos de aulas em carrossel */}
        {/* Produtos fisicos oculto por enquanto (pedido do Breno, 05/12/2026) */}
        {blocks.filter(function(b) { return b.id !== 'fisicos' && b.id !== 'restricao' /* oculto a pedido do Breno */ }).map(function(block) {
          return <LessonCarousel key={block.id} block={block} />
        })}

        {/* Dica final */}
        <div style={{ marginTop: 12, background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.2)', borderRadius: 16, padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ fontSize: 28 }}>💡</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#4ade80', marginBottom: 4 }}>Dica do MCP.IA</div>
            <p style={{ fontSize: 13, color: 'var(--muted2)', margin: 0, lineHeight: 1.6 }}>
              Use a <strong style={{ color: 'var(--text)' }}>IA que gera Criativos</strong> para gerar videos prontos para anunciar e a <strong style={{ color: 'var(--text)' }}>IA que gera Site</strong> para criar sua pagina de captura. Tudo integrado!
            </p>
          </div>
        </div>

      </div>
    </div>
  )
}


// Trava: so abre depois de concluir o Passo 1 e o Passo 2 (components/TravaPassos.tsx)
export default function VendasAutoPage() {
  return <TravaPassos><VendasConteudo /></TravaPassos>
}
