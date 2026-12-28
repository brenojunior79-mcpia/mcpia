'use client'
import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react'

// Campo de escrever que cresce junto com o texto, para a pessoa ver tudo antes de enviar (pedido do Breno, 28/12/2026).
// Ele so para de crescer quando a conversa em cima ja esta quase toda coberta: ai aparece a barrinha de rolagem.
// `painel` e o quadro da conversa inteira e `lista` e a parte das mensagens dentro dele (seletores CSS).
const SOBRA_CONVERSA = 64 // quanto da conversa continua aparecendo com o campo no tamanho maximo
const SOBRA_TECLADO = 130 // espaco do botao Enviar e das bordas quando o teclado do celular esta aberto

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value'> & { value: string; painel: string; lista: string }

export default function CampoQueCresce({ painel, lista, ...props }: Props) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const ajustarRef = useRef<() => void>(function() {})

  ajustarRef.current = function() {
    const campo = ref.current
    if (!campo) return
    const quadro = campo.closest(painel)
    const msgs = quadro ? quadro.querySelector(lista) as HTMLElement | null : null
    const rolagemCampo = campo.scrollTop
    const ateOFim = msgs ? msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight : 0

    campo.style.overflowY = 'hidden'
    campo.style.height = 'auto'
    const minimo = campo.offsetHeight
    const inteiro = campo.scrollHeight + (campo.offsetHeight - campo.clientHeight)
    let maximo = msgs ? minimo + msgs.offsetHeight - SOBRA_CONVERSA : inteiro
    const visivel = window.visualViewport
    if (visivel) maximo = Math.min(maximo, visivel.height * visivel.scale - SOBRA_TECLADO)
    maximo = Math.max(minimo, Math.floor(maximo))

    campo.style.height = Math.min(inteiro, maximo) + 'px'
    campo.style.overflowY = inteiro > maximo ? 'auto' : 'hidden'
    campo.scrollTop = rolagemCampo
    // A conversa sobe junto com o campo: a ultima mensagem nao fica escondida atras dele
    if (msgs) msgs.scrollTop = msgs.scrollHeight - msgs.clientHeight - ateOFim
  }

  useLayoutEffect(function() { ajustarRef.current() }, [props.value])

  // Mudou o espaco (janela, teclado do celular, lista de respostas rapidas aberta, barrinha arrastada): mede de novo
  useLayoutEffect(function() {
    const campo = ref.current
    if (!campo) return
    let quadroAnim = 0
    const medir = function() { cancelAnimationFrame(quadroAnim); quadroAnim = requestAnimationFrame(function() { ajustarRef.current() }) }
    const quadro = campo.closest(painel)
    const msgs = quadro ? quadro.querySelector(lista) : null
    const olho = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    if (olho && msgs) olho.observe(msgs)
    const visivel = window.visualViewport
    if (visivel) visivel.addEventListener('resize', medir)
    window.addEventListener('resize', medir)
    return function() {
      cancelAnimationFrame(quadroAnim)
      if (olho) olho.disconnect()
      if (visivel) visivel.removeEventListener('resize', medir)
      window.removeEventListener('resize', medir)
    }
  }, [painel, lista])

  return <textarea {...props} ref={ref} />
}
