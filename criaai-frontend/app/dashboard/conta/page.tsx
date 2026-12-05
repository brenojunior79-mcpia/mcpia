'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-browser'

const cartao: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 20, boxShadow: 'var(--shadow-sm)' }
const titulo: React.CSSProperties = { fontFamily: 'Inter, sans-serif', fontSize: 17, fontWeight: 700, letterSpacing: '-0.01em', margin: '0 0 14px' }
const campo: React.CSSProperties = { width: '100%', padding: '11px 13px', borderRadius: 10, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 14, boxSizing: 'border-box' }
const botao: React.CSSProperties = { cursor: 'pointer', border: 0, borderRadius: 10, padding: '11px 18px', fontWeight: 800, fontSize: 14, background: 'var(--accent)', color: '#fff' }

function Barra({ usados, limite }: { usados: number; limite: number }) {
  const pct = limite > 0 ? Math.min(100, Math.round((usados / limite) * 100)) : 0
  return (
    <div style={{ height: 8, borderRadius: 99, background: 'var(--surface3)', overflow: 'hidden', marginTop: 6 }}>
      <div style={{ width: pct + '%', height: '100%', background: 'var(--accent)' }} />
    </div>
  )
}

export default function ContaPage() {
  const supabase = createClient()
  const [perfil, setPerfil] = useState<any>(null)
  const [email, setEmail] = useState('')
  const [compras, setCompras] = useState<any[] | null>(null)
  const [nova, setNova] = useState('')
  const [confirma, setConfirma] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erroCompras, setErroCompras] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  useEffect(function() {
    supabase.auth.getUser().then(function(r) {
      const u = r.data.user
      if (!u) return
      setEmail(u.email || '')
      supabase.from('profiles').select('*, plans(name, credits_videos, credits_ebooks, is_unlimited)').eq('id', u.id).single().then(function(p) { setPerfil(p.data) })
    })
    ;(async function(): Promise<any> { for (let i = 0; i < 3; i++) { if (i) await new Promise(function(ok) { setTimeout(ok, 1500) }); const r = await fetch('/api/conta/compras').catch(function() { return null }); if (r && r.ok) return r.json() } throw new Error('falhou') })().then(function(j: any) { setCompras(j.compras || []) }).catch(function() { setErroCompras(true); setCompras([]) })
  }, [])

  async function trocarSenha() {
    setMsg(null)
    if (nova.length < 6) { setMsg({ ok: false, texto: 'A senha precisa ter pelo menos 6 caracteres.' }); return }
    if (nova !== confirma) { setMsg({ ok: false, texto: 'As duas senhas não são iguais.' }); return }
    setSalvando(true)
    const r = await supabase.auth.updateUser({ password: nova }).catch(function() { return { error: true } as any }).finally(function() { setSalvando(false) })
    if (r.error) { setMsg({ ok: false, texto: 'Não foi possível trocar a senha. Saia e entre de novo e tente outra vez.' }); return }
    setNova(''); setConfirma('')
    setMsg({ ok: true, texto: 'Senha alterada com sucesso!' })
  }

  const [envioMsg, setEnvioMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  async function esqueciSenha() {
    if (!email) return
    setEnvioMsg(null); setEnviando(true)
    const r = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/auth/callback?type=recovery' }).catch(function() { return { error: true } as any }).finally(function() { setEnviando(false) })
    if (r.error) { setEnvioMsg({ ok: false, texto: 'Não foi possível enviar agora. Espere 1 minuto e tente de novo.' }); return }
    setEnvioMsg({ ok: true, texto: 'Pronto! Enviamos um link para ' + email + '. Abra seu e-mail (veja também o Spam) e clique no link para criar uma senha nova.' })
  }

  async function sair() {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  const plano = perfil?.plans
  const ilimitado = !!plano?.is_unlimited
  const videosLimite = (plano?.credits_videos || 0) + (perfil?.credits_videos_extra || 0)
  const videosUsados = perfil?.credits_videos_used || 0
  const ebooksLimite = (plano?.credits_ebooks || 0) + (perfil?.credits_ebooks_extra || 0)
  const ebooksUsados = perfil?.credits_ebooks_used || 0
  const criadoEm = perfil?.created_at ? new Date(perfil.created_at) : null
  const novoAluno = !perfil?.is_admin && !!criadoEm && (Date.now() - criadoEm.getTime()) < 7 * 24 * 60 * 60 * 1000
  const temPlano = perfil?.subscription_status === 'active' || perfil?.subscription_status === 'trialing'
  const esconderPlanos = novoAluno && !temPlano

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <div style={{ padding: '20px 32px', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
        <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 18, fontWeight: 700 }}>Minha conta</div>
        <div style={{ fontSize: 13, color: 'var(--muted2)', marginTop: 2 }}>{esconderPlanos ? 'Seu perfil, suas compras e sua senha' : 'Seu perfil, plano, créditos, compras e senha'}</div>
      </div>

      <div style={{ padding: '28px 32px', maxWidth: 760, width: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={cartao}>
          <h2 style={titulo}>👤 Meu perfil</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {perfil?.avatar_url
              ? <img src={perfil.avatar_url} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: '2px solid var(--border)' }} />
              : <div style={{ width: 64, height: 64, borderRadius: '50%', flexShrink: 0, background: 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 800 }}>{((perfil?.full_name || '').trim().charAt(0) || 'A').toUpperCase()}</div>}
            <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{(perfil?.full_name || '').trim() || 'Aluno'}</div>
            <div style={{ fontSize: 13.5, color: 'var(--muted2)', marginTop: 2, wordBreak: 'break-all' }}>{email}</div>
            {criadoEm && <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 6 }}>Na plataforma desde {criadoEm.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</div>}
            </div>
          </div>
        </div>

        {perfil && !esconderPlanos && (
          <div style={cartao}>
            <h2 style={titulo}>🤖 Planos de IA</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 14, marginBottom: 14 }}>
              <span>Seu plano: <b>{temPlano ? (plano?.name || 'Starter') : 'Nenhum plano ativo'}</b></span>
              <span style={{ fontSize: 12, fontWeight: 800, padding: '3px 10px', borderRadius: 99, background: temPlano ? 'rgba(34,197,94,.14)' : 'var(--surface3)', color: temPlano ? 'var(--green)' : 'var(--muted2)' }}>{temPlano ? '● Ativo' : '● Inativo'}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
              <div>
                <div style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between' }}><span>Créditos de criativo</span><b>{ilimitado ? '∞' : Math.max(0, videosLimite - videosUsados) + ' restantes'}</b></div>
                {!ilimitado && <Barra usados={videosUsados} limite={videosLimite} />}
                {!ilimitado && <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 4 }}>{videosUsados} usados de {videosLimite}</div>}
              </div>
              <div>
                <div style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between' }}><span>Créditos de ebook</span><b>{ilimitado ? '∞' : Math.max(0, ebooksLimite - ebooksUsados) + ' restantes'}</b></div>
                {!ilimitado && <Barra usados={ebooksUsados} limite={ebooksLimite} />}
                {!ilimitado && <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 4 }}>{ebooksUsados} usados de {ebooksLimite}</div>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
              <Link href="/dashboard/planos" style={{ ...botao, textDecoration: 'none', display: 'inline-block' }}>Ver planos</Link>
              <Link href="/dashboard/creditos" style={{ ...botao, textDecoration: 'none', display: 'inline-block', background: 'var(--surface2)', color: 'var(--text)', border: '1px solid var(--border2)' }}>Comprar créditos</Link>
            </div>
          </div>
        )}

        <div style={cartao}>
          <h2 style={titulo}>🛒 Minhas compras</h2>
          {compras === null && <div style={{ fontSize: 13.5, color: 'var(--muted2)' }}>Carregando...</div>}
          {compras !== null && compras.length === 0 && <div style={{ fontSize: 13.5, color: 'var(--muted2)' }}>{erroCompras ? 'Não foi possível carregar suas compras agora. Atualize a página.' : 'Não encontramos compras com o e-mail ' + email + '.'}</div>}
          {compras !== null && compras.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {compras.map(function(c, i) {
                return (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: 'var(--surface2)', borderRadius: 14, padding: '12px 14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                      <img src={c.nome === 'Estrutura Express' ? '/express/logo-express-icone.png' : '/icon-192.png'} alt="" style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover', flexShrink: 0, background: c.nome === 'Estrutura Express' ? 'linear-gradient(135deg,#2a1b05,#5a3208)' : '#0b0d2a', padding: c.nome === 'Estrutura Express' ? 6 : 0, boxSizing: 'border-box' }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em' }}>{c.nome}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 2 }}>{c.data ? new Date(c.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}</div>
                    </div>
                    </div>
                    <div style={{ textAlign: 'right', whiteSpace: 'nowrap', flexShrink: 0 }}>
                      {c.valor !== null && <div style={{ fontSize: 14, fontWeight: 800 }}>{Number(c.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</div>}
                      <span style={{ fontSize: 11.5, fontWeight: 800, color: c.reembolsada ? 'var(--red)' : 'var(--green)' }}>{c.reembolsada ? 'Reembolsada' : 'Pago'}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 12 }}>Compras feitas com o e-mail <b>{email}</b></div>
        </div>

        <div style={cartao}>
          <h2 style={titulo}>💬 Precisa de ajuda?</h2>
          <div style={{ fontSize: 13.5, color: 'var(--muted2)', marginBottom: 12 }}>Dúvida com pagamento, acesso ou compra? Fale com o suporte pelo WhatsApp.</div>
          <a href="https://wa.me/553791348869?text=Ol%C3%A1!%20Preciso%20de%20ajuda%20com%20o%20pagamento." target="_blank" rel="noopener noreferrer" style={{ ...botao, background: '#25D366', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}><i className="ti ti-brand-whatsapp" /> Ajuda com pagamento</a>
        </div>

        <div style={cartao}>
          <h2 style={titulo}>🔒 Trocar senha</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 380 }}>
            <input type="password" placeholder="Nova senha" value={nova} onChange={function(e) { setNova(e.target.value) }} autoComplete="new-password" style={campo} />
            <input type="password" placeholder="Repita a nova senha" value={confirma} onChange={function(e) { setConfirma(e.target.value) }} autoComplete="new-password" style={campo} />
            <div><button onClick={trocarSenha} disabled={salvando || !nova} style={{ ...botao, opacity: salvando || !nova ? 0.6 : 1 }}>{salvando ? 'Salvando...' : 'Salvar nova senha'}</button></div>
            {msg && <div style={{ fontSize: 13, fontWeight: 600, color: msg.ok ? 'var(--green)' : 'var(--red)' }}>{msg.texto}</div>}
          </div>
          <div style={{ borderTop: '1px solid var(--border)', marginTop: 18, paddingTop: 16, maxWidth: 380 }}>
            <div style={{ fontSize: 13.5, color: 'var(--muted2)', marginBottom: 10 }}>Esqueceu sua senha? Mandamos um link para o seu e-mail para você criar uma nova.</div>
            <button onClick={esqueciSenha} disabled={enviando || !email} style={{ ...botao, background: 'transparent', color: 'var(--accent)', border: '1px solid var(--accent)', opacity: enviando ? 0.6 : 1 }}>{enviando ? 'Enviando...' : 'Esqueci minha senha'}</button>
            {envioMsg && <div style={{ fontSize: 13, fontWeight: 600, marginTop: 10, color: envioMsg.ok ? 'var(--green)' : 'var(--red)' }}>{envioMsg.texto}</div>}
          </div>
        </div>

        <div>
          <button onClick={sair} style={{ ...botao, background: 'transparent', color: 'var(--red)', border: '1px solid var(--border2)' }}><i className="ti ti-logout" /> Sair da conta</button>
        </div>
      </div>
    </div>
  )
}
