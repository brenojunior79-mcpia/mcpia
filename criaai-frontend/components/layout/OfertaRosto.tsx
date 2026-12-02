'use client'
// Depois de entrar com a senha, no celular, pergunta se a pessoa quer entrar com o rosto (ou digital) da proxima vez.
import { useEffect, useState } from 'react'
import { startRegistration } from '@simplewebauthn/browser'

const CHAVE_ROSTO = 'mcpia_rosto_ok'
const CHAVE_NAO = 'mcpia_rosto_nao'

export default function OfertaRosto() {
  const [aberto, setAberto] = useState(false)
  const [estado, setEstado] = useState<'' | 'esperando' | 'pronto' | 'erro'>('')

  useEffect(function() {
    let vivo = true
    try {
      if (localStorage.getItem(CHAVE_ROSTO)) return
      const nao = Number(localStorage.getItem(CHAVE_NAO) || 0)
      if (nao && Date.now() - nao < 30 * 86400000) return
    } catch (e) { return }
    if (!window.PublicKeyCredential || !window.matchMedia('(pointer: coarse)').matches) return
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(function(ok) {
      if (ok && vivo) setTimeout(function() { if (vivo) setAberto(true) }, 2500)
    }).catch(function() {})
    return function() { vivo = false }
  }, [])

  function agoraNao() {
    try { localStorage.setItem(CHAVE_NAO, String(Date.now())) } catch (e) {}
    setAberto(false)
  }

  function concluir() {
    try { localStorage.setItem(CHAVE_ROSTO, '1') } catch (e) {}
    setEstado('pronto')
    setTimeout(function() { setAberto(false) }, 2200)
  }

  async function ativar() {
    setEstado('esperando')
    try {
      const resp = await fetch('/api/passkey/registro')
      if (!resp.ok) throw new Error('opcoes')
      const opcoes = await resp.json()
      const resposta = await startRegistration({ optionsJSON: opcoes })
      const r = await fetch('/api/passkey/registro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(resposta) })
      if (!r.ok) throw new Error('salvar')
      concluir()
    } catch (e: any) {
      // Este celular ja estava cadastrado
      if (e && e.name === 'InvalidStateError') { concluir(); return }
      setEstado('erro')
    }
  }

  if (!aberto) return null
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9998, background: 'rgba(0,0,0,.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: 420, background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 18, padding: '22px 20px 16px', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,.35)' }}>
        <div style={{ fontSize: 42, color: 'var(--accent)' }}><i className={'ti ' + (estado === 'pronto' ? 'ti-circle-check' : 'ti-face-id')} /></div>
        {estado === 'pronto' ? (
          <h3 style={{ fontFamily: 'Syne, sans-serif', margin: '8px 0 4px', fontSize: 20 }}>Pronto! Da próxima vez é só usar o rosto.</h3>
        ) : (
          <>
            <h3 style={{ fontFamily: 'Syne, sans-serif', margin: '8px 0 6px', fontSize: 20 }}>Quer entrar com o rosto da próxima vez?</h3>
            <p style={{ margin: '0 0 14px', fontSize: 14.5, color: 'var(--muted2)', lineHeight: 1.45 }}>Sem digitar e-mail e senha. Funciona com o rosto ou com a digital, igual ao aplicativo do banco. Seu rosto fica só no seu celular.</p>
            {estado === 'erro' && <p style={{ margin: '0 0 10px', fontSize: 13.5, color: '#ef4444' }}>Não deu certo agora. Tente de novo.</p>}
            <button onClick={ativar} disabled={estado === 'esperando'} style={{ width: '100%', padding: '14px 16px', borderRadius: 12, border: 0, background: 'var(--accent)', color: '#fff', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>{estado === 'esperando' ? 'Aguarde...' : 'Sim, quero'}</button>
            <button onClick={agoraNao} style={{ marginTop: 6, width: '100%', padding: 10, border: 0, background: 'none', color: 'var(--muted2)', fontSize: 13.5, cursor: 'pointer' }}>Agora não</button>
          </>
        )}
      </div>
    </div>
  )
}
