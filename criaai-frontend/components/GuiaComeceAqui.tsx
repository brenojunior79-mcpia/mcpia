'use client'
import { useEffect, useState } from 'react'
import { CHAVE_COMECE_VISTO, COMECE_AQUI_TITULO } from '@/lib/acessoComeceAqui'

// Guia "Clique aqui" (ordem do Breno, 18/12/2026): enquanto a pessoa nao abrir o Comece aqui neste aparelho,
// a tela escurece, so o menu "Comece aqui" fica aceso e um balao manda clicar. Clicar fora nao faz nada (o balao balanca).
// No celular o menu fica escondido: o guia aponta primeiro o botao do menu e, com ele aberto, o "Comece aqui".
// O Sidebar marca os alvos com data-guia="comece" (item do menu) e data-guia="menu" (botao do celular).
type Caixa = { left: number; top: number; width: number; height: number }

function visivel(el: Element | null): Caixa | null {
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width < 4 || r.height < 4 || r.right <= 2 || r.left >= window.innerWidth) return null
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

export default function GuiaComeceAqui({ ativo, onAbrirMenu, onIr }: { ativo: boolean; onAbrirMenu: () => void; onIr: () => void }) {
  const [visto, setVisto] = useState(true)
  const [alvo, setAlvo] = useState<{ caixa: Caixa; tipo: 'comece' | 'menu' } | null>(null)
  const [balanco, setBalanco] = useState(0)

  useEffect(function() {
    function ler() { try { setVisto(!!localStorage.getItem(CHAVE_COMECE_VISTO)) } catch (e) { setVisto(true) } }
    ler()
    window.addEventListener('comece-aqui-visto', ler)
    return function() { window.removeEventListener('comece-aqui-visto', ler) }
  }, [])

  const mostrar = ativo && !visto
  useEffect(function() {
    if (!mostrar) { setAlvo(null); return }
    // O menu do celular desliza e a tela pode rolar: confere a posicao varias vezes por segundo
    const t = setInterval(function() {
      const comece = visivel(document.querySelector('[data-guia="comece"]'))
      const menu = visivel(document.querySelector('[data-guia="menu"]'))
      const novo = comece ? { caixa: comece, tipo: 'comece' as const } : (menu ? { caixa: menu, tipo: 'menu' as const } : null)
      setAlvo(function(a) {
        if (!a || !novo || a.tipo !== novo.tipo || Math.abs(a.caixa.left - novo.caixa.left) > 1 || Math.abs(a.caixa.top - novo.caixa.top) > 1 || Math.abs(a.caixa.width - novo.caixa.width) > 1) return novo
        return a
      })
    }, 200)
    return function() { clearInterval(t) }
  }, [mostrar])

  if (!mostrar || !alvo) return null
  const c = alvo.caixa
  const padX = 6, padY = 3
  const furo = { left: c.left - padX, top: c.top - padY, width: c.width + padX * 2, height: c.height + padY * 2 }
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024
  const largura = Math.min(300, vw - 24)
  // Balao a direita do alvo quando cabe; se nao couber (celular), embaixo
  const aDireita = furo.left + furo.width + 16 + largura <= vw - 8
  const balao = aDireita
    ? { left: furo.left + furo.width + 16, top: furo.top + furo.height / 2, transform: 'translateY(-50%)' }
    : { left: Math.max(12, Math.min(furo.left, vw - largura - 12)), top: furo.top + furo.height + 14, transform: 'none' }
  const setaEsq = Math.max(16, Math.min(furo.left + furo.width / 2 - balao.left - 9, largura - 30))

  function clicarAlvo() { if (alvo && alvo.tipo === 'menu') onAbrirMenu(); else onIr() }

  return (
    <>
      <style>{`
        @keyframes guiaPulso { 0%, 100% { box-shadow: 0 0 0 9999px rgba(10,8,30,0.68), 0 0 0 3px #fbbf24, 0 0 22px 6px rgba(251,191,36,0.55) } 50% { box-shadow: 0 0 0 9999px rgba(10,8,30,0.68), 0 0 0 5px #fbbf24, 0 0 34px 12px rgba(251,191,36,0.75) } }
        @keyframes guiaMao { 0%, 100% { transform: translateX(0) } 50% { transform: translateX(-7px) } }
        @keyframes guiaMaoCima { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
        @keyframes guiaBalanco { 0%, 100% { margin-left: 0 } 20% { margin-left: -10px } 40% { margin-left: 10px } 60% { margin-left: -6px } 80% { margin-left: 6px } }
        @keyframes guiaEntra { from { opacity: 0 } to { opacity: 1 } }
      `}</style>
      {/* Bloqueia o resto da tela */}
      <div onClick={function() { setBalanco(function(n) { return n + 1 }) }} style={{ position: 'fixed', inset: 0, zIndex: 3000, cursor: 'not-allowed', animation: 'guiaEntra .3s ease both' }} />
      {/* Furo aceso em volta do alvo (o escuro da tela e a sombra dele) */}
      <div onClick={clicarAlvo} role="button" aria-label={alvo.tipo === 'menu' ? 'Abrir o menu' : 'Abrir o Comece aqui'}
        style={{ position: 'fixed', left: furo.left, top: furo.top, width: furo.width, height: furo.height, borderRadius: 12, zIndex: 3001, cursor: 'pointer', animation: 'guiaPulso 1.6s ease-in-out infinite' }} />
      {/* Balao */}
      <div key={balanco} style={{ position: 'fixed', left: balao.left, top: balao.top, transform: balao.transform, width: largura, zIndex: 3002, animation: balanco ? 'guiaBalanco .45s ease' : 'guiaEntra .4s ease both' }}>
        <div style={{ position: 'relative', background: '#fff', color: '#1f1b3a', borderRadius: 16, padding: '14px 16px 16px', boxShadow: '0 16px 44px rgba(0,0,0,0.4)', fontFamily: 'Inter, sans-serif' }}>
          {aDireita
            ? <div style={{ position: 'absolute', left: -9, top: '50%', marginTop: -9, width: 18, height: 18, background: '#fff', transform: 'rotate(45deg)', borderRadius: 3 }} />
            : <div style={{ position: 'absolute', top: -9, left: setaEsq, width: 18, height: 18, background: '#fff', transform: 'rotate(45deg)', borderRadius: 3 }} />}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: 21, color: '#5b3df5' }}>
            <span style={{ display: 'inline-block', animation: (aDireita ? 'guiaMao' : 'guiaMaoCima') + ' 1s ease-in-out infinite' }}>{aDireita ? '👈' : '👆'}</span>
            Clique aqui
          </div>
          <div style={{ position: 'relative', fontSize: 14.5, lineHeight: 1.45, marginTop: 6 }}>
            {alvo.tipo === 'menu'
              ? <>Abra o menu e comece pela aula <b>{COMECE_AQUI_TITULO}</b>. Ela mostra como usar a plataforma.</>
              : <>Antes de tudo, assista a aula <b>{COMECE_AQUI_TITULO}</b> no menu <b>Comece aqui</b>. Ela mostra como usar a plataforma.</>}
          </div>
          <button type="button" onClick={clicarAlvo} style={{ position: 'relative', marginTop: 12, width: '100%', border: 0, borderRadius: 12, padding: '11px 14px', background: 'linear-gradient(110deg, #5b3df5, #8b6dfa)', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>
            {alvo.tipo === 'menu' ? 'Abrir o menu' : '▶ Assistir a aula agora'}
          </button>
        </div>
      </div>
    </>
  )
}
