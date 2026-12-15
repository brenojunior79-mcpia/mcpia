'use client'
import { useState, useEffect } from 'react'
import PlayerVimeo from '@/components/PlayerVimeo'

const platforms = [
  {
    id: 'cakto',
    name: 'Cakto',
    description: 'Plataforma brasileira de produtos digitais. Crie sua conta gratuitamente e comece a vender ou se afiliar a produtos com alta conversao.',
    logoUrl: 'https://www.google.com/s2/favicons?domain=cakto.com.br&sz=128',
    logoFallback: 'C',
    logoBg: '#22c55e',
    color: '#22c55e',
    colorBg: 'rgba(34,197,94,0.08)',
    colorBorder: 'rgba(34,197,94,0.2)',
    registerUrl: 'https://app.cakto.com.br/auth/register/',
    loginUrl: 'https://sso.cakto.com.br/accounts/login/?next=https%3A%2F%2Fapp.cakto.com.br%2Fdashboard%2Fhome%2F',
    androidUrl: 'https://play.google.com/store/apps/details?id=br.com.cakto',
    iosUrl: 'https://apps.apple.com/br/app/cakto/id6470703573',
    features: ['Pagamentos via Pix, cartao e boleto', 'Painel de afiliados completo', 'Checkout de alta conversao', 'Suporte brasileiro'],
    badge: 'Parceira oficial',
    videoId: '1141473630',
  },
  {
    id: 'kiwify',
    name: 'Kiwify',
    description: 'Uma das maiores plataformas de infoprodutos do Brasil. Centenas de produtos para afiliar com comissoes atrativas.',
    logoUrl: 'https://www.google.com/s2/favicons?domain=kiwify.com.br&sz=128',
    logoFallback: 'K',
    logoBg: '#16a34a',
    color: '#16a34a',
    colorBg: 'rgba(22,163,74,0.08)',
    colorBorder: 'rgba(22,163,74,0.2)',
    registerUrl: 'https://dashboard.kiwify.com.br/signup',
    loginUrl: 'https://dashboard.kiwify.com.br/login',
    androidUrl: 'https://play.google.com/store/apps/details?id=app.mobile.kiwify',
    iosUrl: 'https://apps.apple.com/us/app/kiwify/id1533272574',
    features: ['Marketplace com milhares de produtos', 'Comissoes de ate 80%', 'Pagamento rapido', 'Relatorios detalhados'],
    badge: 'Mais produtos',
    videoId: '1133465792',
  },
  {
    id: 'kaiross',
    name: 'Kaiross',
    description: 'Plataforma de produtos fisicos com entrega gerenciada. Venda, acompanhe pedidos e receba pagamentos em um so lugar.',
    logoUrl: 'https://app.kaiross.com.br/_next/image?url=%2FLOGO-MENU.png&w=256&q=75',
    logoFallback: 'K',
    logoBg: '#f97316',
    color: '#f97316',
    colorBg: 'rgba(249,115,22,0.08)',
    colorBorder: 'rgba(249,115,22,0.2)',
    registerUrl: 'https://app.kaiross.com.br/signup',
    loginUrl: 'https://app.kaiross.com.br/login',
    features: ['Produtos fisicos com entrega gerenciada', 'Pagamentos integrados', 'Acompanhamento de pedidos', 'Painel de vendas'],
    badge: 'Produtos Fisicos',
    videoId: '1232189621',
  },
]

function PlatformLogo({ logoUrl, fallback, bg }: { logoUrl: string; fallback: string; bg: string }) {
  return (
    <div style={{ width: 56, height: 56, background: bg + '22', border: '1.5px solid ' + bg + '44', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0, position: 'relative' }}>
      <img loading="lazy" decoding="async"
        src={logoUrl}
        alt=""
        width={34}
        height={34}
        style={{ objectFit: 'contain', position: 'absolute' }}
        onError={function(e: any) {
          e.target.style.display = 'none'
          const next = e.target.nextElementSibling as HTMLElement
          if (next) next.style.display = 'flex'
        }}
      />
      <div style={{ width: 34, height: 34, background: bg, borderRadius: 8, display: 'none', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 800, color: '#fff', fontFamily: 'Syne, sans-serif', position: 'absolute' }}>
        {fallback}
      </div>
    </div>
  )
}

function VideoLesson({ videoId, title, color }: { videoId: string; title: string; color: string }) {
  const [playing, setPlaying] = useState(false)
  const [thumb, setThumb] = useState<string | null>(null)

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
      <PlayerVimeo videoId={videoId} title={title} radius={14} />
    )
  }

  return (
    <div
      onClick={function() { setPlaying(true) }}
      role="button"
      aria-label={'Assistir: ' + title}
      style={{
        position: 'relative', width: '100%', paddingBottom: '56.25%', height: 0, borderRadius: 14,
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
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)', transition: 'transform 0.15s',
        }}>
          <div style={{ width: 0, height: 0, marginLeft: 3, borderTop: '10px solid transparent', borderBottom: '10px solid transparent', borderLeft: '16px solid ' + color }} />
        </div>
      </div>

      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <i className="ti ti-player-play" style={{ color: '#fff', fontSize: 14, opacity: 0.85 }} />
        <span style={{ color: '#fff', fontSize: 13, fontWeight: 700, textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}>{title}</span>
      </div>
    </div>
  )
}

function PlatformCard({ p }: { p: typeof platforms[number] }) {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 18, overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>

      <div style={{ padding: '22px 26px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <PlatformLogo logoUrl={p.logoUrl} fallback={p.logoFallback} bg={p.logoBg} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <span style={{ fontFamily: 'Syne, sans-serif', fontSize: 20, fontWeight: 800 }}>{p.name}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#fff', background: p.color, borderRadius: 99, padding: '3px 10px' }}>{p.badge}</span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--muted2)', margin: 0, maxWidth: 480, lineHeight: 1.5 }}>{p.description}</p>
          </div>
        </div>
      </div>

      <div style={{ padding: '18px 26px', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <a href={p.loginUrl} target="_blank" rel="noreferrer" style={{ width: '100%', boxSizing: 'border-box', textAlign: 'center', background: 'var(--surface2)', border: '1.5px solid ' + p.color, color: 'var(--text)', fontWeight: 600, fontSize: 14, padding: '12px 18px', borderRadius: 10, textDecoration: 'none' }}>
          Entrar
        </a>
        <a href={p.registerUrl} target="_blank" rel="noreferrer" style={{ width: '100%', boxSizing: 'border-box', textAlign: 'center', background: 'linear-gradient(135deg,' + p.color + ',' + p.color + 'cc)', color: '#fff', fontWeight: 700, fontSize: 14, padding: '12px 18px', borderRadius: 10, textDecoration: 'none', boxShadow: '0 4px 12px ' + p.color + '33' }}>
          ✨ Criar conta grátis
        </a>
        {p.androidUrl && (
          <a href={p.androidUrl} target="_blank" rel="noreferrer" style={{ width: '100%', boxSizing: 'border-box', background: 'var(--surface2)', border: '1.5px solid ' + p.color, color: 'var(--text)', fontWeight: 600, fontSize: 14, padding: '12px 18px', borderRadius: 10, textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <i className="ti ti-brand-android" style={{ fontSize: 16, color: '#3ddc84' }} />
            App Android
          </a>
        )}
        {p.iosUrl && (
          <a href={p.iosUrl} target="_blank" rel="noreferrer" style={{ width: '100%', boxSizing: 'border-box', background: 'var(--surface2)', border: '1.5px solid ' + p.color, color: 'var(--text)', fontWeight: 600, fontSize: 14, padding: '12px 18px', borderRadius: 10, textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <i className="ti ti-brand-apple" style={{ fontSize: 16 }} />
            App iPhone
          </a>
        )}
        {!p.androidUrl && !p.iosUrl && (
          <span style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#f59e0b', fontWeight: 600, fontSize: 13, padding: '12px 18px', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <i className="ti ti-clock" style={{ fontSize: 15 }} />
            App em breve
          </span>
        )}
      </div>

      {p.videoId && (
        <div style={{ padding: '20px 26px 22px' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted2)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
            Aula: Cadastrando na {p.name}
          </div>
          <VideoLesson videoId={p.videoId} title={'Cadastrando na ' + p.name} color={p.color} />
        </div>
      )}
    </div>
  )
}

export default function PlataformasPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)', padding: '32px 24px', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div style={{ fontSize: 28 }}>🌐</div>
            <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 24, fontWeight: 800, margin: 0 }}>Plataformas Parceiras</h1>
          </div>
          <p style={{ fontSize: 15.5, fontWeight: 500, color: 'var(--text)', margin: '6px 0 0', lineHeight: 1.65, background: 'rgba(91,78,248,0.08)', borderLeft: '4px solid var(--accent)', borderRadius: 12, padding: '14px 18px', maxWidth: 760 }}>
            Aqui estão plataformas seguras que vão te dar produtos para você vender. São plataformas confiáveis, e nós estamos aqui para te ensinar a usar cada uma delas.
          </p>
        </div>

        {/* Banner */}
        <div style={{ background: 'linear-gradient(135deg,rgba(91,78,248,0.1),rgba(91,78,248,0.04))', border: '1px solid rgba(91,78,248,0.2)', borderRadius: 16, padding: '18px 22px', marginBottom: 28, display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ fontSize: 28, flexShrink: 0 }}>📋</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--accent2)', marginBottom: 4 }}>Como comecar?</div>
            <p style={{ fontSize: 13, color: 'var(--muted2)', margin: 0, lineHeight: 1.6 }}>
              1. Crie sua conta gratuita na Cakto e na Kiwify · 2. Volte aqui e abra o menu Produtos em Alta · 3. Escolha o produto e toque em “Quero me afiliar” · 4. Junte os seus criativos e comece a vender!
            </p>
          </div>
        </div>

        {/* Cards */}
        {/* Cakto e Kiwify lado a lado. Kaiross (produtos fisicos) oculta por enquanto (pedido do Breno, 05/12/2026) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20, alignItems: 'start' }}>
          {platforms.filter(function(p) { return p.id !== 'kaiross' }).map(function(p) {
            return <PlatformCard key={p.id} p={p} />
          })}
        </div>

        <div style={{ marginTop: 24, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '18px 22px', display: 'flex', alignItems: 'center', gap: 14, boxShadow: 'var(--shadow-sm)' }}>
          <div style={{ fontSize: 28 }}>💡</div>
          <p style={{ fontSize: 13, color: 'var(--muted2)', margin: 0, lineHeight: 1.6 }}>
            Crie suas contas nas 2 plataformas para ter acesso ao maior numero de produtos e maximizar seus ganhos como afiliado!
          </p>
        </div>

      </div>
    </div>
  )
}
