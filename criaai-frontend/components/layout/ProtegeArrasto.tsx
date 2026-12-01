'use client'
import { useEffect } from 'react'

// Janelas que fecham ao clicar no fundo escuro: se a pessoa aperta o botao do mouse DENTRO da janela
// (ex.: selecionando texto num campo), arrasta e solta FORA, o navegador conta um "clique" no fundo e a janela fechava.
// Aqui esse clique de arrasto e ignorado no site inteiro. Clique normal continua igual.
export default function ProtegeArrasto() {
  useEffect(function() {
    let inicio: { alvo: EventTarget | null; x: number; y: number } | null = null
    function desce(e: MouseEvent) { inicio = { alvo: e.target, x: e.clientX, y: e.clientY } }
    function clique(e: MouseEvent) {
      const i = inicio
      inicio = null
      if (!i || !i.alvo || i.alvo === e.target) return
      const alvo = e.target as Node | null
      const moveu = Math.abs(e.clientX - i.x) + Math.abs(e.clientY - i.y) > 8
      // O clique caiu num elemento "por fora" de onde o botao foi apertado (o fundo da janela, por exemplo)
      if (moveu && alvo && alvo !== i.alvo && (alvo as any).contains && (alvo as any).contains(i.alvo as Node)) {
        e.stopPropagation()
        e.preventDefault()
      }
    }
    document.addEventListener('mousedown', desce, true)
    document.addEventListener('click', clique, true)
    return function() {
      document.removeEventListener('mousedown', desce, true)
      document.removeEventListener('click', clique, true)
    }
  }, [])
  return null
}
