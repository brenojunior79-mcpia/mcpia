'use client'
import React, { useEffect, useRef, useState } from 'react'
import TextoComLinks from '@/components/layout/TextoComLinks'
import { ABERTURA_ERRO } from '@/lib/chatLoginCadastro'

// Chat do Junior na tela de login: a pessoa tira a duvida sem sair da tela.
type Msg = { role: 'user' | 'assistant'; content: string }
const CHAVE = 'mcpia_chat_login'
const SAUDACAO: Msg = { role: 'assistant', content: 'A paz do Senhor! 🙏 Eu sou o Júnior. Está com dúvida para entrar ou criar sua conta? Pode me contar.' }

// sinalErro: a tela de login soma 1 a cada erro; o chat abre sozinho e pergunta se a pessoa ja comprou.
export default function ChatLoginJunior({ sinalErro = 0 }: { sinalErro?: number }) {
  const [aberto, setAberto] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([SAUDACAO])
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const fimRef = useRef<HTMLDivElement>(null)

  useEffect(function() {
    try {
      const salvo = sessionStorage.getItem(CHAVE)
      if (salvo) { const l = JSON.parse(salvo); if (Array.isArray(l) && l.length) setMsgs(l) }
    } catch (e) {}
  }, [])
  useEffect(function() {
    try { sessionStorage.setItem(CHAVE, JSON.stringify(msgs.slice(-30))) } catch (e) {}
    if (fimRef.current) fimRef.current.scrollIntoView({ block: 'end' })
  }, [msgs, aberto, enviando])

  useEffect(function() {
    if (!sinalErro) return
    setAberto(true)
    setMsgs(function(l) {
      const ult = l[l.length - 1]
      // Nao repete a pergunta se ela ja e a ultima mensagem ou se a pessoa ja esta no meio da conversa da liberacao
      if (ult && ult.role === 'assistant' && ult.content === ABERTURA_ERRO) return l
      const recentes = l.slice(-4)
      if (recentes.some(function(m) { return m.role === 'assistant' && m.content.includes('Aguarde 20 segundos') })) return l
      return l.concat([{ role: 'assistant', content: ABERTURA_ERRO }])
    })
  }, [sinalErro])

  async function enviar() {
    const t = texto.trim()
    if (!t || enviando) return
    const novas: Msg[] = msgs.concat([{ role: 'user', content: t }])
    setMsgs(novas)
    setTexto('')
    setEnviando(true)
    try {
      const r = await fetch('/api/chat/publico', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: novas.slice(-10) }),
      })
      const j = await r.json()
      const lista: string[] = j && Array.isArray(j.replies) && j.replies.length ? j.replies : [(j && j.reply) || 'Não consegui responder agora. Tente de novo.']
      if (lista.length > 1 && j.esperaMs > 0) {
        // "Aguarde 20 segundos, estou fazendo o seu cadastro..." e depois a confirmacao
        const comPrimeira = novas.concat([{ role: 'assistant', content: lista[0] }])
        setMsgs(comPrimeira)
        await new Promise(function(ok) { setTimeout(ok, Math.min(Number(j.esperaMs) || 0, 30000)) })
        setMsgs(comPrimeira.concat(lista.slice(1).map(function(c) { return { role: 'assistant' as const, content: c } })))
      } else {
        setMsgs(novas.concat(lista.map(function(c) { return { role: 'assistant' as const, content: c } })))
      }
    } catch (e) {
      setMsgs(novas.concat([{ role: 'assistant', content: 'Estou sem conexão agora. Tente de novo em instantes.' }]))
    }
    setEnviando(false)
  }

  return (
    <>
      {!aberto && (
        <button type="button" onClick={function() { setAberto(true) }} aria-label="Falar com o Júnior"
          style={{ position: 'fixed', right: 94, bottom: 31, zIndex: 999, background: '#fff', border: 'none', cursor: 'pointer', borderRadius: 14, padding: '8px 12px', boxShadow: '0 6px 20px rgba(60,50,160,0.22)', fontFamily: 'Inter, sans-serif', fontSize: 12, fontWeight: 600, lineHeight: 1.25, color: '#2b2b3a', textAlign: 'left' }}>
          <span style={{ color: '#5b4ef8' }}>Suporte online</span>
        </button>
      )}
      {!aberto && (
        <button type="button" onClick={function() { setAberto(true) }} aria-label="Abrir chat com o Júnior"
          style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 1001, width: 62, height: 62, borderRadius: '50%', border: 'none', cursor: 'pointer', background: 'linear-gradient(110deg, #4b3fe8 0%, #5b4ef8 40%, #8b6dfa 100%)', boxShadow: '0 8px 24px rgba(75,63,232,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
        </button>
      )}
      {aberto && (
        <div style={{ position: 'fixed', right: 12, bottom: 12, left: 12, maxWidth: 380, marginLeft: 'auto', height: 'min(520px, calc(100dvh - 24px))', zIndex: 1002, background: '#fff', borderRadius: 18, boxShadow: '0 12px 40px rgba(30,20,100,0.35)', display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: 'Inter, sans-serif' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'linear-gradient(110deg, #4b3fe8, #8b6dfa)', color: '#fff' }}>
            <img src="/avatar-junior/junior.jpg" alt="Júnior" width={34} height={34} style={{ borderRadius: '50%', objectFit: 'cover' }} />
            <div style={{ flex: 1, lineHeight: 1.2 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Júnior</div>
              <div style={{ fontSize: 11, opacity: 0.9 }}>Assistente da Mentoria</div>
            </div>
            <button type="button" onClick={function() { setAberto(false) }} aria-label="Fechar chat" style={{ background: 'none', border: 'none', color: '#fff', fontSize: 24, lineHeight: 1, cursor: 'pointer', padding: 4 }}>×</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 12, background: '#f4f3fb', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {msgs.map(function(m, i) {
              const eu = m.role === 'user'
              return (
                <div key={i} style={{ alignSelf: eu ? 'flex-end' : 'flex-start', maxWidth: '84%', padding: '8px 11px', borderRadius: 14, fontSize: 14, lineHeight: 1.35, whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: eu ? '#5b4ef8' : '#fff', color: eu ? '#fff' : '#2b2b3a', boxShadow: eu ? 'none' : '0 1px 3px rgba(0,0,0,0.08)' }}>
                  {eu ? m.content : <TextoComLinks texto={m.content} />}
                </div>
              )
            })}
            {enviando && <div style={{ alignSelf: 'flex-start', padding: '8px 11px', borderRadius: 14, background: '#fff', color: '#888', fontSize: 14 }}>Júnior está digitando...</div>}
            <div ref={fimRef} />
          </div>
          <form onSubmit={function(e) { e.preventDefault(); enviar() }} style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid #eee', background: '#fff' }}>
            <input value={texto} onChange={function(e) { setTexto(e.target.value) }} placeholder="Escreva sua dúvida..." maxLength={500}
              style={{ flex: 1, minWidth: 0, fontSize: 16, padding: '10px 12px', borderRadius: 12, border: '1px solid #ddd', outline: 'none', fontFamily: 'inherit' }} />
            <button type="submit" disabled={enviando || !texto.trim()} style={{ border: 'none', borderRadius: 12, padding: '0 16px', background: '#5b4ef8', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', opacity: enviando || !texto.trim() ? 0.5 : 1 }}>Enviar</button>
          </form>
        </div>
      )}
    </>
  )
}
