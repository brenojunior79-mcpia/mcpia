'use client'
import { useEffect, useRef, useState } from 'react'
import TextoComLinks from '@/components/layout/TextoComLinks'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import { legendaAnexo } from '@/lib/chatAnexo'
import { comLinks, iniciarChat, mesmaMensagem } from '@/lib/chatSuporte'
import AnexoChat from '@/components/AnexoChat'

// Botao do Junior no cantinho de todas as telas: "Esta com duvidas? Fale conosco".
// Abre um chat pequeno com o mesmo Junior (e o mesmo historico) do menu Assistente IA.
interface Msg { id?: string; role: 'user' | 'assistant'; content: string; imageUrl?: string; human?: boolean; hora?: string; arquivoPath?: string; arquivoUrl?: string }
const STORAGE_KEY = 'mcpia_chat_history'
const ESCONDER_EM = ['/dashboard/chat', '/dashboard/atendimento', '/dashboard/admin/conversas']

function boasVindas(nome: string): Msg {
  return { role: 'assistant', content: 'A paz do Senhor' + (nome ? ', ' + nome : '') + '!\n\nEu sou o Junior, assistente da Mentoria Cristao Prospero.\n\nVou te ajudar agora!' }
}

export default function JuniorFlutuante() {
  const pathname = usePathname() || ''
  const [aberto, setAberto] = useState(false)
  const [rotulo, setRotulo] = useState(true)
  const [msgs, setMsgs] = useState<Msg[]>([boasVindas('')])
  const [nome, setNome] = useState('')
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [humano, setHumano] = useState(false)
  const [pronto, setPronto] = useState(false)
  const fim = useRef<HTMLDivElement>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)
  const [anexo, setAnexo] = useState<{ file: File; preview: string | null } | null>(null)
  const [erroAnexo, setErroAnexo] = useState('')

  // Busca os links das fotos, videos e arquivos que a equipe mandou
  async function pegarLinks(lista: Msg[]) {
    const prontos = (await comLinks(lista.filter(function(m) { return !!m.arquivoPath }))).filter(function(m) { return !!m.arquivoUrl })
    if (!prontos.length) return
    setMsgs(function(prev) { return prev.map(function(m) { const p = m.arquivoPath && prontos.find(function(x) { return x.arquivoPath === m.arquivoPath }); return p ? { ...m, arquivoUrl: p.arquivoUrl } : m }) })
  }

  // Ao abrir: le o nome e o historico (sempre atualizado com o que foi falado no menu Assistente IA) e, enquanto o chat estiver aberto,
  // mostra na hora o que a equipe mandar (texto, foto, video ou arquivo). Antes isso so aparecia aqui depois de recarregar a pagina.
  useEffect(function() {
    if (!aberto) return
    let vivo = true
    let canal: any = null
    let uid = ''
    let ultima = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString() // daqui para a frente busca as respostas da equipe
    const sb = createClient()

    async function ler() {
      let n = nome
      if (!n) {
        try {
          const u = await sb.auth.getUser()
          if (u.data.user) {
            const p = await sb.from('profiles').select('full_name').eq('id', u.data.user.id).single()
            n = ((p.data as any)?.full_name || '').split(' ')[0] || ''
          }
        } catch (e) {}
        if (vivo) setNome(n)
      }
      // A conversa vem do servidor quando a pagina carrega: se ainda estiver chegando, espera um pouco por ela
      await Promise.race([iniciarChat().catch(function() {}), new Promise(function(r) { setTimeout(r, 2500) })])
      if (!vivo) return
      let lista: Msg[] = []
      try { const g = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); if (Array.isArray(g)) lista = g } catch (e) {}
      setMsgs(lista.length ? lista : [boasVindas(n)])
      setPronto(true)
      // As respostas da equipe ate a ultima mensagem guardada ja estao na conversa: busca so as que vieram depois
      for (const m of lista) if (m.id && m.hora && new Date(m.hora) > new Date(ultima)) ultima = m.hora
      pegarLinks(lista)
      acompanhar()
    }

    function juntar(rows: any[]) {
      if (!vivo || !rows.length) return
      const lista: Msg[] = rows.map(function(r) { return { id: String(r.id), role: 'assistant' as const, content: String(r.content || ''), human: true, hora: r.created_at, arquivoPath: r.image_path || undefined } })
      for (const m of lista) if (m.hora && new Date(m.hora) > new Date(ultima)) ultima = m.hora
      setMsgs(function(prev) { const novas = lista.filter(function(x) { return !prev.some(function(p) { return mesmaMensagem(p.id, x.id) }) }); return novas.length ? [...prev, ...novas] : prev })
      pegarLinks(lista)
    }
    async function buscar() {
      if (!uid || !vivo) return
      try {
        const st = await sb.from('chat_takeovers').select('active').eq('user_id', uid).maybeSingle()
        if (vivo && !st.error) setHumano(st.data?.active === true)
        const r = await sb.from('chat_messages').select('id, content, created_at, image_path').eq('user_id', uid).eq('role', 'admin').gt('created_at', ultima).order('created_at', { ascending: true })
        juntar(r.data || [])
      } catch (e) {}
    }
    async function acompanhar() {
      try { uid = (await sb.auth.getUser()).data.user?.id || '' } catch (e) {}
      if (!uid || !vivo) return
      canal = sb.channel('chat_cantinho_' + uid)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: 'user_id=eq.' + uid }, function(p: any) { if (p.new && p.new.role === 'admin') juntar([p.new]) })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_takeovers', filter: 'user_id=eq.' + uid }, function(p: any) { if (vivo && p.new) setHumano(p.new.active === true) })
        .subscribe()
      buscar()
    }
    // No celular a conexao cai quando a pessoa sai do site: ao voltar, busca o que chegou nesse tempo
    function voltou() { if (document.visibilityState === 'visible') buscar() }
    document.addEventListener('visibilitychange', voltou)
    ler()
    return function() { vivo = false; document.removeEventListener('visibilitychange', voltou); if (canal) sb.removeChannel(canal) }
  }, [aberto])

  useEffect(function() {
    if (!pronto) return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(msgs.map(function(m) { const c = { ...m }; delete c.arquivoUrl; return c }))) } catch (e) {}
  }, [msgs, pronto])

  useEffect(function() { if (aberto && fim.current) fim.current.scrollIntoView({ behavior: 'smooth' }) }, [msgs, aberto, enviando])

  useEffect(function() {
    try { if (sessionStorage.getItem('mcpia_junior_rotulo_off')) setRotulo(false) } catch (e) {}
  }, [])

  if (ESCONDER_EM.some(function(p) { return pathname === p || pathname.indexOf(p + '/') === 0 })) return null

  function escolherArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files && e.target.files[0]
    e.target.value = ''
    setErroAnexo('')
    if (!f) return
    const ehImagem = /^image\/(png|jpeg|webp|gif)$/.test(f.type)
    if (!ehImagem) { setErroAnexo('Aqui só dá para enviar print ou imagem (foto da tela). Vídeo e outros arquivos não.'); return }
    const limite = 5
    if (f.size > limite * 1024 * 1024) { setErroAnexo('Esse arquivo é grande demais. O limite é ' + limite + ' MB.'); return }
    if (!ehImagem) { setAnexo({ file: f, preview: null }); return }
    const leitor = new FileReader()
    leitor.onload = function() { setAnexo({ file: f, preview: String(leitor.result || '') }) }
    leitor.readAsDataURL(f)
  }

  async function enviar() {
    const anexoAgora = anexo
    const t = texto.trim() || (anexoAgora ? (anexoAgora.preview ? 'Mandei uma imagem.' : 'Mandei um arquivo: ' + anexoAgora.file.name) : '')
    if (!t || enviando) return
    let imageBase64: string | null = null
    let arquivoPath: string | null = null
    let arquivoNome: string | null = null
    setEnviando(true); setErroAnexo('')
    if (anexoAgora && anexoAgora.preview) imageBase64 = anexoAgora.preview
    else if (anexoAgora) {
      try {
        const sb = createClient()
        const u = await sb.auth.getUser()
        const uid = u.data.user && u.data.user.id
        const nomeLimpo = anexoAgora.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80)
        const caminho = uid + '/' + Date.now() + '-' + nomeLimpo
        const up = uid ? await sb.storage.from('chat-prints').upload(caminho, anexoAgora.file, { contentType: anexoAgora.file.type || 'application/octet-stream', upsert: false }) : { error: true }
        if (up.error) { setErroAnexo('Não consegui enviar esse arquivo. Tente de novo ou mande um print.'); setEnviando(false); return }
        arquivoPath = caminho; arquivoNome = anexoAgora.file.name
      } catch (e) { setErroAnexo('Não consegui enviar esse arquivo. Tente de novo.'); setEnviando(false); return }
    }
    const novas: Msg[] = [...msgs, { role: 'user', content: t, imageUrl: anexoAgora ? 'anexo' : undefined }]
    setMsgs(novas); setTexto(''); setAnexo(null)
    try {
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: imageBase64, arquivoPath: arquivoPath, arquivoNome: arquivoNome, messages: novas.map(function(m) { return m.arquivoPath ? { ...m, content: legendaAnexo(m.arquivoPath, m.content) } : m }).filter(function(m, i) { return (m.role !== 'assistant' || i > 0) && !(m.arquivoPath && !m.content) }).map(function(m) { return { role: m.role, content: m.content } }) }),
      })
      const d = await r.json()
      if (d.human) setHumano(true)
      else if (d.reply) setMsgs(function(prev) { return [...prev, { role: 'assistant', content: d.reply }] })
      else if (!d.jaRespondido) setMsgs(function(prev) { return [...prev, { role: 'assistant', content: 'Não consegui responder agora. A sua mensagem ficou guardada: a resposta aparece no menu Suporte assim que eu conseguir.' }] })
    } catch (e) {
      setMsgs(function(prev) { return [...prev, { role: 'assistant', content: 'Erro ao conectar. Tente novamente.' }] })
    }
    setEnviando(false)
  }

  function fecharRotulo() { setRotulo(false); try { sessionStorage.setItem('mcpia_junior_rotulo_off', '1') } catch (e) {} }

  return (
    <>
      <style>{`
        @keyframes jfPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(91,78,248,.45), 0 6px 18px rgba(0,0,0,.25) } 50% { box-shadow: 0 0 0 12px rgba(91,78,248,0), 0 6px 18px rgba(0,0,0,.25) } }
        @keyframes jfIn { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
        .jf-painel { animation: jfIn .18s ease-out }
        @media (max-width: 640px) { .jf-painel { right: 10px !important; left: 10px !important; width: auto !important; bottom: 88px !important; height: min(70vh, 520px) !important } }
      `}</style>

      {aberto && (
        <div className="jf-painel" style={{ position: 'fixed', right: 20, bottom: 96, width: 360, height: 500, maxHeight: 'calc(100vh - 120px)', zIndex: 1000, display: 'flex', flexDirection: 'column', background: 'var(--surface)', border: '1px solid var(--border2)', borderRadius: 18, boxShadow: '0 18px 50px rgba(0,0,0,.28)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', background: '#5b4ef8', color: '#fff' }}>
            <div style={{ position: 'relative' }}>
              <img src="/avatar-junior/junior.jpg" alt="Junior" style={{ width: 38, height: 38, borderRadius: '50%', display: 'block', background: '#fff', objectFit: 'cover' }} />
              <span style={{ position: 'absolute', bottom: 0, right: 0, width: 11, height: 11, borderRadius: '50%', background: '#4ade80', border: '2px solid #5b4ef8' }} />
            </div>
            <div style={{ flex: 1, lineHeight: 1.2 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>Junior</div>
              <div style={{ fontSize: 12, opacity: .9 }}>Online para te ajudar</div>
            </div>
            <a href="/dashboard/chat" title="Abrir a conversa completa" style={{ color: '#fff', fontSize: 12, textDecoration: 'underline', opacity: .9 }}>Tela cheia</a>
            <button onClick={function() { setAberto(false) }} aria-label="Fechar" style={{ background: 'rgba(255,255,255,.18)', border: 0, color: '#fff', width: 28, height: 28, borderRadius: 8, cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>✕</button>
          </div>
          {humano && <div style={{ padding: '8px 14px', background: 'rgba(22,163,74,.12)', fontSize: 12.5, color: 'var(--text)' }}>Um atendente da equipe está cuidando da sua conversa. Pode mandar sua mensagem que ele responde.</div>}
          <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--bg)' }}>
            {msgs.map(function(m, i) {
              const eu = m.role === 'user'
              return (
                <div key={i} style={{ display: 'flex', justifyContent: eu ? 'flex-end' : 'flex-start' }}>
                  <div style={{ maxWidth: '86%', padding: '9px 12px', borderRadius: eu ? '14px 14px 4px 14px' : '14px 14px 14px 4px', background: eu ? '#5b4ef8' : 'var(--surface)', color: eu ? '#fff' : 'var(--text)', border: eu ? 0 : '1px solid var(--border)', fontSize: 14, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                    {m.human && <div style={{ fontSize: 11, fontWeight: 800, color: '#16a34a', marginBottom: 2 }}>Atendimento da equipe</div>}
                    {m.imageUrl && <div style={{ fontSize: 12, opacity: .8, marginBottom: 4 }}>📎 anexo enviado</div>}
                    {m.arquivoPath && <AnexoChat caminho={m.arquivoPath} texto={m.content} url={m.arquivoUrl} tentar={function() { pegarLinks([m]) }} aoCarregar={function() { if (i === msgs.length - 1 && fim.current) fim.current.scrollIntoView() }} />}
                    <TextoComLinks texto={m.arquivoPath ? legendaAnexo(m.arquivoPath, m.content) : m.content} />
                  </div>
                </div>
              )
            })}
            {enviando && <div style={{ fontSize: 13, color: 'var(--muted2)' }}>Junior está digitando…</div>}
            <div ref={fim} />
          </div>
          {(anexo || erroAnexo) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderTop: '1px solid var(--border)', background: 'var(--surface)', fontSize: 13, color: erroAnexo ? '#dc2626' : 'var(--text)' }}>
              {erroAnexo ? erroAnexo : (
                <>
                  {anexo && anexo.preview ? <img src={anexo.preview} alt="Imagem escolhida" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6 }} /> : <span style={{ fontSize: 20 }}>{anexo && anexo.file.type.indexOf('video/') === 0 ? '🎬' : '📄'}</span>}
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{anexo ? anexo.file.name : ''}</span>
                </>
              )}
              <button onClick={function() { setAnexo(null); setErroAnexo('') }} aria-label="Tirar o anexo" style={{ background: 'none', border: 0, color: 'var(--muted2)', cursor: 'pointer', fontSize: 15 }}>✕</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid var(--border)', background: 'var(--surface)' }}>
            <input ref={arquivoRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={escolherArquivo} style={{ display: 'none' }} />
            <button onClick={function() { if (arquivoRef.current) arquivoRef.current.click() }} disabled={enviando} aria-label="Enviar print ou imagem" title="Enviar print ou imagem" style={{ width: 42, height: 42, borderRadius: 12, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', cursor: 'pointer', fontSize: 19, flexShrink: 0 }}>📎</button>
            <textarea value={texto} onChange={function(e) { setTexto(e.target.value) }} rows={1} placeholder="Escreva sua dúvida…"
              onKeyDown={function(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } }}
              style={{ flex: 1, resize: 'none', border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 12, padding: '10px 12px', fontSize: 14, fontFamily: 'inherit', outline: 'none', maxHeight: 90 }} />
            <button onClick={enviar} disabled={enviando || (!texto.trim() && !anexo)} aria-label="Enviar" style={{ width: 42, height: 42, borderRadius: 12, border: 0, background: '#5b4ef8', color: '#fff', cursor: enviando || (!texto.trim() && !anexo) ? 'default' : 'pointer', opacity: enviando || (!texto.trim() && !anexo) ? .5 : 1, fontSize: 18 }}>➤</button>
          </div>
        </div>
      )}

      {!aberto && rotulo && (
        <div style={{ position: 'fixed', right: 20, bottom: 94, zIndex: 999, background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border2)', borderRadius: 14, padding: '9px 30px 9px 14px', fontSize: 13.5, fontWeight: 700, boxShadow: '0 8px 24px rgba(0,0,0,.18)', animation: 'jfIn .3s ease-out', maxWidth: 230 }}>
          <span onClick={function() { setAberto(true) }} style={{ cursor: 'pointer' }}><span style={{ color: '#5b4ef8' }}>Suporte 24H</span></span>
          <button onClick={fecharRotulo} aria-label="Esconder aviso" style={{ position: 'absolute', top: 4, right: 6, background: 'none', border: 0, color: 'var(--muted2)', cursor: 'pointer', fontSize: 13 }}>✕</button>
          <span style={{ position: 'absolute', right: 26, bottom: -6, width: 12, height: 12, background: 'var(--surface)', borderRight: '1px solid var(--border2)', borderBottom: '1px solid var(--border2)', transform: 'rotate(45deg)' }} />
        </div>
      )}

      <button onClick={function() { setAberto(!aberto) }} aria-label={aberto ? 'Fechar o chat do Junior' : 'Falar com o Junior'}
        style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 1001, width: 62, height: 62, borderRadius: '50%', border: 0, background: '#5b4ef8', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: aberto ? 'none' : 'jfPulse 2.4s ease-in-out infinite', boxShadow: '0 6px 18px rgba(0,0,0,.25)' }}>
        {aberto ? (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        ) : (
          <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff"><path d="M12 3C6.9 3 3 6.6 3 11c0 2 .8 3.8 2.2 5.2L4 21l4.4-1.6c1.1.4 2.4.6 3.6.6 5.1 0 9-3.6 9-8s-3.9-9-9-9z" /></svg>
        )}
      </button>
    </>
  )
}
