'use client'
// Barrinha entre a lista de conversas e a conversa (Atendimento, so no computador): arrasta para escolher a largura da lista.
// Dois cliques voltam ao tamanho normal; com o teclado, setas para os lados. O tamanho fica guardado neste navegador.
// Pedido do Breno, 26/12/2026. O visual e os limites para telas pequenas ficam no CSS da pagina (.at-list e .at-puxa).
import { useCallback, useRef } from 'react'

const CHAVE = 'mcpia_at_largura'
const MIN_LISTA = 340
const MIN_CONVERSA = 480

export default function BarraLargura() {
  const barra = useRef<HTMLDivElement | null>(null)
  const inicio = useRef<{ x: number; largura: number; mexeu: boolean } | null>(null)

  const quadro = function(): HTMLElement | null { return barra.current ? barra.current.parentElement : null }
  const larguraAtual = function(): number {
    const lista = barra.current ? barra.current.previousElementSibling : null
    return lista ? Math.round(lista.getBoundingClientRect().width) : MIN_LISTA
  }
  const mudar = function(px: number) {
    const q = quadro()
    if (!q) return
    const maximo = Math.max(MIN_LISTA, q.getBoundingClientRect().width - MIN_CONVERSA)
    q.style.setProperty('--at-larg', Math.round(Math.min(maximo, Math.max(MIN_LISTA, px))) + 'px')
  }
  const guardar = function() { try { localStorage.setItem(CHAVE, String(larguraAtual())) } catch (e) {} }
  const normal = function() {
    const q = quadro()
    if (q) q.style.removeProperty('--at-larg')
    try { localStorage.removeItem(CHAVE) } catch (e) {}
  }
  const soltar = function() {
    const i = inicio.current
    inicio.current = null
    if (barra.current) barra.current.classList.remove('on')
    document.body.style.removeProperty('user-select')
    document.body.style.removeProperty('cursor')
    if (i && i.mexeu) guardar()
  }

  // Ja nasce na largura guardada
  const ligar = useCallback(function(el: HTMLDivElement | null) {
    barra.current = el
    if (!el || !el.parentElement) return
    try {
      const n = Number(localStorage.getItem(CHAVE))
      if (n >= MIN_LISTA && n < 4000) el.parentElement.style.setProperty('--at-larg', Math.round(n) + 'px')
    } catch (e) {}
  }, [])

  return (
    <div ref={ligar} className="at-puxa" role="separator" aria-orientation="vertical" aria-label="Largura da lista de conversas" tabIndex={0}
      title="Arraste para aumentar ou diminuir. Dois cliques: tamanho normal."
      onPointerDown={function(e) {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        inicio.current = { x: e.clientX, largura: larguraAtual(), mexeu: false }
        e.currentTarget.classList.add('on')
        document.body.style.setProperty('user-select', 'none')
        document.body.style.setProperty('cursor', 'col-resize')
      }}
      onPointerMove={function(e) {
        const i = inicio.current
        if (!i) return
        if (!i.mexeu && Math.abs(e.clientX - i.x) < 3) return
        i.mexeu = true
        mudar(i.largura + e.clientX - i.x)
      }}
      onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={function() { if (inicio.current) soltar() }}
      onDoubleClick={normal}
      onKeyDown={function(e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        mudar(larguraAtual() + (e.key === 'ArrowRight' ? 20 : -20))
        guardar()
      }}>
      <span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18" /></svg></span>
    </div>
  )
}
