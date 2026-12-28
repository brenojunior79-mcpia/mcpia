'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabase-browser'
import type { Tpl } from '@/components/whatsapp/Modelos'
import TemplatePicker, { type TplSend } from '@/components/whatsapp/TemplatePicker'
// Aba Atendentes escondida por enquanto (ordem do Breno). Para voltar: recoloque a aba na lista e o <Atendentes />.
// import Atendentes from '@/components/whatsapp/Atendentes'
import type { Rapida, ItemRapidaTela } from '@/components/whatsapp/GerenciarRapidas'

// Icone do botao da mensagem rapida pelo que ela envia
function iconeRapida(itens?: ItemRapidaTela[]): string {
  const tipos = (itens || []).map(function(i) { return i.tipo }).filter(function(t) { return t !== 'pausa' })
  if (tipos.length > 1) return 'message-2'
  const t = tipos[0]
  return t === 'video' ? 'video' : t === 'imagem' ? 'photo' : t === 'audio' ? 'microphone' : t === 'documento' ? 'file-text' : 'bolt'
}
import { paraMp3 } from '@/lib/audioMp3'
import { gravacaoParaOgg } from '@/lib/webmParaOgg'
import { classificar } from '@/lib/waMedia'
import { corpoVisivel, semSobras } from '@/lib/waNaoMostra'
import BarraLargura from '@/components/whatsapp/BarraLargura'
import CampoQueCresce from '@/components/CampoQueCresce'
const Modelos = dynamic(() => import('@/components/whatsapp/Modelos'), { ssr: false })
const Fluxos = dynamic(() => import('@/components/whatsapp/Fluxos'), { ssr: false })
const Produtos = dynamic(() => import('@/components/whatsapp/Produtos'), { ssr: false })
const BaseConhecimento = dynamic(() => import('@/components/whatsapp/BaseConhecimento'), { ssr: false })
const Conexoes = dynamic(() => import('@/components/whatsapp/Conexoes'), { ssr: false })
const Eventos = dynamic(() => import('@/components/whatsapp/Eventos'), { ssr: false })
const Disparo = dynamic(() => import('@/components/whatsapp/Disparo'), { ssr: false })
const Webhooks = dynamic(() => import('@/components/whatsapp/Webhooks'), { ssr: false })
const Contatos = dynamic(() => import('@/components/whatsapp/Contatos'), { ssr: false })
const EditorImagem = dynamic(() => import('@/components/whatsapp/EditorImagem'), { ssr: false })
const GerenciarRapidas = dynamic(() => import('@/components/whatsapp/GerenciarRapidas'), { ssr: false })

type Pessoa = { id: string; nome: string; email: string; admin: boolean; escopo?: string }
// Quem atende aquele chat (admin e 'todos' atendem os dois)
function atendeCanal(p: Pessoa, rec: boolean): boolean { return p.admin || p.escopo === 'todos' || (p.escopo === 'recuperacao') === rec }
type Conv = { profile_id?: string | null; connection_id: string | null; id: string; assigned_to: string | null; wa_id: string; name: string | null; profile_label: string | null; status: string; unread: number; last_text: string | null; last_message_at: string; last_inbound_at: string | null; ia_ativa?: boolean; ia_humano?: boolean; arquivada?: boolean }
type Msg = { wa_message_id?: string | null; reply_to_wa_id?: string | null; id: string; conversation_id: string; direction: 'in' | 'out'; sent_by?: string | null; type: string; body: string | null; media_path: string | null; mime: string | null; status: string; error: string | null; created_at: string; template?: { name: string; language: string; params: string[] } | null; reacao_in?: string | null; reacao_out?: string | null }
type Canal = 'suporte' | 'recuperacao' | 'assistente'
type Status = { connected: boolean; missing?: string[]; webhookUrl?: string; number?: string; name?: string; quality?: string; error?: string }

// Mensagens prontas do chat de recuperacao: um clique e ja envia
// Mensagens salvas do chat de SUPORTE (um clique envia na hora)
const RAPIDAS_SUPORTE: { titulo: string; texto: string }[] = [
  { titulo: '01 · Acesso às aulas', texto: 'Link da Plataforma: https://www.mcpia.site/login\n\nO acesso às aulas é aqui através dessa plataforma Nova, Basta fazer o cadastro com o mesmo e-mail que você comprou a mentoria.' },
]

const RAPIDAS: { titulo: string; texto: string }[] = [
  { titulo: 'Link da plataforma', texto: 'Só acessar!\n\nhttps://www.mcpia.site/login' },
  { titulo: 'Acesso Hubla', texto: 'Agora você vai receber um e-mail da Hubla com a confirmação.\n\nO acesso às aulas é pela plataforma Cristão Próspero: https://www.mcpia.site/login\n\nCria a conta com o mesmo e-mail da compra e assim que acessar me confirma aqui se deu certinho.\n\nAproveita e já entra no nosso grupo:' },
  { titulo: 'Grupo de avisos e suporte', texto: 'Grupo de avisos\n\nhttps://chat.whatsapp.com/EQOJkJWilLjES81OIl6UWg\n\nSuporte\n\nhttps://wa.me/553791348869' },
  { titulo: 'Pagamento', texto: 'Ele expira daqui a pouco\n\nAssim que você finalizar o pagamento me avisa aqui' },
]

const WIN = 24 * 60 * 60 * 1000

function fmtPhone(wa: string): string {
  const d = (wa || '').replace(/\D/g, '')
  if (d.length === 13 && d.indexOf('55') === 0) return '+55 (' + d.slice(2, 4) + ') ' + d.slice(4, 9) + '-' + d.slice(9)
  if (d.length === 12 && d.indexOf('55') === 0) return '+55 (' + d.slice(2, 4) + ') ' + d.slice(4, 8) + '-' + d.slice(8)
  return d ? '+' + d : wa
}
function hora(iso: string): string {
  const d = new Date(iso)
  const hoje = new Date()
  if (d.toDateString() === hoje.toDateString()) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const ontem = new Date(Date.now() - 86400000)
  if (d.toDateString() === ontem.toDateString()) return 'ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}
function horaMsg(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
function diaMsg(iso: string): string {
  const d = new Date(iso)
  if (d.toDateString() === new Date().toDateString()) return 'Hoje'
  if (d.toDateString() === new Date(Date.now() - 86400000).toDateString()) return 'Ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })
}
function nomeDe(c: Conv): string { return c.name || fmtPhone(c.wa_id) }

// Fluxos em blocos da conversa (topo do chat, so admin): em qual fluxo a pessoa esta e quais podem ser disparados
type FluxoTela = { id: string; nome: string; comeca: 'modelo' | 'mensagem' | 'nada' }
type FluxoAtivoTela = { id: string; seq_id: string; nome: string; enviados: number; total: number; aguardando: boolean; proximo: string | null; proxima: 'mensagem' | 'ia' | 'resposta' | 'fim' }
type FluxosConv = { conv: string; fluxos: FluxoTela[]; ativos: FluxoAtivoTela[]; janela: boolean }
function quandoFluxo(iso: string | null): string {
  const ms = iso ? new Date(iso).getTime() - Date.now() : 0
  if (!(ms > 60000)) return 'agora'
  const min = Math.round(ms / 60000)
  if (min < 60) return 'em ' + min + ' min'
  const h = Math.round(min / 60)
  if (h < 48) return 'em ' + h + (h === 1 ? ' hora' : ' horas')
  return 'em ' + Math.round(h / 24) + ' dias'
}
function situacaoFluxo(r: FluxoAtivoTela): string {
  const env = r.total > 0 ? r.enviados + ' de ' + r.total + (r.total === 1 ? ' mensagem enviada · ' : ' mensagens enviadas · ') : ''
  if (r.aguardando) return env + 'esperando a pessoa responder'
  if (r.proxima === 'ia') return env + 'passa para o assistente ' + quandoFluxo(r.proximo)
  if (r.proxima === 'resposta') return env + 'depois espera a pessoa responder'
  if (r.proxima === 'fim') return env + 'terminando'
  return env + 'próxima mensagem ' + quandoFluxo(r.proximo)
}
const CORES_AVATAR = ['linear-gradient(135deg,#16a34a,#4ade80)', 'linear-gradient(135deg,#2563eb,#60a5fa)', 'linear-gradient(135deg,#7c3aed,#a78bfa)', 'linear-gradient(135deg,#db2777,#f472b6)', 'linear-gradient(135deg,#ea580c,#fb923c)', 'linear-gradient(135deg,#0d9488,#2dd4bf)', 'linear-gradient(135deg,#ca8a04,#facc15)', 'linear-gradient(135deg,#475569,#94a3b8)']
function corAvatar(c: Conv): string { let h = 0; const t = String(c.wa_id || c.id); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return CORES_AVATAR[h % CORES_AVATAR.length] }
// Emojis para as mensagens (escolhe e entra no texto, na posicao do cursor)
const EMOJIS: { nome: string; icone: string; lista: string[] }[] = [
  { nome: 'Carinhas', icone: '😀', lista: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '🙂', '😉', '😍', '🥰', '😘', '😋', '😎', '🤗', '🤔', '😮', '😢', '😭', '😇', '🥳', '😴'] },
  { nome: 'Mãos', icone: '🙏', lista: ['🙏', '👍', '👏', '🙌', '🤝', '💪', '👌', '✌️', '🤞', '👋', '🤙', '👇', '👉', '👆', '☝️', '🫶', '🤲'] },
  { nome: 'Fé e corações', icone: '❤️', lista: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🤍', '💖', '💕', '✝️', '🕊️', '🙏', '✨', '🌟', '🌈', '🔥', '🌹', '📖', '😇', '🎉'] },
  { nome: 'Natureza e comida', icone: '🌿', lista: ['🌿', '🌱', '🌳', '🌴', '🌸', '🌻', '🌼', '🍀', '☀️', '🌙', '⭐', '☁️', '🌧️', '🐶', '🐱', '🐑', '🦋', '🐦', '🍎', '🍌', '🍇', '🍓', '🍞', '🥖', '🍰', '🍫', '☕', '🍕', '🍔', '🥗', '🍽️', '🥤'] },
  { nome: 'Pessoas e lugares', icone: '👨‍👩‍👧', lista: ['👨‍👩‍👧', '👪', '👶', '🧒', '👧', '👦', '👩', '👨', '👵', '👴', '🤰', '🙋‍♀️', '🙋‍♂️', '💁‍♀️', '🤷‍♀️', '🏠', '⛪', '🏫', '🏥', '🏢', '🚗', '✈️', '🚌', '🗺️', '🎉', '🎂', '🎈', '🎶', '📖', '📚', '✏️', '🏆'] },
  { nome: 'Outros', icone: '✅', lista: ['✅', '❌', '⚠️', '❗', '❓', '⏰', '📅', '📱', '💻', '🔗', '🔒', '🔑', '💰', '💵', '🎁', '🚀', '📌', '📞', '💬', '🎓', '📚', '🛒', '👉', '⭐'] },
]

function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  const [cat, setCat] = useState(0)
  return (
    <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: 8, marginBottom: 8 }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
        {EMOJIS.map(function(g, i) {
          return <button key={g.nome} type="button" title={g.nome} onClick={function() { setCat(i) }} style={{ cursor: 'pointer', border: 0, borderRadius: 8, padding: '4px 9px', fontSize: 18, background: i === cat ? 'var(--accent-light)' : 'transparent' }}>{g.icone}</button>
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, maxHeight: 132, overflowY: 'auto' }}>
        {EMOJIS[cat].lista.map(function(e, i) {
          return <button key={e + i} type="button" onClick={function() { onPick(e) }} style={{ cursor: 'pointer', border: 0, background: 'transparent', borderRadius: 8, width: 38, height: 38, fontSize: 22, lineHeight: 1 }}>{e}</button>
        })}
      </div>
    </div>
  )
}

// Papel de parede do conversa (desenhos em linha, no estilo do WhatsApp): versao clara e escura
function papelDeParede(traco: string, opac: string): string {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" viewBox="0 0 260 260" fill="none" stroke="' + traco + '" stroke-opacity="' + opac + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<g transform="translate(18,20) scale(1.5)"><path d="M12 21s-7-4.4-9.3-9C1 8.5 3 5 6.3 5 8.4 5 10.5 6.2 12 8.3 13.5 6.2 15.6 5 17.7 5 21 5 23 8.5 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/></g>'
    + '<g transform="translate(112,14) scale(1.4)"><path d="M12 3v18M6 9h12"/></g>'
    + '<g transform="translate(190,26) rotate(12) scale(1.4)"><polygon points="12,2 15,9 22,9.5 17,14.5 18.5,22 12,18 5.5,22 7,14.5 2,9.5 9,9"/></g>'
    + '<g transform="translate(40,100) rotate(-8) scale(1.5)"><path d="M3 5h18v11H10l-5 4v-4H3z"/></g>'
    + '<g transform="translate(130,92) scale(1.5)"><path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/></g>'
    + '<g transform="translate(205,110) rotate(10) scale(1.4)"><circle cx="12" cy="12" r="9"/><path d="M8 14c1.2 2 6.8 2 8 0M9 9.5v.5M15 9.5v.5"/></g>'
    + '<g transform="translate(20,185) scale(1.5)"><path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19L14 10"/></g>'
    + '<g transform="translate(105,180) rotate(-10) scale(1.5)"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></g>'
    + '<g transform="translate(190,190) scale(1.5)"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></g>'
    + '</svg>'
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}
const PAPEL_CLARO = papelDeParede('#8a7b5f', '0.10')
const PAPEL_ESCURO = papelDeParede('#ffffff', '0.03')

function Avatar({ c, size }: { c: Conv; size: number }) {
  return <div style={{ width: size, height: size, borderRadius: '50%', background: corAvatar(c), color: '#fff', fontWeight: 800, fontSize: Math.round(size * 0.42), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 1px 3px rgba(0,0,0,0.18)' }}>{inicial(c)}</div>
}
function inicial(c: Conv): string { return (nomeDe(c).replace(/[^A-Za-zÀ-ú0-9]/g, '')[0] || '?').toUpperCase() }

function Tick({ s }: { s: string }) {
  if (s === 'failed') return <span title="Falhou" style={{ color: '#ef4444' }}>⚠</span>
  if (s === 'sending') return <span title="Enviando" style={{ opacity: 0.6 }}>🕓</span>
  if (s === 'read') return <span style={{ color: '#34b7f1' }}>✓✓</span>
  if (s === 'delivered') return <span style={{ opacity: 0.6 }}>✓✓</span>
  return <span style={{ opacity: 0.6 }}>✓</span>
}

// Links dentro das mensagens: clicaveis, com previa (titulo e descricao do site) logo abaixo
const URL_RE = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi
function limpaUrl(u: string): { url: string; resto: string } {
  const m = /[.,;:!?)\]]+$/.exec(u)
  return m ? { url: u.slice(0, u.length - m[0].length), resto: m[0] } : { url: u, resto: '' }
}
function acharLinks(t: string | null): string[] {
  if (!t) return []
  const out: string[] = []
  const partes = t.split(URL_RE)
  for (let i = 1; i < partes.length; i += 2) {
    const u = limpaUrl(partes[i]).url
    if (u && out.indexOf(u) < 0) out.push(u)
  }
  return out.slice(0, 2)
}
function Texto({ t }: { t: string }) {
  const partes = t.split(URL_RE)
  return (
    <>
      {partes.map(function(p, i) {
        if (i % 2 === 1) {
          const l = limpaUrl(p)
          const href = /^www\./i.test(l.url) ? 'https://' + l.url : l.url
          return <span key={i}><a href={href} target="_blank" rel="noopener noreferrer" style={{ color: '#0b57d0', textDecoration: 'underline', wordBreak: 'break-all' }}>{l.url}</a>{l.resto}</span>
        }
        return <span key={i}>{p}</span>
      })}
    </>
  )
}
const prevCache: Record<string, { url: string; domain: string; title: string; description: string } | null> = {}
function LinkPrev({ url }: { url: string }) {
  const [p, setP] = useState<{ url: string; domain: string; title: string; description: string } | null | undefined>(prevCache[url])
  useEffect(function() {
    if (prevCache[url] !== undefined) { setP(prevCache[url]); return }
    let vivo = true
    fetch('/api/whatsapp/link-preview?u=' + encodeURIComponent(url))
      .then(function(r) { return r.json() })
      .then(function(j) { prevCache[url] = j && j.preview ? j.preview : null; if (vivo) setP(prevCache[url]) })
      .catch(function() {})
    return function() { vivo = false }
  }, [url])
  if (!p) return null
  const href = /^www\./i.test(url) ? 'https://' + url : url
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" style={{ display: 'block', textDecoration: 'none', color: 'inherit', borderLeft: '3px solid #16a34a', background: 'rgba(0,0,0,0.06)', borderRadius: 8, padding: '6px 10px', marginTop: 6, maxWidth: 360 }}>
      <div style={{ fontSize: 11, opacity: 0.65, fontWeight: 700 }}>🔗 {p.domain}</div>
      {p.title && <div style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.25, marginTop: 1 }}>{p.title}</div>}
      {p.description && <div style={{ fontSize: 12, opacity: 0.75, lineHeight: 1.3, marginTop: 2, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any }}>{p.description}</div>}
    </a>
  )
}

// Audio com botao de velocidade (1x, 1,5x, 2x), igual ao WhatsApp
const VELOCIDADES = [1, 1.5, 2]
function AudioMsg({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement | null>(null)
  const [vel, setVel] = useState(1)
  function aplicar(v: number) {
    const a = ref.current
    if (!a) return
    a.defaultPlaybackRate = v // o navegador volta para a velocidade padrao quando o audio carrega
    a.playbackRate = v
  }
  function trocar() {
    const v = VELOCIDADES[(VELOCIDADES.indexOf(vel) + 1) % VELOCIDADES.length]
    setVel(v); aplicar(v)
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
      <audio ref={ref} controls preload="none" src={src} onPlay={function() { aplicar(vel) }} onLoadedMetadata={function() { aplicar(vel) }} style={{ maxWidth: '100%', height: 36, minWidth: 0 }} />
      <button type="button" onClick={trocar} title="Mudar a velocidade do áudio" aria-label={'Velocidade do áudio: ' + String(vel).replace('.', ',') + ' vezes'} style={{ cursor: 'pointer', flexShrink: 0, border: 0, borderRadius: 999, padding: '4px 9px', fontSize: 12, fontWeight: 800, fontFamily: 'inherit', background: vel === 1 ? 'rgba(0,0,0,0.08)' : '#16a34a', color: vel === 1 ? 'inherit' : '#fff' }}>{String(vel).replace('.', ',')}x</button>
    </div>
  )
}

// Emojis para reagir a uma mensagem (os mesmos do WhatsApp)
const EMOJIS_REACAO = ['👍', '❤️', '😂', '😮', '😢', '🙏']

// PDF: a previa so carrega quando a pessoa toca (antes abria o PDF de todas as mensagens ao mesmo tempo e travava o celular)
function PdfMsg({ src, temTexto }: { src: string; temTexto: boolean }) {
  const [ver, setVer] = useState(false)
  return (
    <div style={{ marginBottom: temTexto ? 6 : 0 }}>
      {ver
        ? <iframe src={src + '&inline=1#toolbar=0&navpanes=0&view=FitH'} title="Prévia do PDF" style={{ display: 'block', width: 'min(380px, 68vw)', height: 250, border: '1px solid rgba(0,0,0,0.15)', borderRadius: 8, background: '#fff' }} />
        : <button type="button" onClick={function() { setVer(true) }} style={{ cursor: 'pointer', border: '1px solid rgba(0,0,0,0.15)', background: 'rgba(0,0,0,0.05)', color: 'inherit', borderRadius: 8, padding: '10px 14px', fontWeight: 700, fontSize: 13 }}>📄 Ver prévia do PDF</button>}
      <a href={src} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 4, color: 'inherit', fontWeight: 700, fontSize: 13 }}>📎 Abrir PDF em outra aba</a>
    </div>
  )
}

// Varias fotos seguidas (sem texto, mesmo lado, ate 3 min de diferenca) aparecem juntas em quadradinhos, como no WhatsApp
function fotoDeAlbum(m: Msg): boolean { return m.type === 'image' && !!m.media_path && !m.body && !m.reply_to_wa_id && m.status !== 'failed' }
function mesmoAlbum(a: Msg, b: Msg): boolean {
  return fotoDeAlbum(a) && fotoDeAlbum(b) && a.direction === b.direction && (a.sent_by || null) === (b.sent_by || null)
    && Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) <= 3 * 60 * 1000
    && new Date(a.created_at).toDateString() === new Date(b.created_at).toDateString()
}
function Album({ fotos, aberto, onAbrir, onFoto }: { fotos: Msg[]; aberto: boolean; onAbrir: () => void; onFoto: (src: string) => void }) {
  const mostrar = aberto ? fotos : fotos.slice(0, 4)
  const sobra = fotos.length - 4
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 3, width: 'min(260px, 62vw)' }}>
      {mostrar.map(function(f, k) {
        const src = '/api/whatsapp/media?m=' + f.id
        const mais = !aberto && k === 3 && sobra > 0
        return (
          <div key={f.id} onClick={function() { if (mais) onAbrir(); else onFoto(src) }} style={{ position: 'relative', aspectRatio: '1 / 1', borderRadius: 6, overflow: 'hidden', cursor: mais ? 'pointer' : 'zoom-in', background: 'rgba(0,0,0,0.08)' }}>
            <img src={src} alt="Imagem" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            {mais && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', color: '#fff', fontSize: 24, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+{sobra + 1}</div>}
          </div>
        )
      })}
    </div>
  )
}

function Midia({ m, onFoto }: { m: Msg; onFoto: (src: string) => void }) {
  if (!m.media_path) return null
  const src = '/api/whatsapp/media?m=' + m.id
  if (String(m.mime || '').toLowerCase().split(';')[0].trim() === 'application/pdf') return <PdfMsg src={src} temTexto={!!m.body} />
  if (m.type === 'image' || m.type === 'sticker') return <img src={src} alt="Imagem" loading="lazy" decoding="async" onClick={function() { onFoto(src) }} style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 8, display: 'block', marginBottom: m.body ? 6 : 0, cursor: 'zoom-in' }} />
  if (m.type === 'audio') return <AudioMsg src={src} />
  if (m.type === 'video') return <video controls preload="none" playsInline src={src} style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 8 }} />
  return <a href={src} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', fontWeight: 700 }}>📎 Abrir arquivo</a>
}

export default function AtendimentoPage() {
  const supabase = createClient()
  const [convs, setConvs] = useState<Conv[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [aba, setAba] = useState<'abertas' | 'naolidas' | 'resolvidas' | 'arquivadas'>('abertas')
  const [busca, setBusca] = useState('')
  const [reagindo, setReagindo] = useState<string | null>(null) // mensagem com a lista de emojis aberta
  const [novaConv, setNovaConv] = useState<{ numero: string; nome: string; conn: string; erro: string; abrindo: boolean } | null>(null)
  // Busca em TODAS as conversas (nome, numero e frases das mensagens enviadas ou recebidas), alem das 600 mais recentes da lista
  const [achadas, setAchadas] = useState<Conv[]>([])
  const [trechos, setTrechos] = useState<Record<string, string>>({})
  const [buscando, setBuscando] = useState(false)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [status, setStatus] = useState<Status | null>(null)
  const [staff, setStaff] = useState<boolean | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [iaGeral, setIaGeral] = useState(false)
  // Junior na Recuperacao (24 horas): chave propria, separada do horario do suporte
  const [iaRecup, setIaRecup] = useState(true)
  const [iaAgenda, setIaAgenda] = useState<{ agenda: boolean; inicio: string; fim: string; resumo?: string }>({ agenda: false, inicio: '09:00', fim: '18:00', resumo: '' })
  const [tab, setTab] = useState<'conversas' | 'atendentes' | 'modelos' | 'disparo' | 'contatos' | 'fluxos' | 'produtos' | 'conhecimento' | 'eventos' | 'assistente' | 'webhooks' | 'conexoes'>('conversas')
  const [tpls, setTpls] = useState<Tpl[] | null>(null)
  const [disparoAberto, setDisparoAberto] = useState(false)
  const [tplErro, setTplErro] = useState('')
  const [tplCarregando, setTplCarregando] = useState(false)
  const [mostrarTpl, setMostrarTpl] = useState(false)
  const [mostrarEmoji, setMostrarEmoji] = useState(false)
  const [anexo, setAnexo] = useState<File | null>(null)
  const [gravando, setGravando] = useState(false)
  const [segs, setSegs] = useState(0)
  const recRef = useRef<MediaRecorder | null>(null)
  const recCancel = useRef(false)
  const recTimer = useRef<any>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const galeriaRef = useRef<HTMLInputElement>(null)
  const [arrastando, setArrastando] = useState(false)
  const arrasteN = useRef(0)
  const [rapidasDb, setRapidasDb] = useState<{ suporte: Rapida[] | null; recuperacao: Rapida[] | null }>({ suporte: null, recuperacao: null })
  const [gerRapidas, setGerRapidas] = useState(false)
  // As respostas rapidas ficam escondidas e so aparecem quando o Breno toca no botao (evita enviar sem querer)
  const [verRapidas, setVerRapidas] = useState(false)
  const [progressoRapida, setProgressoRapida] = useState('')
  const [editorImg, setEditorImg] = useState<Blob | null>(null)
  const [ferramentas, setFerramentas] = useState(false)
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [nomes, setNomes] = useState<Record<string, string>>({})
  const [meuId, setMeuId] = useState('')
  const [canal, setCanal] = useState<Canal>('suporte')
  const [escopo, setEscopo] = useState<string>('suporte')
  const [canais, setCanais] = useState<{ id: string; nome: string; numero: string | null }[]>([])
  const [tplsRec, setTplsRec] = useState<Tpl[] | null>(null)
  const [filtro, setFiltro] = useState<string>('todas')
  const [menuAberto, setMenuAberto] = useState(false)
  const fim = useRef<HTMLDivElement>(null)
  const filaEnvio = useRef<Promise<void>>(Promise.resolve())
  // Arquivar (clique direito ou toque longo numa conversa): sai das abas normais e fica em "Arquivadas"
  const [menuCtx, setMenuCtx] = useState<{ x: number; y: number; id: string; arq: boolean } | null>(null)
  const lpTimer = useRef<any>(null)
  const lpFeito = useRef(false)
  const [modoSel, setModoSel] = useState(false)
  const [marcadas, setMarcadas] = useState<Record<string, boolean>>({})
  const [destino, setDestino] = useState('__')
  const [acaoRodando, setAcaoRodando] = useState(false)
  const [acaoMsg, setAcaoMsg] = useState('')
  useEffect(function() { setModoSel(false); setMarcadas({}) }, [canal, aba])
  const selRef = useRef<string | null>(null)
  selRef.current = sel
  const cacheMsgs = useRef<Record<string, Msg[]>>({})
  // Quantas mensagens carregar por conversa (150 mais recentes; o botao "Ver anteriores" aumenta). 500 de uma vez deixava o celular lento.
  const limMsgs = useRef<Record<string, number>>({})

  const carregarConvs = useCallback(async function() {
    // Suporte e recuperacao buscados separados, para um nao empurrar o outro para fora do limite
    const [a, b] = await Promise.all([
      supabase.from('wa_conversations').select('*').is('connection_id', null).order('last_message_at', { ascending: false }).limit(300),
      supabase.from('wa_conversations').select('*').not('connection_id', 'is', null).order('last_message_at', { ascending: false }).limit(300),
    ])
    if (!a.error && a.data) {
      const todas = (a.data as Conv[]).concat(!b.error && b.data ? (b.data as Conv[]) : [])
      // Chat aberto pela aba Eventos pode ser mais antigo que o limite da lista: nao deixa sumir
      const aberta = selRef.current
      if (aberta && !todas.some(function(x) { return x.id === aberta })) {
        const um = await supabase.from('wa_conversations').select('*').eq('id', aberta).maybeSingle()
        if (um.data) todas.push(um.data as Conv)
      }
      setConvs(todas)
    }
  }, [])

  const carregarMsgs = useCallback(async function(id: string, descartar?: string) {
    const r = await supabase.from('wa_messages').select('id, conversation_id, direction, sent_by, type, body, media_path, mime, status, error, created_at, wa_message_id, reply_to_wa_id, template, reacao_in, reacao_out').eq('conversation_id', id).order('created_at', { ascending: false }).limit(limMsgs.current[id] || 150)
    if (!r.error && r.data && selRef.current === id) {
      // Pega as 500 mais RECENTES (conversas longas nao podem esconder as mensagens novas) e volta para a ordem do mais antigo para o mais novo
      const reais = (r.data as Msg[]).slice().reverse()
      // Mantem as mensagens ainda "enviando" (provisorias), sem duplicar as que ja chegaram do banco
      cacheMsgs.current[id] = reais
      setMsgs(function(old) {
        const usadas: Record<string, boolean> = {}
        const pend = old.filter(function(m) {
          if (m.id.indexOf('tmp-') !== 0 || m.conversation_id !== id || m.id === descartar) return false
          const t = new Date(m.created_at).getTime() - 10000
          const par = reais.find(function(x) { return !usadas[x.id] && x.direction === 'out' && x.type === 'text' && x.body === m.body && new Date(x.created_at).getTime() >= t && x.sent_by })
          if (par) { usadas[par.id] = true; return false }
          return true
        })
        return pend.length ? reais.concat(pend) : reais
      })
    }
  }, [])

  const carregarTpls = useCallback(async function(fresh?: boolean) {
    setTplCarregando(true)
    try {
      const r = await fetch('/api/whatsapp/templates' + (fresh === true ? '?fresh=1' : ''), { cache: 'no-store' })
      const j = await r.json().catch(function() { return {} })
      if (r.ok) { setTpls(j.templates || []); setTplErro('') }
      else { setTplErro(j.error || 'Não foi possível listar os modelos.'); setTpls(function(x) { return x }) }
    } catch (e) { setTplErro('Sem conexão. Tente de novo.') }
    setTplCarregando(false)
  }, [])

  useEffect(function() {
    // Ferramentas de conexao ficam escondidas; abrir com ?ferramentas=1 quando precisar (ex.: trocar de numero)
    try { setFerramentas(new URLSearchParams(window.location.search).get('ferramentas') === '1') } catch (e) {}
    ;(async function() {
      // getSession le o login guardado no aparelho (sem ida ao servidor); o acesso de verdade e checado pelo banco
      const { data: { session } } = await supabase.auth.getSession()
      const user = session ? session.user : null
      if (!user) { setStaff(false); return }
      setMeuId(user.id)
      // Tudo ao mesmo tempo (antes era um depois do outro). A lista de conversas ja sai junto: o banco so entrega o que a pessoa pode ver.
      carregarConvs()
      const [p, s, esc] = await Promise.all([
        supabase.from('profiles').select('is_admin').eq('id', user.id).maybeSingle(),
        supabase.rpc('wa_is_staff'),
        supabase.rpc('wa_meu_escopo'),
      ])
      const admin = !!(p.data as any)?.is_admin
      setIsAdmin(admin)
      if (!admin) setFiltro('sem')
      if (admin) supabase.rpc('wa_assignable').then(function(pe) { if (!pe.error && pe.data) setPessoas(pe.data as any) })
      setStaff(s.data === true)
      if (s.data === true) {
        supabase.rpc('wa_staff_names').then(function(r) {
          if (!r.error && r.data) { const m: Record<string, string> = {}; for (const x of (r.data as any[])) m[x.id] = String(x.nome || '').trim().split(/\s+/).slice(0, 2).join(' '); setNomes(m) }
        })
        const meuEscopo = String(esc.data || 'suporte')
        setEscopo(meuEscopo)
        if (meuEscopo === 'recuperacao') setCanal('recuperacao')
        if (meuEscopo !== 'recuperacao') carregarTpls()
        supabase.rpc('wa_canais').then(function(r) { if (!r.error && r.data) setCanais(r.data as any) })
        fetch('/api/whatsapp/status').then(function(r) { return r.json() }).then(setStatus).catch(function() {})
      }
    })()
  }, [])

  // Tempo real. Mensagem nova so recarrega a conversa aberta; a lista so recarrega quando uma conversa muda.
  // Atualizacao de seguranca a cada 60s (so com a aba visivel) e ao voltar para a aba.
  useEffect(function() {
    if (!staff) return
    let tl: any = null
    let tm: any = null
    const lista = function() {
      if (tl) return
      tl = setTimeout(function() { tl = null; carregarConvs() }, 500)
    }
    const abertas = function() {
      if (tm) return
      tm = setTimeout(function() { tm = null; if (selRef.current) carregarMsgs(selRef.current) }, 300)
    }
    // Otimizacao (26/11/2026, disparo grande deixava a tela lenta): a lista de conversas junta as mudancas e atualiza
    // UMA vez por segundo (antes reorganizava a lista inteira a cada aviso). As mensagens so escutam a conversa aberta (efeito abaixo).
    let pend: Record<string, any> = {}
    let tf: any = null
    const aplicar = function() {
      tf = null
      const lote = pend; pend = {}
      setConvs(function(old) {
        const mapa: Record<string, any> = {}
        for (const c of old) mapa[c.id] = c
        for (const id in lote) mapa[id] = mapa[id] ? { ...mapa[id], ...lote[id] } : lote[id]
        const lista2 = Object.keys(mapa).map(function(k) { return mapa[k] as Conv })
        lista2.sort(function(x: any, y: any) { return new Date(y.last_message_at || 0).getTime() - new Date(x.last_message_at || 0).getTime() })
        return lista2
      })
    }
    const ch = supabase.channel('wa-inbox')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wa_conversations' }, function(p: any) {
        const n: any = p && p.new
        if ((p.eventType === 'UPDATE' || p.eventType === 'INSERT') && n && n.id) {
          pend[n.id] = pend[n.id] ? { ...pend[n.id], ...n } : n
          if (!tf) tf = setTimeout(aplicar, 1000)
          return
        }
        lista()
      })
      .subscribe()
    const tudo = function() { lista(); abertas() }
    const iv = setInterval(function() { if (document.visibilityState === 'visible') tudo() }, 60000)
    const vis = function() { if (document.visibilityState === 'visible') tudo() }
    document.addEventListener('visibilitychange', vis)
    return function() { clearInterval(iv); document.removeEventListener('visibilitychange', vis); if (tl) clearTimeout(tl); if (tm) clearTimeout(tm); if (tf) clearTimeout(tf); supabase.removeChannel(ch) }
  }, [staff])

  // Mensagens em tempo real SO da conversa aberta (o banco filtra; antes chegavam as de todas as conversas)
  useEffect(function() {
    if (!staff || !sel) return
    const cid = sel
    let tm: any = null
    const ch = supabase.channel('wa-msgs-' + cid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wa_messages', filter: 'conversation_id=eq.' + cid }, function(p: any) {
        const n: any = p && p.new
        if (selRef.current !== cid) return
        if (p.eventType === 'UPDATE' && n && n.id) {
          setMsgs(function(old) {
            let achou = false
            const novo = old.map(function(m) { if (m.id === n.id) { achou = true; return { ...m, ...n } } return m })
            return achou ? novo : old
          })
          return
        }
        if (p.eventType === 'INSERT' && n && n.id) {
          setMsgs(function(old) {
            if (old.some(function(m) { return m.id === n.id })) return old
            let tirou = false
            const semTmp = old.filter(function(m) {
              if (tirou || m.id.indexOf('tmp-') !== 0 || n.direction !== 'out' || n.type !== 'text' || m.body !== n.body) return true
              tirou = true; return false
            })
            const lista2 = semTmp.concat([n as Msg])
            cacheMsgs.current[cid] = lista2.filter(function(m) { return m.id.indexOf('tmp-') !== 0 })
            return lista2
          })
          return
        }
        if (!tm) tm = setTimeout(function() { tm = null; if (selRef.current === cid) carregarMsgs(cid) }, 300)
      })
      .subscribe()
    return function() { if (tm) clearTimeout(tm); supabase.removeChannel(ch) }
  }, [staff, sel, carregarMsgs])

  const ultimaMsgId = useRef('')
  useEffect(function() {
    const u = msgs.length ? msgs[msgs.length - 1].id : ''
    if (fim.current && u !== ultimaMsgId.current) fim.current.scrollIntoView({ block: 'end' })
    ultimaMsgId.current = u
  }, [msgs, sel])

  async function abrir(c: Conv) {
    setSel(c.id); setMsgs(cacheMsgs.current[c.id] || []); setErro(''); setTexto('')
    selRef.current = c.id
    await carregarMsgs(c.id)
    if (c.unread > 0 && c.assigned_to) {
      setConvs(function(l) { return l.map(function(x) { return x.id === c.id ? { ...x, unread: 0 } : x }) })
      fetch('/api/whatsapp/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: c.id }) }).catch(function() {})
    }
  }

  // Deixa a conversa como "nao lida" de novo (fica em destaque na lista ate alguem abrir)
  async function marcarNaoLida(id: string) {
    const r = await supabase.rpc('wa_mark_unread', { p_conv: id })
    if (r.error) { setErro('Não foi possível marcar como não lida.'); return }
    setConvs(function(l) { return l.map(function(x) { return x.id === id ? { ...x, unread: Math.max(1, x.unread || 0) } : x }) })
    if (selRef.current === id) { setSel(null); selRef.current = null }
  }

  // Vem da aba Eventos: abre o chat de recuperacao da pessoa
  async function abrirDeEvento(id: string) {
    let c = convs.find(function(x) { return x.id === id }) || null
    if (!c) {
      const r = await supabase.from('wa_conversations').select('*').eq('id', id).maybeSingle()
      if (r.error || !r.data) return
      c = r.data as Conv
      const nova = c
      setConvs(function(l) { return l.some(function(x) { return x.id === id }) ? l : l.concat([nova]) })
    }
    setCanal(canalDaConv(c))
    setAba(c.status === 'resolvida' ? 'resolvidas' : 'abertas')
    setFiltro('todas'); setBusca('')
    setTab('conversas')
    await abrir(c)
  }

  // Nova conversa: abre (ou acha) a conversa com um numero novo; a primeira mensagem e um modelo aprovado
  async function criarNovaConversa() {
    if (!novaConv || novaConv.abrindo) return
    setNovaConv({ ...novaConv, abrindo: true, erro: '' })
    try {
      const r = await fetch('/api/whatsapp/nova-conversa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ numero: novaConv.numero, nome: novaConv.nome, connectionId: novaConv.conn || null }) })
      const j = await r.json()
      if (!r.ok || !j.id) { setNovaConv(function(n) { return n ? { ...n, abrindo: false, erro: j.error || 'Não consegui abrir a conversa.' } : n }); return }
      setNovaConv(null)
      await abrirDeEvento(j.id)
    } catch (e) {
      setNovaConv(function(n) { return n ? { ...n, abrindo: false, erro: 'Erro de conexão. Tente de novo.' } : n })
    }
  }

  const atual = convs.find(function(c) { return c.id === sel }) || null
  const atualConexao = atual ? atual.connection_id : null
  // Dados do aluno (plano e dia da compra), buscados na hora para sempre estarem atualizados
  const [foto, setFoto] = useState<string | null>(null)
  const [albunsAbertos, setAlbunsAbertos] = useState<Record<string, boolean>>({})
  const [respondendo, setRespondendo] = useState<Msg | null>(null)
  useEffect(function() {
    if (!foto) return
    const k = function(e: KeyboardEvent) { if (e.key === 'Escape') setFoto(null) }
    window.addEventListener('keydown', k)
    return function() { window.removeEventListener('keydown', k) }
  }, [foto])
  useEffect(function() { setRespondendo(null) }, [sel])
  const resumo = function(m: Msg): string { return m.body ? corpoVisivel(m.body) : m.type === 'image' ? '📷 Foto' : m.type === 'audio' ? '🎤 Áudio' : m.type === 'video' ? '🎬 Vídeo' : m.type === 'document' ? '📎 Arquivo' : '[' + m.type + ']' }
  const [info, setInfo] = useState<{ plano: string | null; cadastro_em: string | null; reembolso_em: string | null } | null>(null)
  const [compra, setCompra] = useState<{ comprou_em: string | null; produto: string | null; cat: string | null; por: string | null } | null>(null)
  const perfilAtual = atual ? atual.profile_id || '' : ''
  const waAtual = atual ? atual.wa_id : ''
  const nomeAtual = atual ? (atual.name || '') : ''
  useEffect(function() {
    setInfo(null); setCompra(null)
    if (!waAtual) return
    let vivo = true
    if (perfilAtual) supabase.rpc('wa_aluno_info', { p_id: perfilAtual }).then(function(r) { if (vivo && !r.error && r.data) setInfo(r.data as any) })
    supabase.rpc('wa_compra', { p_wa: waAtual, p_profile: perfilAtual || null, p_name: nomeAtual || null }).then(function(r) { if (vivo && !r.error && r.data) setCompra(r.data as any) })
    return function() { vivo = false }
  }, [perfilAtual, waAtual, nomeAtual])
  // Fluxo desta conversa (so admin, conversas do numero de Recuperacao): ver em qual fluxo a pessoa esta, cancelar ou disparar
  const [fluxoConv, setFluxoConv] = useState<FluxosConv | null>(null)
  const [fluxoMenu, setFluxoMenu] = useState(false)
  const [fluxoMenuEsq, setFluxoMenuEsq] = useState<number | null>(null)
  const [fluxoOcupado, setFluxoOcupado] = useState('')
  const [fluxoErro, setFluxoErro] = useState('')
  const fluxoConvAtual = useRef('')
  const fluxoMenuRef = useRef<HTMLDivElement | null>(null)
  const fluxoBotaoRef = useRef<HTMLButtonElement | null>(null)
  const convFluxoId = isAdmin && atual && atual.connection_id ? atual.id : ''
  const guardarFluxos = useCallback(function(convId: string, j: any) {
    if (fluxoConvAtual.current !== convId || !j || !Array.isArray(j.fluxos)) return
    setFluxoConv({ conv: convId, fluxos: j.fluxos, ativos: Array.isArray(j.ativos) ? j.ativos : [], janela: !!j.janela })
  }, [])
  const carregarFluxoConv = useCallback(async function(convId: string) {
    try {
      const r = await fetch('/api/whatsapp/seq/conversa?conv=' + encodeURIComponent(convId), { cache: 'no-store' })
      const j = await r.json().catch(function() { return null })
      if (r.ok) guardarFluxos(convId, j)
    } catch (e) {}
  }, [guardarFluxos])
  useEffect(function() {
    fluxoConvAtual.current = convFluxoId
    setFluxoConv(null); setFluxoMenu(false); setFluxoErro(''); setFluxoOcupado('')
    if (convFluxoId) carregarFluxoConv(convFluxoId)
  }, [convFluxoId, carregarFluxoConv])
  // Chegou ou saiu mensagem nesta conversa: o fluxo pode ter andado, terminado ou parado (atendente escreveu)
  const marcaMsgs = msgs.length ? msgs.length + ':' + msgs[0].id + ':' + msgs[msgs.length - 1].id : ''
  useEffect(function() {
    if (!convFluxoId || !marcaMsgs) return
    const t = setTimeout(function() { carregarFluxoConv(convFluxoId) }, 2500)
    return function() { clearTimeout(t) }
  }, [marcaMsgs, convFluxoId, carregarFluxoConv])
  // Fecha o menu de fluxos ao clicar fora dele ou apertar Esc
  useEffect(function() {
    if (!fluxoMenu) return
    const fora = function(e: MouseEvent) {
      const t = e.target as Node | null
      if (t && ((fluxoMenuRef.current && fluxoMenuRef.current.contains(t)) || (fluxoBotaoRef.current && fluxoBotaoRef.current.contains(t)))) return
      setFluxoMenu(false)
    }
    const esc = function(e: KeyboardEvent) { if (e.key === 'Escape') setFluxoMenu(false) }
    document.addEventListener('mousedown', fora)
    window.addEventListener('keydown', esc)
    return function() { document.removeEventListener('mousedown', fora); window.removeEventListener('keydown', esc) }
  }, [fluxoMenu])
  async function acaoFluxo(corpo: { acao: 'cancelar'; run: string } | { acao: 'disparar'; seq: string }) {
    const convId = convFluxoId
    if (!convId) return
    setFluxoErro(''); setFluxoOcupado(corpo.acao === 'cancelar' ? corpo.run : corpo.seq)
    try {
      const r = await fetch('/api/whatsapp/seq/conversa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conv: convId, ...corpo }) })
      const j = await r.json().catch(function() { return null })
      guardarFluxos(convId, j)
      if (!r.ok) setFluxoErro((j && j.error) || 'Não deu certo. Tente de novo.')
    } catch (e) { setFluxoErro('Sem conexão. Tente de novo.') }
    setFluxoOcupado('')
  }
  function cancelarFluxoConv(r: FluxoAtivoTela) {
    if (!window.confirm('Cancelar o fluxo "' + r.nome + '" desta pessoa?\n\nA pessoa não recebe mais as mensagens desse fluxo.')) return
    acaoFluxo({ acao: 'cancelar', run: r.id })
  }
  function dispararFluxoConv(f: FluxoTela) {
    if (!atual) return
    const outro = fluxoConv ? fluxoConv.ativos.find(function(x) { return x.seq_id !== f.id }) : undefined
    if (!window.confirm('Disparar o fluxo "' + f.nome + '" para ' + nomeDe(atual) + ' agora?\n\nA espera do começo do fluxo é pulada: a primeira mensagem sai em menos de 1 minuto.' + (outro ? '\n\nEssa pessoa continua também no fluxo "' + outro.nome + '".' : ''))) return
    acaoFluxo({ acao: 'disparar', seq: f.id })
  }
  const fmtDia = function(iso: string | null) { if (!iso) return ''; try { return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) } catch (e) { return '' } }
  useEffect(function() {
    if (!atualConexao) return
    setTplsRec(null)
    fetch('/api/whatsapp/templates?connection=' + atualConexao, { cache: 'no-store' }).then(function(r) { return r.json().then(function(j) { return { ok: r.ok, j: j } }) }).then(function(x) { setTplsRec(x.ok ? (x.j.templates || []) : []) }).catch(function() { setTplsRec([]) })
  }, [atualConexao])
  const tplsDaConversa = atualConexao ? tplsRec : tpls
  const janelaAberta = !!(atual && atual.last_inbound_at && Date.now() - new Date(atual.last_inbound_at).getTime() < WIN)
  const canalConv: 'suporte' | 'recuperacao' = atual && atual.connection_id ? 'recuperacao' : 'suporte'
  const carregarRapidas = useCallback(async function(c: 'suporte' | 'recuperacao') {
    try {
      const r = await fetch('/api/whatsapp/rapidas?canal=' + c, { cache: 'no-store' })
      const j = await r.json().catch(function() { return {} })
      if (r.ok && Array.isArray(j.rapidas)) setRapidasDb(function(x) { return { ...x, [c]: j.rapidas } })
    } catch (e) {}
  }, [])
  useEffect(function() { if (atual) carregarRapidas(canalConv) }, [atual ? atual.id : '', canalConv])

  // Soltar um arquivo fora da conversa nao pode abrir o arquivo no navegador (perderia a tela)
  useEffect(function() {
    const bloqueia = function(e: DragEvent) {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0) e.preventDefault()
    }
    window.addEventListener('dragover', bloqueia)
    window.addEventListener('drop', bloqueia)
    return function() { window.removeEventListener('dragover', bloqueia); window.removeEventListener('drop', bloqueia) }
  }, [])

  // Ctrl+V com um print copiado: abre a tela de envio (so quando da para responder)
  useEffect(function() {
    const onPaste = function(e: ClipboardEvent) {
      if (!atual || !janelaAberta || editorImg || gerRapidas) return
      const t = e.target as HTMLElement | null
      const campoOutro = !!t && (t.tagName === 'INPUT' || (t.tagName === 'TEXTAREA' && !t.dataset.msg))
      if (campoOutro) return
      const itens = e.clipboardData ? Array.from(e.clipboardData.items) : []
      const it = itens.find(function(x) { return x.kind === 'file' && /^image\/(png|jpeg)$/.test(x.type) })
      const f = it ? it.getAsFile() : null
      if (!f) return
      e.preventDefault()
      setErro('')
      setEditorImg(f)
    }
    document.addEventListener('paste', onPaste)
    return function() { document.removeEventListener('paste', onPaste) }
  }, [atual ? atual.id : '', janelaAberta, editorImg, gerRapidas])

  // Botao "Colar print" (celular ou quando o Ctrl+V nao funciona)
  async function colarDaAreaDeTransferencia() {
    setErro('')
    try {
      const itens = await (navigator as any).clipboard.read()
      for (const it of itens) {
        const tipo = (it.types as string[]).find(function(t) { return t === 'image/png' || t === 'image/jpeg' })
        if (tipo) { setEditorImg(await it.getType(tipo)); return }
      }
      setErro('Não há nenhum print copiado. Tire o print (ou copie uma imagem) e tente de novo.')
    } catch (e) {
      setErro('Não consegui ler o que foi copiado. Clique no campo de mensagem e use Ctrl+V.')
    }
  }

  function usarRapida(r: { texto: string; id?: string; tem_video?: boolean; itens?: ItemRapidaTela[] }) {
    const primeiro = (atual && atual.name ? atual.name : '').trim().split(/\s+/)[0] || ''
    const comNome = function(t: string) { return t.indexOf('{{nome}}') >= 0 ? t.split('{{nome}}').join(primeiro).replace(/\s+([,.!?])/g, '$1') : t }
    // Botao com lista de itens (texto, audio, imagem, video, documento e pausa): envia um por um, na ordem
    if (r.id && r.itens && r.itens.length && (r.itens.length > 1 || r.itens[0].tipo !== 'texto')) { enviarRapidaItens(r.id, r.itens, comNome); return }
    enviar(undefined, comNome(r.texto))
  }

  // Envia os itens do botao em ordem: texto pelo envio normal, arquivo pelo servidor (que pega o arquivo guardado) e pausa esperando aqui
  async function enviarRapidaItens(rapidaId: string, itens: ItemRapidaTela[], comNome: (t: string) => string) {
    if (!atual || enviando) return
    const conv = atual.id
    setEnviando(true); setErro('')
    try {
      for (let i = 0; i < itens.length; i++) {
        const it = itens[i]
        if (selRef.current !== conv) break
        setProgressoRapida('Enviando ' + (i + 1) + ' de ' + itens.length + '…')
        if (it.tipo === 'pausa') { await new Promise(function(ok) { setTimeout(ok, Math.min(120, Math.max(1, it.s || 1)) * 1000) }); continue }
        const body: any = it.tipo === 'texto' ? { conversationId: conv, text: comNome(it.texto || '') } : { conversationId: conv, media: { rapidaId: rapidaId, indice: i, caption: '' } }
        if (it.tipo === 'texto' && !body.text.trim()) continue
        const r = await fetch('/api/whatsapp/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        const j = await r.json().catch(function() { return {} })
        if (!r.ok) { setErro((j.error || 'Não foi possível enviar.') + ' (item ' + (i + 1) + ' de ' + itens.length + ')'); break }
        await carregarMsgs(conv)
      }
      fetch('/api/whatsapp/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: conv }) }).catch(function() {})
      await carregarMsgs(conv); carregarConvs()
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
    setProgressoRapida('')
    setEnviando(false)
  }
  const horasRestantes = atual && atual.last_inbound_at ? Math.max(0, Math.ceil((WIN - (Date.now() - new Date(atual.last_inbound_at).getTime())) / 3600000)) : 0

  // Texto e mensagens prontas: aparece na hora no chat e o envio acontece por tras (em fila, para manter a ordem)
  function enviar(modelo?: TplSend, pronto?: string) {
    if (!atual) return
    if (modelo) { enviarModelo(modelo); return }
    const conv = atual.id
    const corpo = pronto ? pronto : texto.trim()
    if (!corpo) return
    setErro('')
    const citar = !pronto && respondendo && respondendo.wa_message_id ? respondendo.wa_message_id : undefined
    const tmpId = 'tmp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7)
    const tmp: Msg = { id: tmpId, conversation_id: conv, direction: 'out', sent_by: meuId || null, type: 'text', body: corpo, media_path: null, mime: null, status: 'sending', error: null, created_at: new Date().toISOString(), reply_to_wa_id: citar || null }
    setMsgs(function(l) { return l.concat([tmp]) })
    if (!pronto) { setTexto(''); setRespondendo(null) }
    const body: any = { conversationId: conv, text: corpo }
    if (citar) body.replyTo = citar
    function falhou(msg: string) {
      setMsgs(function(l) { return l.filter(function(m) { return m.id !== tmpId }) })
      if (selRef.current === conv) {
        setErro(msg)
        if (!pronto) setTexto(function(t) { return t ? t : corpo })
      }
    }
    filaEnvio.current = filaEnvio.current.then(async function() {
      try {
        const r = await fetch('/api/whatsapp/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        const j = await r.json().catch(function() { return {} })
        if (!r.ok) { falhou(j.error || 'Nao foi possivel enviar.'); return }
        fetch('/api/whatsapp/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: conv }) }).catch(function() {})
        await carregarMsgs(conv, tmpId)
        carregarConvs()
      } catch (e) { falhou('Sem conexao. Tente de novo.') }
    })
  }

  // Reenvia uma mensagem que falhou (texto ou modelo)
  function reenviar(m: Msg) {
    if (!atual || enviando) return
    setErro('')
    if (m.type === 'template') {
      if (m.template && m.template.name) {
        enviarModelo({ name: m.template.name, language: m.template.language || 'pt_BR', params: m.template.params || [], preview: String(m.body || '').replace(/^📄\s*/, '') })
      } else {
        setErro('Não guardei os dados deste modelo. Escolha o modelo de novo no botão de modelos, ao lado do campo de mensagem.')
        setMostrarTpl(true)
      }
      return
    }
    if (m.type === 'text' && m.body) { enviar(undefined, m.body); return }
    setErro('Este tipo de mensagem não dá para reenviar por aqui. Envie o arquivo de novo.')
  }

  // A lista de emojis fecha ao trocar de conversa, ao clicar fora dela ou com Esc
  useEffect(function() { setReagindo(null) }, [sel])
  useEffect(function() {
    if (!reagindo) return
    function fora(e: MouseEvent) { const t = e.target as HTMLElement | null; if (!t || !t.closest || !t.closest('[role="menu"], button[aria-label="Reagir com emoji"]')) setReagindo(null) }
    function esc(e: KeyboardEvent) { if (e.key === 'Escape') setReagindo(null) }
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', esc)
    return function() { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [reagindo])

  // Reage com emoji a uma mensagem; clicar de novo no mesmo emoji tira a reação
  async function reagir(m: Msg, emoji: string) {
    if (!atual) return
    setReagindo(null); setErro('')
    const antes = m.reacao_out || null
    const novo = antes === emoji ? '' : emoji
    function marcar(v: string | null) { setMsgs(function(old) { return old.map(function(x) { return x.id === m.id ? { ...x, reacao_out: v } : x }) }) }
    marcar(novo || null)
    try {
      const r = await fetch('/api/whatsapp/reagir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: atual.id, messageId: m.id, emoji: novo }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) { marcar(antes); setErro(j.error || 'Não consegui enviar a reação.') }
    } catch (e) { marcar(antes); setErro('Sem conexão. Tente de novo.') }
  }

  async function enviarModelo(modelo: TplSend) {
    if (!atual || enviando) return
    setErro('')
    const body: any = { conversationId: atual.id }
    body.template = { name: modelo.name, language: modelo.language, params: modelo.params, preview: modelo.preview }
    setEnviando(true)
    try {
      const r = await fetch('/api/whatsapp/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setErro(j.error || 'Nao foi possivel enviar.')
      else { setTexto(''); setRespondendo(null); setMostrarTpl(false); fetch('/api/whatsapp/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: atual.id }) }).catch(function() {}); await carregarMsgs(atual.id); carregarConvs() }
    } catch (e) { setErro('Sem conexao. Tente de novo.') }
    setEnviando(false)
  }

  function mimeDe(f: File): string {
    if (f.type === 'application/json' || /\.json$/i.test(f.name)) return 'text/plain'
    if (f.type) return f.type
    const ext = (f.name.split('.').pop() || '').toLowerCase()
    const m: Record<string, string> = { pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', amr: 'audio/amr', mp4: 'video/mp4', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }
    return m[ext] || ''
  }

  // Arrastar e soltar um arquivo na conversa (so quando da para responder)
  function temArquivo(e: React.DragEvent): boolean {
    return !!e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0
  }
  function soltarArquivo(e: React.DragEvent) {
    if (!temArquivo(e)) return
    e.preventDefault()
    arrasteN.current = 0
    setArrastando(false)
    if (!atual) return
    if (!janelaAberta) { setErro('Passaram 24 horas desde a última mensagem do aluno. Envie um modelo aprovado antes de mandar arquivo.'); return }
    if (editorImg || enviando) return
    const lista = e.dataTransfer.files
    if (!lista || lista.length === 0) return
    if (lista.length > 1) setErro('Solte um arquivo por vez. Peguei o primeiro.')
    escolherArquivo(lista[0])
  }

  function escolherArquivo(f: File | null | undefined) {
    if (!f) return
    setErro('')
    const c = classificar(mimeDe(f))
    if ('erro' in c) { setErro(c.erro); return }
    if (f.size > c.max) { setErro('Arquivo grande demais (máximo ' + Math.round(c.max / 1048576) + ' MB para este tipo).'); return }
    // Foto/print: abre a tela de envio onde da para rabiscar e escrever a legenda
    if (/^image\/(jpeg|png)$/.test(mimeDe(f))) { setEditorImg(f); return }
    setAnexo(f)
  }

  // Envia um arquivo (ou audio gravado): sobe direto ao armazenamento e depois manda pelo WhatsApp
  async function enviarArquivo(file: Blob, nome: string, mime: string, legenda: string, voz?: boolean): Promise<boolean> {
    if (!atual || enviando) return false
    setEnviando(true); setErro('')
    let ok = false
    try {
      const u = await fetch('/api/whatsapp/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: atual.id, filename: nome, mime, size: file.size }) })
      const uj = await u.json().catch(function() { return {} })
      if (!u.ok) { setErro(uj.error || 'Não foi possível preparar o envio.'); setEnviando(false); return false }
      const up = await supabase.storage.from('wa-media').uploadToSignedUrl(uj.path, uj.token, file, { contentType: mime })
      if (up.error) { setErro('Não foi possível enviar o arquivo. Tente de novo.'); setEnviando(false); return false }
      const r = await fetch('/api/whatsapp/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: atual.id, replyTo: respondendo && respondendo.wa_message_id ? respondendo.wa_message_id : undefined, media: { path: uj.path, mime, filename: nome, caption: legenda, voz: voz === true } }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setErro(j.error || 'Não foi possível enviar.')
      else { ok = true; setTexto(''); setAnexo(null); setRespondendo(null); fetch('/api/whatsapp/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversationId: atual.id }) }).catch(function() {}); await carregarMsgs(atual.id); carregarConvs() }
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
    setEnviando(false)
    return ok
  }

  async function iniciarGravacao() {
    setErro('')
    // ogg/opus (Firefox) o WhatsApp aceita direto; nos outros navegadores grava e converte para MP3 depois
    const tipos = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
    const tipo = typeof MediaRecorder !== 'undefined' ? tipos.find(function(t) { return MediaRecorder.isTypeSupported(t) }) : undefined
    if (!tipo) { setErro('Este navegador não consegue gravar áudio. Use o clipe 📎 para enviar um arquivo de áudio.'); return }
    let stream: MediaStream
    // Um canal so (mono): e o que o WhatsApp espera numa mensagem de voz
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } as any }) } catch (e) { setErro('Permita o uso do microfone no navegador para gravar.'); return }
    const chunks: Blob[] = []
    const rec = new MediaRecorder(stream, { mimeType: tipo })
    recCancel.current = false
    rec.ondataavailable = function(e) { if (e.data && e.data.size > 0) chunks.push(e.data) }
    rec.onstop = async function() {
      stream.getTracks().forEach(function(t) { t.stop() })
      if (recTimer.current) { clearInterval(recTimer.current); recTimer.current = null }
      setGravando(false)
      if (recCancel.current || chunks.length === 0) return
      const mime = tipo.split(';')[0]
      const bruto = new Blob(chunks, { type: mime })
      if (mime === 'audio/ogg') { enviarArquivo(bruto, 'audio.ogg', 'audio/ogg', '', true); return }
      // Vira OGG/Opus para chegar como audio "gravado na hora" (Chrome/Edge: so troca a embalagem; Safari: codifica)
      try {
        const ogg = await gravacaoParaOgg(bruto, mime)
        if (ogg) { enviarArquivo(new Blob([ogg as any], { type: 'audio/ogg' }), 'audio.ogg', 'audio/ogg', '', true); return }
      } catch (e) {}
      setEnviando(true)
      try {
        const mp3 = await paraMp3(bruto)
        setEnviando(false)
        // voz: true = o servidor converte e manda como audio "gravado na hora"
        enviarArquivo(mp3, 'audio.mp3', 'audio/mpeg', '', true)
      } catch (e) {
        setEnviando(false)
        setErro('Não consegui preparar o áudio gravado. Tente de novo ou envie um arquivo de áudio pelo clipe 📎.')
      }
    }
    recRef.current = rec
    rec.start()
    setSegs(0); setGravando(true)
    recTimer.current = setInterval(function() { setSegs(function(x) { return x + 1 }) }, 1000)
  }
  function pararGravacao(cancelar: boolean) {
    recCancel.current = cancelar
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop()
  }

  // Coloca o emoji no texto, onde esta o cursor (ou no fim)
  function inserirEmoji(e: string) {
    const t = document.querySelector('textarea.at-input[data-msg="1"]') as HTMLTextAreaElement | null
    const ini = t && typeof t.selectionStart === 'number' ? t.selectionStart : texto.length
    const fim2 = t && typeof t.selectionEnd === 'number' ? t.selectionEnd : texto.length
    setTexto(texto.slice(0, ini) + e + texto.slice(fim2))
    const pos = ini + e.length
    setTimeout(function() { const x = document.querySelector('textarea.at-input[data-msg="1"]') as HTMLTextAreaElement | null; if (x) { x.focus(); try { x.setSelectionRange(pos, pos) } catch (err) {} } }, 0)
  }

  async function mudarStatus(novo: 'aberta' | 'resolvida') {
    if (!atual) return
    await supabase.rpc('wa_set_status', { p_conv: atual.id, p_status: novo })
    await carregarConvs()
    if (novo === 'resolvida') setSel(null)
  }

  async function atribuir(userId: string) {
    if (!atual) return
    setErro('')
    const r = await supabase.rpc('wa_assign', { p_conv: atual.id, p_user: userId || null })
    if (r.error) setErro(r.error.message)
    await carregarConvs()
  }
  // O assistente responde nesta conversa se foi ligado nela, ou se esta ligado para todas e ela nao foi desligada
  // Mesma regra do servidor: ligado nesta conversa, ou ligado para todas e ela nao foi desligada de proposito
  // Recuperacao: o Junior atende 24 horas quando a chave dela esta ligada
  function iaOn(c: Conv | null | undefined): boolean { return !!c && (c.ia_ativa === true || (c.ia_humano !== true && (iaGeral || (!!c.connection_id && iaRecup)))) }
  // Em qual chat a conversa aparece: se o assistente esta atendendo ela vai para o chat do Assistente; quando ele passa para a equipe, volta para o chat de origem
  function canalDaConv(c: Conv): Canal { return iaOn(c) ? 'assistente' : (c.connection_id ? 'recuperacao' : 'suporte') }
  useEffect(function() {
    fetch('/api/whatsapp/ia', { cache: 'no-store' }).then(function(r) { return r.ok ? r.json() : null }).then(function(j) { if (j && typeof j.geral === 'boolean') { setIaGeral(j.geral); if (typeof j.recuperacao === 'boolean') setIaRecup(j.recuperacao); if (typeof j.agenda === 'boolean') setIaAgenda({ agenda: j.agenda, inicio: String(j.inicio || '09:00'), fim: String(j.fim || '18:00'), resumo: String(j.resumo || '') }) } }).catch(function() {})
  }, [])
  // Agenda diaria do assistente (ex.: liga sozinho das 8h as 20h, todos os dias); fora disso vale o aviso de horario de atendimento
  async function alternarAgenda() {
    if (!isAdmin) return
    const novo = !iaAgenda.agenda
    const aviso = novo
      ? 'Ligar o Júnior no SUPORTE automaticamente no horário de atendimento (' + (iaAgenda.resumo || (iaAgenda.inicio.slice(0, 2) + 'h às ' + iaAgenda.fim.slice(0, 2) + 'h')) + ', horário de Brasília)? 10 minutos antes de fechar ele avisa que o suporte vai encerrar. Depois do horário ele não responde: o que chegar, ele responde quando o suporte abrir. A Recuperação não muda (24 horas).'
      : 'Desligar o Júnior do suporte no horário de atendimento? A Recuperação não muda.'
    if (!window.confirm(aviso)) return
    setErro('')
    try {
      const r = await fetch('/api/whatsapp/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agenda: novo, inicio: iaAgenda.inicio, fim: iaAgenda.fim }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) { setErro(j.error || 'Não foi possível mudar a agenda do assistente.'); return }
      setIaAgenda({ agenda: novo, inicio: iaAgenda.inicio, fim: iaAgenda.fim, resumo: iaAgenda.resumo })
      fetch('/api/whatsapp/ia', { cache: 'no-store' }).then(function(x) { return x.ok ? x.json() : null }).then(function(y) { if (y && typeof y.geral === 'boolean') setIaGeral(y.geral) }).catch(function() {})
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
  }
  // Junior na Recuperacao (24 horas, todos os dias)
  async function alternarRecup() {
    if (!isAdmin) return
    const novo = !iaRecup
    const aviso = novo
      ? 'Ligar o Júnior no WhatsApp de Recuperação? Ele responde sozinho 24 horas, todos os dias, e já responde quem ficou sem resposta nas últimas 24 horas.'
      : 'Desligar o Júnior no WhatsApp de Recuperação? As conversas em que você ligou o assistente uma a uma continuam com ele.'
    if (!window.confirm(aviso)) return
    setErro('')
    try {
      const r = await fetch('/api/whatsapp/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recuperacao: novo }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setErro(j.error || 'Não foi possível mudar o Júnior da Recuperação.')
      else setIaRecup(novo)
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
  }
  async function alternarIAGeral() {
    if (!isAdmin) return
    const novo = !iaGeral
    const aviso = novo
      ? 'Ligar o assistente de IA em TODAS as conversas (suporte e recuperação, inclusive as novas)? Ele passa a responder sozinho. Você pode desligar em uma conversa específica quando quiser.'
      : 'Desligar o assistente de IA geral? As conversas em que você ligou o assistente manualmente continuam com ele.'
    if (!window.confirm(aviso)) return
    setErro('')
    try {
      const r = await fetch('/api/whatsapp/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ geral: novo }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setErro(j.error || 'Não foi possível mudar o assistente geral.')
      else setIaGeral(novo)
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
  }
  // Assistente de IA: so o admin liga/desliga (o servidor tambem confere)
  async function alternarIA(ids: string[], ativo: boolean) {
    if (!isAdmin || ids.length === 0) return
    setErro('')
    setConvs(function(l) { return l.map(function(x) { return ids.indexOf(x.id) >= 0 ? { ...x, ia_ativa: ativo, ia_humano: !ativo } : x }) })
    try {
      const r = await fetch('/api/whatsapp/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, ativo }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) { setErro(j.error || 'Não foi possível mudar o assistente.'); await carregarConvs() }
    } catch (e) { setErro('Sem conexão. Tente de novo.'); await carregarConvs() }
  }
  // Acoes em massa: vale so para as conversas que estao na lista (e marcadas) neste momento
  async function arquivarConversas(ids: string[], valor: boolean) {
    if (!ids.length) return
    setMenuCtx(null)
    // Na tela ja some/aparece na hora; se o servidor recusar, volta como estava
    setConvs(function(l) { return l.map(function(c) { return ids.indexOf(c.id) >= 0 ? { ...c, arquivada: valor } : c }) })
    if (valor && sel && ids.indexOf(sel) >= 0) setSel(null)
    const r = await supabase.rpc('wa_set_arquivada_many', { p_convs: ids, p_val: valor })
    if (r.error) { setErro('Não foi possível ' + (valor ? 'arquivar' : 'tirar dos arquivados') + ': ' + r.error.message); await carregarConvs() }
  }
  function abrirMenuConv(x: number, y: number, c: Conv) {
    const w = typeof window !== 'undefined' ? window.innerWidth : 400
    const h = typeof window !== 'undefined' ? window.innerHeight : 800
    setMenuCtx({ x: Math.max(8, Math.min(x, w - 220)), y: Math.max(8, Math.min(y, h - 70)), id: c.id, arq: !!c.arquivada })
  }

  async function acaoMassa(tipo: 'finalizar' | 'reabrir' | 'transferir' | 'arquivar' | 'desarquivar') {
    const ids = lista.filter(function(c) { return marcadas[c.id] }).map(function(c) { return c.id })
    if (ids.length === 0 || acaoRodando) return
    const n = ids.length
    const plural = n === 1 ? 'conversa' : 'conversas'
    let pergunta = ''
    if (tipo === 'arquivar' || tipo === 'desarquivar') {
      if (!window.confirm((tipo === 'arquivar' ? 'Arquivar ' : 'Tirar dos arquivados ') + n + ' ' + plural + '?')) return
      await arquivarConversas(ids, tipo === 'arquivar')
      setMarcadas({}); setModoSel(false)
      return
    }
    if (tipo === 'finalizar') pergunta = 'Finalizar ' + n + ' ' + plural + '?'
    else if (tipo === 'reabrir') pergunta = 'Reabrir ' + n + ' ' + plural + '?'
    else {
      if (destino === '__') return
      pergunta = 'Transferir ' + n + ' ' + plural + ' para ' + (destino ? primeiroNome(destino) : 'a fila de espera') + '?'
    }
    if (!window.confirm(pergunta)) return
    setAcaoRodando(true); setErro(''); setAcaoMsg('')
    try {
      if (tipo === 'transferir') {
        const r = await supabase.rpc('wa_assign_many', { p_convs: ids, p_user: destino || null })
        if (r.error) setAcaoMsg('⚠ ' + r.error.message)
        else {
          const d = (r.data || {}) as any
          setAcaoMsg('✓ ' + (d.ok || 0) + ' transferida(s)' + (d.falhou ? ' · ' + d.falhou + ' não foi possível' + (d.erro ? ' (' + d.erro + ')' : '') : ''))
        }
      } else {
        const novo = tipo === 'finalizar' ? 'resolvida' : 'aberta'
        const r = await supabase.rpc('wa_set_status_many', { p_convs: ids, p_status: novo })
        if (r.error) setAcaoMsg('⚠ ' + r.error.message)
        else {
          const d = (r.data || {}) as any
          setAcaoMsg('✓ ' + (d.ok || 0) + (tipo === 'finalizar' ? ' finalizada(s)' : ' reaberta(s)'))
          if (sel && ids.indexOf(sel) >= 0) setSel(null)
        }
      }
    } catch (e) { setAcaoMsg('⚠ Sem conexão. Tente de novo.') }
    await carregarConvs()
    setMarcadas({}); setModoSel(false); setDestino('__')
    setAcaoRodando(false)
  }

  function primeiroNome(id: string | null): string {
    if (!id) return 'Em espera'
    if (nomes[id]) return nomes[id]
    const p = pessoas.find(function(x) { return x.id === id })
    return p ? (p.nome.split(' ')[0] || p.email) : 'Atendente'
  }

  const termo = busca.trim()
  const buscaAtiva = termo.length >= 2
  useEffect(function() {
    if (!buscaAtiva || !staff) { setAchadas([]); setTrechos({}); setBuscando(false); return }
    let vivo = true
    setBuscando(true)
    const t = setTimeout(async function() {
      try {
        const limpo = termo.replace(/[%_\\,()]/g, ' ').replace(/\s+/g, ' ').trim()
        if (!limpo) { if (vivo) { setAchadas([]); setTrechos({}); setBuscando(false) } return }
        const digitos = termo.replace(/\D/g, '')
        const q1 = supabase.from('wa_conversations').select('*').or('name.ilike.%' + limpo + '%,profile_label.ilike.%' + limpo + '%').order('last_message_at', { ascending: false }).limit(40)
        const q2 = digitos.length >= 4 ? supabase.from('wa_conversations').select('*').ilike('wa_id', '%' + digitos + '%').order('last_message_at', { ascending: false }).limit(40) : Promise.resolve({ data: [] as any[], error: null })
        const q3 = supabase.from('wa_messages').select('conversation_id, body, created_at').ilike('body', '%' + limpo + '%').order('created_at', { ascending: false }).limit(80)
        const [r1, r2, r3] = await Promise.all([q1, q2, q3])
        const porId: Record<string, Conv> = {}
        const ordem: string[] = []
        const add = function(c: Conv) { if (!porId[c.id]) { porId[c.id] = c; ordem.push(c.id) } }
        ;((r1.data || []) as Conv[]).forEach(add)
        ;((r2.data || []) as Conv[]).forEach(add)
        const tr: Record<string, string> = {}
        const idsMsg: string[] = []
        ;((r3.data || []) as any[]).forEach(function(m) {
          if (!tr[m.conversation_id]) {
            const corpo = String(m.body || '').replace(/\s+/g, ' ')
            const i = corpo.toLowerCase().indexOf(limpo.toLowerCase())
            const ini = Math.max(0, i - 25)
            tr[m.conversation_id] = (ini > 0 ? '…' : '') + corpo.slice(ini, ini + 90) + (corpo.length > ini + 90 ? '…' : '')
            idsMsg.push(m.conversation_id)
          }
        })
        const faltam = idsMsg.filter(function(id) { return !porId[id] })
        if (faltam.length) {
          const r4 = await supabase.from('wa_conversations').select('*').in('id', faltam.slice(0, 60))
          ;((r4.data || []) as Conv[]).forEach(add)
        }
        if (!vivo) return
        const todas = ordem.map(function(id) { return porId[id] })
        // conversas achadas pelo nome/numero primeiro; depois as achadas pela frase (da mais recente para a mais antiga)
        setAchadas(todas)
        setTrechos(tr)
        // deixa as achadas disponiveis para abrir o chat (mesmo as mais antigas que a lista)
        setConvs(function(l) { const tem: Record<string, boolean> = {}; l.forEach(function(x) { tem[x.id] = true }); const novas = todas.filter(function(x) { return !tem[x.id] }); return novas.length ? l.concat(novas) : l })
        setBuscando(false)
      } catch (e) { if (vivo) setBuscando(false) }
    }, 350)
    return function() { vivo = false; clearTimeout(t) }
  }, [termo, staff])

  const lista = useMemo(function() {
    return buscaAtiva ? achadas.map(function(a) { return convs.find(function(c) { return c.id === a.id }) || a }) : convs.filter(function(c) {
      if (canalDaConv(c) !== canal) return false
      // Arquivadas ficam so na aba Arquivadas (finalizadas ou nao); nas outras abas nao aparecem
      if ((aba === 'arquivadas') !== !!c.arquivada) return false
      if (aba === 'arquivadas') {
        // sem mais filtros
      } else if (aba === 'naolidas') {
        // Nao lidas: todas as conversas abertas com mensagem nova, de qualquer atendente (que voce pode ver)
        if (c.status === 'resolvida' || !(c.unread > 0)) return false
      } else {
        if ((aba === 'abertas') !== (c.status !== 'resolvida')) return false
        if (filtro === 'sem' && c.assigned_to) return false
        if (filtro !== 'todas' && filtro !== 'sem' && c.assigned_to !== filtro) return false
      }
      const q = busca.trim().toLowerCase()
      if (!q) return true
      return nomeDe(c).toLowerCase().indexOf(q) >= 0 || c.wa_id.indexOf(q.replace(/\D/g, '') || '§') >= 0 || (c.profile_label || '').toLowerCase().indexOf(q) >= 0
    })
  }, [buscaAtiva, achadas, convs, canal, aba, filtro, busca, iaGeral, iaRecup])
  const naoLidasCanal = function(k: Canal) { return convs.reduce(function(n, c) { return n + (canalDaConv(c) === k && c.status !== 'resolvida' && !c.arquivada ? c.unread : 0) }, 0) }
  const abertasCanal = function(k: Canal) { return convs.filter(function(c) { return canalDaConv(c) === k && c.status !== 'resolvida' && !c.arquivada }).length }
  const totalNaoLidas = convs.reduce(function(n, c) { return n + (c.status !== 'resolvida' && !c.arquivada ? c.unread : 0) }, 0)

  // ===== Velocidade no celular =====
  // Digitar uma letra refaz a tela inteira. Para a lista de conversas e as mensagens nao serem redesenhadas a cada letra,
  // elas ficam guardadas (useMemo) e so se refazem quando os dados delas mudam. Os botoes chamam as funcoes mais novas por aqui.
  const hnd = useRef<any>({})
  hnd.current = { abrir: abrir, marcarNaoLida: marcarNaoLida, reagir: reagir, reenviar: reenviar, abrirMenuConv: abrirMenuConv }
  const listaJSX = useMemo(function() {
    return lista.map(function(c) {
              const on = c.id === sel
              return (
                <div key={c.id} className={'at-item' + (on ? ' at-on' : '')}
                  onContextMenu={function(e) { e.preventDefault(); hnd.current.abrirMenuConv(e.clientX, e.clientY, c) }}
                  onTouchStart={function(e) { lpFeito.current = false; const t = e.touches[0]; const x = t.clientX, y = t.clientY; clearTimeout(lpTimer.current); lpTimer.current = setTimeout(function() { lpFeito.current = true; hnd.current.abrirMenuConv(x, y, c) }, 550) }}
                  onTouchMove={function() { clearTimeout(lpTimer.current) }}
                  onTouchEnd={function() { clearTimeout(lpTimer.current) }}
                  onTouchCancel={function() { clearTimeout(lpTimer.current) }}
                  onClick={function() { if (lpFeito.current) { lpFeito.current = false; return } if (modoSel) setMarcadas(function(m) { const n = { ...m }; if (n[c.id]) delete n[c.id]; else n[c.id] = true; return n }); else { if (buscaAtiva && canalDaConv(c) !== canal) setCanal(canalDaConv(c)); hnd.current.abrir(c) } }} style={{ display: 'flex', gap: 12, padding: '12px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)', background: modoSel && marcadas[c.id] ? 'rgba(22,163,74,0.10)' : undefined, alignItems: modoSel ? 'center' : undefined }}>
                  {modoSel && <input type="checkbox" readOnly checked={!!marcadas[c.id]} style={{ width: 18, height: 18, flexShrink: 0, pointerEvents: 'none' }} />}
                  <Avatar c={c} size={44} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ fontWeight: c.unread > 0 ? 800 : 600, fontSize: 14, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeDe(c)}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        {!(c.unread > 0) && !modoSel && <button title="Marcar como não lida" aria-label="Marcar como não lida" onClick={function(e) { e.stopPropagation(); hnd.current.marcarNaoLida(c.id) }} style={{ cursor: 'pointer', border: 0, background: 'transparent', color: 'var(--muted2)', fontSize: 15, padding: 0, lineHeight: 1 }}><i className="ti ti-mail" /></button>}
                        <div style={{ fontSize: 11.5, fontWeight: c.unread > 0 ? 700 : 500, color: c.unread > 0 ? '#16a34a' : 'var(--muted2)', fontVariantNumeric: 'tabular-nums' }}>{hora(c.last_message_at)}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                      <div style={{ fontSize: 12.5, color: buscaAtiva && trechos[c.id] ? 'var(--text)' : 'var(--muted2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{buscaAtiva && trechos[c.id] ? '💬 ' + trechos[c.id] : c.last_text}</div>
                      {c.unread > 0 && <span className="at-n" style={{ background: '#16a34a', minWidth: 20, height: 20 }}>{c.unread}</span>}
                    </div>
                    {((isAdmin || !c.assigned_to) || iaOn(c)) && (
                      <div className="at-meta" style={{ gap: 10 }}>
                        {(isAdmin || !c.assigned_to) && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: c.assigned_to ? 'var(--muted2)' : '#b45309' }}><i className={'ti ti-' + (c.assigned_to ? 'user' : 'hourglass')} />{c.assigned_to ? primeiroNome(c.assigned_to) : 'Em espera'}</span>}
                        {iaOn(c) && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#7c3aed' }}><i className="ti ti-robot" />Assistente</span>}
                      </div>
                    )}
                    {c.profile_label && <div className="at-meta" style={{ color: 'var(--accent)' }}><i className="ti ti-school" /><span>{c.profile_label}</span></div>}
                  </div>
                </div>
              )
            })
  }, [lista, sel, modoSel, marcadas, buscaAtiva, trechos, isAdmin, nomes, pessoas, iaGeral, iaRecup, canal])
  const msgsJSX = useMemo(function() {
    if (!atual) return null
    const vis = semSobras(msgs) // sem o aviso que sobra quando chegam varias fotos juntas
    return vis.map(function(m, i) {
                  const novoDia = i === 0 || new Date(vis[i - 1].created_at).toDateString() !== new Date(m.created_at).toDateString()
                  const meu = m.direction === 'out'
                  const primeiroGrupo = novoDia || i === 0 || vis[i - 1].direction !== m.direction || vis[i - 1].type === 'system'
                  // Foto que faz parte de um album ja mostrado na primeira foto: nao aparece sozinha
                  if (i > 0 && mesmoAlbum(vis[i - 1], m)) return null
                  const album: Msg[] = [m]
                  while (i + album.length < vis.length && mesmoAlbum(album[album.length - 1], vis[i + album.length])) album.push(vis[i + album.length])
                  const ultimaDoAlbum = album[album.length - 1]
                  if (m.type === 'system') return <div key={m.id} className="at-sys" style={{ alignSelf: 'center', textAlign: 'center', fontSize: 12.5, margin: '8px 0', maxWidth: '85%' }}>{m.body}</div>
                  return (
                    <div key={m.id} style={{ display: 'flex', flexDirection: 'column', marginTop: primeiroGrupo && !novoDia ? 6 : 0 }}>
                      {novoDia && <div className="at-dia" style={{ alignSelf: 'center', margin: '10px 0' }}>{diaMsg(m.created_at)}</div>}
                      <div className="at-bolha" style={{ alignSelf: meu ? 'flex-end' : 'flex-start', display: 'flex', flexDirection: meu ? 'row-reverse' : 'row', alignItems: 'center', gap: 4, maxWidth: '100%' }}>
                      <div id={m.wa_message_id ? 'msg-' + m.wa_message_id : undefined} className={'at-m ' + (meu ? 'at-m-out' : 'at-m-in') + (primeiroGrupo ? ' at-tail' : '')} style={{ maxWidth: 'min(78%, 520px)', padding: '7px 10px 5px', fontSize: 14, lineHeight: 1.4, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
                        {meu && !m.sent_by && m.type === 'text' && <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.7, marginBottom: 2 }}>🤖 Resposta automática</div>}
                        {meu && m.sent_by && <div style={{ fontSize: 12, fontWeight: 800, opacity: 0.75, marginBottom: 3 }}>👤 {nomes[m.sent_by] || 'Atendente'}</div>}
                        {m.reply_to_wa_id && (function() {
                          const q = msgs.find(function(x) { return x.wa_message_id === m.reply_to_wa_id })
                          return (
                            <div onClick={function() { const el = document.getElementById('msg-' + m.reply_to_wa_id); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }) }} style={{ cursor: q ? 'pointer' : 'default', borderLeft: '3px solid #16a34a', background: 'rgba(0,0,0,0.06)', borderRadius: 6, padding: '4px 8px', marginBottom: 5, fontSize: 12.5, lineHeight: 1.3 }}>
                              <div style={{ fontWeight: 800, fontSize: 11.5, color: '#15803d' }}>{q ? (q.direction === 'out' ? (q.sent_by ? (nomes[q.sent_by] || 'Atendente') : 'Resposta automática') : nomeDe(atual as Conv)) : 'Mensagem'}</div>
                              <div style={{ opacity: 0.8, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any }}>{q ? resumo(q) : 'Mensagem anterior'}</div>
                            </div>
                          )
                        })()}
                        {album.length > 1
                          ? <Album fotos={album} aberto={!!albunsAbertos[m.id]} onAbrir={function() { setAlbunsAbertos(function(a) { return { ...a, [m.id]: true } }) }} onFoto={setFoto} />
                          : <Midia m={m} onFoto={setFoto} />}
                        {m.type !== 'audio' && m.body && <div><Texto t={corpoVisivel(m.body)} /></div>}
                        {m.type === 'template' && m.template && m.template.name && (function() {
                          // O botão do modelo não vem na mensagem salva: busca na lista de modelos e mostra igual ao WhatsApp
                          const mt = (tplsDaConversa || []).find(function(x) { return x.name === m.template!.name })
                          if (!mt || !mt.buttons || mt.buttons.length === 0) return null
                          return (
                            <div style={{ marginTop: 6, borderTop: '1px solid rgba(0,0,0,0.12)' }}>
                              {mt.buttons.map(function(bt, k) { return <div key={k} style={{ textAlign: 'center', padding: '8px 4px', fontWeight: 700, fontSize: 14, color: '#0b6fb8', borderTop: k > 0 ? '1px solid rgba(0,0,0,0.08)' : 'none' }}><i className="ti ti-external-link" style={{ marginRight: 6 }} />{bt}</div> })}
                            </div>
                          )
                        })()}
                        {m.type !== 'audio' && acharLinks(m.body).map(function(u) { return <LinkPrev key={u} url={u} /> })}
                        {!m.media_path && m.type !== 'text' && m.type !== 'template' && !m.body && <div style={{ opacity: 0.7 }}>[{m.type}]</div>}
                        <div style={{ fontSize: 10.5, opacity: 0.65, textAlign: 'right', marginTop: 2 }}>{album.length > 1 ? album.length + ' fotos · ' : ''}{horaMsg(ultimaDoAlbum.created_at)} {meu && <Tick s={ultimaDoAlbum.status} />}</div>
                        {m.status === 'failed' && m.error && <div style={{ fontSize: 11.5, color: '#b91c1c' }}>{m.error}</div>}
                        {m.status === 'failed' && /part of an experiment/i.test(m.error || '') && <div style={{ fontSize: 11.5, color: '#92400e', marginTop: 2 }}>A Meta bloqueou modelos de marketing para este número (experimento dela). Não há como contornar: fale com a pessoa por outro canal e peça para ela mandar uma mensagem primeiro.</div>}
                        {meu && m.status === 'failed' && (m.type === 'text' || m.type === 'template') && <button onClick={function() { hnd.current.reenviar(m) }} disabled={enviando} style={{ cursor: enviando ? 'not-allowed' : 'pointer', marginTop: 4, border: '1px solid #b91c1c', background: '#fff', color: '#b91c1c', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 800, opacity: enviando ? 0.6 : 1 }}>↻ Reenviar</button>}
                      </div>
                      {m.wa_message_id && janelaAberta && <button className="at-resp" title="Responder esta mensagem" onClick={function() { setRespondendo(m); const t = document.querySelector('textarea.at-input') as HTMLTextAreaElement | null; if (t) t.focus() }} style={{ cursor: 'pointer', border: 0, background: 'var(--surface2)', color: 'var(--muted2)', borderRadius: '50%', width: 28, height: 28, fontSize: 14, flexShrink: 0 }}>↩</button>}
                      {m.wa_message_id && janelaAberta && m.type !== 'template' && (
                        <div style={{ position: 'relative', flexShrink: 0 }}>
                          <button className={'at-resp' + (reagindo === m.id ? ' on' : '')} title="Reagir com emoji" aria-label="Reagir com emoji" onClick={function() { setReagindo(reagindo === m.id ? null : m.id) }} style={{ cursor: 'pointer', border: 0, background: 'var(--surface2)', color: 'var(--muted2)', borderRadius: '50%', width: 28, height: 28, fontSize: 16, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><i className="ti ti-mood-smile" /></button>
                          {reagindo === m.id && (
                            <div role="menu" style={{ position: 'absolute', bottom: 34, [meu ? 'right' : 'left']: 0, zIndex: 20, display: 'flex', gap: 2, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 999, padding: '4px 6px', boxShadow: '0 6px 20px rgba(0,0,0,0.18)', whiteSpace: 'nowrap' }}>
                              {EMOJIS_REACAO.map(function(e) {
                                return <button key={e} type="button" role="menuitem" title={m.reacao_out === e ? 'Tirar reação' : 'Reagir com ' + e} onClick={function() { hnd.current.reagir(m, e) }} style={{ cursor: 'pointer', border: 0, borderRadius: '50%', width: 34, height: 34, fontSize: 20, lineHeight: 1, background: m.reacao_out === e ? 'rgba(22,163,74,0.18)' : 'transparent' }}>{e}</button>
                              })}
                            </div>
                          )}
                        </div>
                      )}
                      </div>
                      {(m.reacao_in || m.reacao_out) && (
                        <div style={{ alignSelf: meu ? 'flex-end' : 'flex-start', margin: meu ? '-8px 12px 4px 0' : '-8px 0 4px 12px', position: 'relative', zIndex: 1, display: 'inline-flex', gap: 2, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 999, padding: '1px 6px', fontSize: 14, lineHeight: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.12)' }}>
                          {m.reacao_in && <span title={'Reação de ' + nomeDe(atual as Conv)}>{m.reacao_in}</span>}
                          {m.reacao_out && <span title="Sua reação (clique para tirar)" onClick={function() { hnd.current.reagir(m, m.reacao_out as string) }} style={{ cursor: 'pointer' }}>{m.reacao_out}</span>}
                        </div>
                      )}
                    </div>
                  )
                })
  }, [msgs, nomes, janelaAberta, atual, tplsDaConversa, reagindo, enviando, albunsAbertos])

  if (staff === null) return <div style={{ padding: 24, color: 'var(--muted2)' }}>Carregando…</div>
  if (!staff) return <div style={{ padding: 24, color: 'var(--text)' }}>Este menu é só para a equipe de atendimento.</div>

  return (
    <div style={{ height: 'calc(100vh - 56px)', minHeight: 480, display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      {editorImg && atual && <EditorImagem blob={editorImg} enviando={enviando} erro={erro} onCancel={function() { setEditorImg(null); setErro('') }} onSend={async function(img, leg) { const ok = await enviarArquivo(img, 'print.jpg', 'image/jpeg', leg); if (ok) setEditorImg(null) }} />}
        {gerRapidas && isAdmin && <GerenciarRapidas canal={canalConv} lista={(rapidasDb[canalConv] || []) as Rapida[]} onClose={function() { setGerRapidas(false) }} onChanged={function() { carregarRapidas(canalConv) }} />}
        {foto && (
        <div onClick={function() { setFoto(null) }} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <button onClick={function() { setFoto(null) }} title="Fechar" style={{ position: 'absolute', top: 14, right: 14, width: 44, height: 44, borderRadius: '50%', border: 0, background: 'rgba(255,255,255,0.18)', color: '#fff', fontSize: 28, lineHeight: 1, cursor: 'pointer' }}>×</button>
          <img src={foto} alt="Imagem" onClick={function(e) { e.stopPropagation() }} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8 }} />
        </div>
      )}
      {menuCtx && (
        <div onClick={function() { setMenuCtx(null) }} onContextMenu={function(e) { e.preventDefault(); setMenuCtx(null) }} style={{ position: 'fixed', inset: 0, zIndex: 9999 }}>
          <div onClick={function(e) { e.stopPropagation() }} style={{ position: 'fixed', left: menuCtx.x, top: menuCtx.y, minWidth: 200, background: 'var(--surface)', border: '1px solid var(--border2)', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.25)', padding: 6 }}>
            <button onClick={function() { arquivarConversas([menuCtx.id], !menuCtx.arq) }} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', cursor: 'pointer', border: 0, background: 'transparent', color: 'var(--text)', fontWeight: 700, fontSize: 14, padding: '11px 12px', borderRadius: 8, textAlign: 'left' }}>
              {menuCtx.arq ? 'Tirar dos arquivados' : 'Arquivar'}
            </button>
          </div>
        </div>
      )}
      <style>{`
        .at-wrap { flex: 1; min-height: 0; display: flex; }
        .at-list { width: 340px; flex-shrink: 0; border-right: 1px solid var(--border); display: flex; flex-direction: column; background: var(--surface); }
        /* Computador: a largura da lista e a que a pessoa escolheu arrastando a barrinha (--at-larg, components/whatsapp/BarraLargura.tsx).
           Sem escolha: 400px (340px em tela menor). A lista nunca fica com menos de 340px, e arrastando a conversa nunca fica com menos de 480px. */
        .at-wrap { --at-padrao: 340px; }
        .at-puxa { display: none; }
        @media (min-width: 1200px) { .at-wrap { --at-padrao: 400px; } }
        @media (min-width: 761px) {
          .at-list { width: clamp(340px, var(--at-larg, var(--at-padrao)), max(340px, calc(100% - 480px))); }
          .at-puxa { display: block; position: relative; z-index: 6; flex: 0 0 12px; margin: 0 -10px 0 -2px; cursor: col-resize; touch-action: none; outline: none; }
          .at-puxa::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 3px; background: #16a34a; opacity: 0; transition: opacity .12s; }
          .at-puxa span { position: absolute; top: 50%; left: 1.5px; transform: translate(-50%, -50%); width: 5px; height: 40px; border-radius: 12px; background: var(--border2); color: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; transition: width .12s, background .12s; }
          .at-puxa svg { flex: 0 0 16px; opacity: 0; }
          .at-puxa:hover::before, .at-puxa:focus-visible::before, .at-puxa.on::before { opacity: 1; }
          .at-puxa:hover span, .at-puxa:focus-visible span, .at-puxa.on span { width: 24px; background: #16a34a; }
          .at-puxa:hover svg, .at-puxa:focus-visible svg, .at-puxa.on svg { opacity: 1; }
        }
        .at-chat { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .at-back { display: none; }
        .at-head { padding: 10px 14px; background: var(--surface); border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .at-head-info { flex: 1 1 180px; min-width: 0; }
        .at-head-acoes { display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; }
        .at-head-acoes > * { flex: 0 0 auto; }
        /* Computador: botoes sempre inteiros e lado a lado, sem barra de arrastar (pedido do Breno, 16/12/2026).
           Ficam logo depois do nome (nao colados na borda direita, que cortava o Finalizar). Se nao couberem, descem juntos para a linha de baixo. */
        /* O nome cede espaco (ate 230px) para os botoes ficarem na mesma linha; se a conversa for estreita demais para isso, volta a 380px e eles descem. */
        @media (min-width: 761px) { .at-head-info { flex: 0 1 auto; max-width: min(380px, max(calc(100% - 476px), calc((706px - 100%) * 999))); } }
        .at-head-sub { font-size: 12px; color: var(--muted2); line-height: 1.45; }
        @media (max-width: 760px) { .at-head-acoes { flex: 1 1 100%; padding-left: 0; } .at-head-acoes > * { flex: 0 0 auto; } }
        .at-item:hover { background: var(--surface2); }
        .at-resp { opacity: 0; transition: opacity .12s; }
        .at-bolha:hover .at-resp, .at-resp:focus, .at-resp.on { opacity: 1; }
        @media (hover: none) { .at-resp { opacity: 0.55; } }
        .at-msgs { background-color: #efeae2; background-image: ${PAPEL_CLARO}; background-size: 260px 260px; }
        [data-theme='dark'] .at-msgs { background-color: #0b141a; background-image: ${PAPEL_ESCURO}; }
        .at-head { box-shadow: 0 1px 4px rgba(0,0,0,0.08); position: relative; z-index: 2; background: var(--surface2); }
        .at-b { cursor: pointer; display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--border2); background: var(--surface); color: var(--text); border-radius: 10px; padding: 7px 12px; font-weight: 700; font-size: 12.5px; white-space: nowrap; transition: background .15s, border-color .15s; font-family: inherit; }
        .at-b:hover { background: var(--surface2); }
        .at-b .ti { font-size: 15px; }
        .at-b-ok { border-color: #16a34a; background: #16a34a; color: #fff; font-weight: 800; }
        .at-b-ok:hover { background: #15803d; border-color: #15803d; }
        .at-b-ia { border-color: #7c3aed; background: #7c3aed; color: #fff; }
        .at-b-ia:hover { background: #6d28d9; border-color: #6d28d9; }
        .at-b:disabled { opacity: .5; cursor: not-allowed; }
        .at-b:focus-visible, .at-tab:focus-visible, .at-seg button:focus-visible, .at-ico:focus-visible, .at-sw:focus-visible { outline: 2px solid #16a34a; outline-offset: 2px; }
        .at-top { padding: 12px 20px; border-bottom: 1px solid var(--border); background: var(--surface); display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .at-logo { width: 36px; height: 36px; border-radius: 10px; background: rgba(22,163,74,0.12); color: #16a34a; display: inline-flex; align-items: center; justify-content: center; font-size: 21px; }
        .at-status { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 700; color: var(--muted2); }
        .at-status i { width: 8px; height: 8px; border-radius: 99px; display: inline-block; }
        .at-tabs { display: flex; gap: 2px; padding: 0 14px; border-bottom: 1px solid var(--border); background: var(--surface); overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; touch-action: pan-x; -webkit-overflow-scrolling: touch; scrollbar-width: none; flex-shrink: 0; }
        .at-tab { flex-shrink: 0; }
        .at-tabs::-webkit-scrollbar { display: none; }
        .at-tab { cursor: pointer; display: inline-flex; align-items: center; gap: 7px; border: 0; background: transparent; color: var(--muted2); padding: 12px 12px 10px; font-weight: 700; font-size: 13.5px; white-space: nowrap; border-bottom: 2px solid transparent; margin-bottom: -1px; font-family: inherit; transition: color .15s, border-color .15s; }
        .at-tab .ti { font-size: 17px; }
        .at-tab:hover { color: var(--text); }
        .at-tab.on { color: #15803d; border-bottom-color: #16a34a; }
        [data-theme='dark'] .at-tab.on { color: #4ade80; border-bottom-color: #22c55e; }
        .at-seg { display: flex; gap: 2px; padding: 3px; background: var(--surface2); border-radius: 11px; }
        .at-seg button { flex: 1; min-width: 0; cursor: pointer; border: 0; background: transparent; color: var(--muted2); border-radius: 8px; padding: 7px 6px; font-weight: 700; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: inline-flex; align-items: center; justify-content: center; gap: 5px; font-family: inherit; transition: background .15s, color .15s; }
        .at-seg button:hover { color: var(--text); }
        /* Abas da lista: se a coluna for estreita, a ultima desce em vez de uma cobrir a outra */
        .at-abas { flex-wrap: wrap; }
        .at-abas button { min-width: max-content; }
        .at-seg button.at-arq { flex: 0 1 auto; opacity: .75; padding: 7px 8px; font-size: 11.5px; }
        .at-seg button.at-arq.on { opacity: 1; }
        .at-seg button.on { background: var(--surface); color: var(--text); box-shadow: 0 1px 3px rgba(0,0,0,0.12); }
        .at-seg .ti { font-size: 15px; }
        .at-n { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px; font-size: 11px; font-weight: 800; background: #ef4444; color: #fff; box-sizing: border-box; }
        .at-cnt { font-weight: 600; opacity: .7; }
        .at-busca { position: relative; }
        .at-busca .ti { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--muted2); font-size: 16px; pointer-events: none; }
        .at-busca .at-input { padding-left: 34px; }
        .at-ias { border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
        .at-ia-linha { display: flex; align-items: center; gap: 10px; padding: 8px 10px; font-size: 12.5px; font-weight: 700; color: var(--text); }
        .at-ia-linha + .at-ia-linha { border-top: 1px solid var(--border); }
        .at-ia-linha .ti { font-size: 16px; color: #7c3aed; }
        .at-ia-linha small { display: block; font-size: 11.5px; font-weight: 600; color: var(--muted2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .at-sw { position: relative; flex-shrink: 0; width: 36px; height: 20px; border-radius: 99px; border: 0; padding: 0; cursor: pointer; background: var(--border2); transition: background .2s; }
        .at-sw::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 99px; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,0.3); transition: transform .2s cubic-bezier(.2,.8,.2,1); }
        .at-sw.on { background: #7c3aed; }
        .at-sw.on::after { transform: translateX(16px); }
        .at-ico { cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 36px; min-width: 36px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--border2); background: var(--surface); color: var(--text); font-size: 13px; font-weight: 700; font-family: inherit; white-space: nowrap; transition: background .15s; }
        .at-ico:hover { background: var(--surface2); }
        .at-ico.on { background: rgba(22,163,74,0.12); border-color: #16a34a; color: #15803d; }
        .at-ico .ti { font-size: 18px; }
        .at-meta { display: flex; align-items: center; gap: 4px; font-size: 11.5px; font-weight: 700; margin-top: 3px; min-width: 0; }
        .at-meta .ti { font-size: 13px; flex-shrink: 0; }
        .at-meta span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .at-vazio { text-align: center; max-width: 340px; padding: 24px; }
        .at-vazio-ico { width: 64px; height: 64px; margin: 0 auto 16px; border-radius: 18px; background: var(--surface); color: #16a34a; display: flex; align-items: center; justify-content: center; font-size: 34px; box-shadow: 0 6px 18px rgba(0,0,0,0.10); }
        .at-list ::selection, .at-chat ::selection { background: rgba(22,163,74,0.25); }
        .at-list ::-webkit-scrollbar, .at-msgs::-webkit-scrollbar { width: 8px; }
        .at-list ::-webkit-scrollbar-thumb, .at-msgs::-webkit-scrollbar-thumb { background: var(--border2); border-radius: 99px; }
        .at-m { position: relative; border-radius: 10px; box-shadow: 0 1px 1px rgba(11,20,26,0.16); }
        .at-m-in { background: #ffffff; color: #111b21; }
        .at-m-out { background: #d9fdd3; color: #111b21; }
        [data-theme='dark'] .at-m-in { background: #202c33; color: #e9edef; }
        [data-theme='dark'] .at-m-out { background: #005c4b; color: #e9edef; }
        .at-m-in.at-tail { border-top-left-radius: 0; }
        .at-m-out.at-tail { border-top-right-radius: 0; }
        .at-m-in.at-tail::before { content: ''; position: absolute; top: 0; left: -7px; border-style: solid; border-width: 0 8px 9px 0; border-color: transparent #ffffff transparent transparent; }
        .at-m-out.at-tail::before { content: ''; position: absolute; top: 0; right: -7px; border-style: solid; border-width: 0 0 9px 8px; border-color: transparent transparent transparent #d9fdd3; }
        [data-theme='dark'] .at-m-in.at-tail::before { border-right-color: #202c33; }
        [data-theme='dark'] .at-m-out.at-tail::before { border-left-color: #005c4b; }
        .at-dia { background: rgba(255,255,255,0.92); color: #54656f; box-shadow: 0 1px 1px rgba(11,20,26,0.13); border-radius: 8px; font-size: 11.5px; font-weight: 700; padding: 4px 12px; }
        [data-theme='dark'] .at-dia { background: #182229; color: #8696a0; }
        .at-sys { background: #fff5c4; color: #54656f; border-radius: 8px; padding: 6px 12px; box-shadow: 0 1px 1px rgba(11,20,26,0.13); }
        [data-theme='dark'] .at-sys { background: #1f2c34; color: #ffd279; }
        .at-item { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; transition: background .15s; content-visibility: auto; contain-intrinsic-size: auto 84px; }
        .at-item.at-on { background: rgba(22,163,74,0.10); }
        .at-item.at-on:hover { background: rgba(22,163,74,0.14); }
        .at-input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--border2); background: var(--surface2); color: var(--text); font-size: 14px; outline: none; font-family: inherit; transition: border-color .15s, box-shadow .15s; caret-color: #16a34a; }
        .at-input:focus { border-color: #16a34a; box-shadow: 0 0 0 3px rgba(22,163,74,0.15); }
        .at-input::placeholder { color: var(--muted2); }
        /* iPhone: campo com letra menor que 16px faz o navegador dar zoom ao tocar e a tela fica desenquadrada */
        @media (max-width: 900px) { .at-input, input, textarea, select { font-size: 16px !important; } }
        /* Botoes do topo da conversa (Assistente, atendente, Nao lida, Finalizar) menores */
        .at-head-acoes { gap: 5px; }
        @media (max-width: 760px) {
          /* Topo da conversa mais baixo: tudo menor e botoes em uma linha so */
          .at-head { padding: 5px 10px; gap: 6px; }
          .at-head-info { flex: 1 1 120px; }
          .at-head-info > div:first-child { font-size: 14px; }
          .at-head-sub { font-size: 11px; line-height: 1.25; }
          .at-head-acoes { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
          .at-head-acoes::-webkit-scrollbar { display: none; }
          .at-txt-nl { display: none; }
        }
        .at-head-acoes .at-b { font-size: 11.5px; padding: 4px 8px; border-radius: 8px; gap: 4px; }
        .at-head-acoes .at-b .ti { font-size: 13px; }
        .at-head-acoes select { font-size: 12px !important; padding: 3px 6px !important; border-radius: 8px !important; max-width: 120px !important; }
        /* Botao de fluxo no topo da conversa (laranja quando a pessoa esta em um fluxo) e o menu dele */
        .at-b-fluxo { border-color: #b45309; background: #b45309; color: #fff; }
        .at-b-fluxo:hover { background: #92400e; border-color: #92400e; }
        .at-txt-fluxo { max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
        .at-b-perigo { border-color: var(--red); color: var(--red); background: transparent; }
        .at-b-perigo:hover { background: var(--red-light); }
        .at-fluxo-menu { position: absolute; top: calc(100% + 6px); right: 10px; width: min(380px, calc(100vw - 20px)); max-height: min(70vh, 520px); overflow-y: auto; box-sizing: border-box; background: var(--surface); border: 1px solid var(--border2); border-radius: 14px; box-shadow: var(--shadow-lg); padding: 12px; z-index: 30; display: flex; flex-direction: column; gap: 8px; }
        .at-fluxo-tit { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 14px; color: var(--text); }
        .at-fluxo-tit b { display: inline-flex; align-items: center; gap: 6px; }
        .at-fluxo-x { border: 0; background: transparent; color: var(--muted2); cursor: pointer; font-size: 17px; width: 30px; height: 30px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; }
        .at-fluxo-x:hover { background: var(--surface2); color: var(--text); }
        .at-fluxo-card { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .at-fluxo-card .at-b { flex: 0 0 auto; }
        .at-fluxo-ativo { border-color: var(--amber); background: var(--amber-light); }
        .at-fluxo-nome { font-weight: 800; font-size: 13px; color: var(--text); overflow-wrap: anywhere; }
        .at-fluxo-sub { font-size: 12px; color: var(--muted2); line-height: 1.4; margin-top: 2px; }
        .at-fluxo-sep { font-size: 11px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: var(--muted2); margin-top: 6px; }
        .at-fluxo-nota { font-size: 11.5px; color: var(--muted2); line-height: 1.4; border-top: 1px solid var(--border); padding-top: 8px; }
        .at-fluxo-erro { font-size: 12.5px; color: var(--red); font-weight: 700; }
        @media (max-width: 760px) { .at-txt-fluxo { max-width: 110px; } .at-txt-fluxo-pre { display: none; } }
        @media (max-width: 760px) {
          .at-list { width: 100%; border-right: 0; ${sel ? 'display: none;' : ''} }
          .at-chat { ${sel ? '' : 'display: none;'} }
          .at-back { display: inline-flex; }
        }
      `}</style>

      {/* Topo: estado da conexao */}
      <div className="at-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="at-logo"><i className="ti ti-brand-whatsapp" /></span><span style={{ fontWeight: 800, fontSize: 18, color: 'var(--text)', fontFamily: 'Syne, sans-serif', letterSpacing: '-0.02em' }}>Atendimento WhatsApp</span></div>
        <div style={{ flex: 1 }} />
        {isAdmin && ferramentas && <button title="Mostra as contas e os IDs dos números que o token enxerga" onClick={async function() {
          try {
            const ids = window.prompt('Cole o ID da conta do WhatsApp (pode colocar mais de um, separados por vírgula). Deixe vazio para tentar automático.', '') || ''
            const r = await fetch('/api/whatsapp/numbers?waba=' + encodeURIComponent(ids), { cache: 'no-store' })
            const j = await r.json().catch(function() { return {} })
            if (!r.ok) { window.alert(j.error || 'Não foi possível listar.'); return }
            const linhas: string[] = ['Em uso agora: número ' + (j.atual.phoneId || '-') + ' · conta ' + (j.atual.waba || '(automática)'), '']
            for (const c of (j.contas || [])) {
              linhas.push('CONTA ' + c.waba + (c.nome ? ' (' + c.nome + ')' : '') + (c.erro ? ' — erro: ' + c.erro : ''))
              for (const n of c.numeros) linhas.push('   número ' + n.numero + (n.nome ? ' · ' + n.nome : '') + '  → ID ' + n.id)
            }
            if (!(j.contas || []).length) linhas.push('Nenhuma conta encontrada. Cole o ID da conta (WABA) quando a janela pedir.')
            window.alert(linhas.join('\n'))
          } catch (e) { window.alert('Sem conexão. Tente de novo.') }
        }} style={{ cursor: 'pointer', border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 8, padding: '5px 9px', fontSize: 12, fontWeight: 700 }}>📋 Números</button>}
        {isAdmin && ferramentas && <button title="Liga o webhook à conta do WhatsApp (use depois de trocar o número)" onClick={async function() {
          if (!window.confirm('Ligar o webhook a esta conta do WhatsApp? Use isso depois de trocar o número.')) return
          try {
            const r = await fetch('/api/whatsapp/subscribe', { method: 'POST' })
            const j = await r.json().catch(function() { return {} })
            window.alert(r.ok ? 'Webhook ligado à conta ' + j.waba + '.' + (j.apps && j.apps.length ? '\nApps ligados: ' + j.apps.join(', ') : '') : (j.error || 'Não foi possível ligar.'))
          } catch (e) { window.alert('Sem conexão. Tente de novo.') }
        }} style={{ cursor: 'pointer', border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 8, padding: '5px 9px', fontSize: 12, fontWeight: 700 }}>🔗 Ligar webhook</button>}
        {status && !status.connected && <span className="at-status" style={{ color: '#b45309' }}><i style={{ background: '#f59e0b' }} />Não conectado</span>}
      </div>

      {/* Abas */}
      <div className="at-tabs" role="tablist">
        {([['conversas', 'Conversas', 'messages'], ['eventos', 'Eventos', 'bell'], ['assistente', 'Assistente', 'robot'], ['modelos', 'Modelos', 'template'], ['disparo', 'Disparo', 'speakerphone'], ['contatos', 'Contatos', 'address-book'], ['fluxos', 'Fluxos', 'bolt'], ['produtos', 'Produtos', 'shopping-cart'], ['conhecimento', 'Base de conhecimento', 'brain'], ['webhooks', 'Webhooks', 'webhook'], ['conexoes', 'Conexões', 'plug-connected']] as const).filter(function(t) { return (t[0] !== 'fluxos' && t[0] !== 'produtos' && t[0] !== 'conhecimento' && t[0] !== 'disparo' && t[0] !== 'contatos' && t[0] !== 'eventos' && t[0] !== 'assistente' && t[0] !== 'webhooks' && t[0] !== 'conexoes') || isAdmin }).map(function(t) {
          const on = tab === t[0]
          return <button key={t[0]} role="tab" aria-selected={on} className={'at-tab' + (on ? ' on' : '')} onClick={function() { setTab(t[0]); if (t[0] === 'modelos') carregarTpls(); if (t[0] === 'disparo') setDisparoAberto(true) }}><i className={'ti ti-' + t[2]} />{t[1]}{t[0] === 'conversas' && totalNaoLidas > 0 && <span className="at-n">{totalNaoLidas}</span>}</button>
        })}
      </div>

      {status && !status.connected && (
        <div style={{ margin: 16, padding: 16, borderRadius: 14, background: 'rgba(217,119,6,0.1)', border: '1px solid rgba(217,119,6,0.3)', color: 'var(--text)', fontSize: 13.5, lineHeight: 1.6 }}>
          <div style={{ fontWeight: 800, marginBottom: 6 }}>Falta ligar o número do WhatsApp oficial</div>
          {status.error && <div style={{ marginBottom: 6, color: '#b91c1c' }}>Erro da Meta: {status.error}</div>}
          {status.missing && status.missing.length > 0 && <div>Faltam estas chaves na Vercel: <b>{status.missing.join(', ')}</b>.</div>}
          <div style={{ marginTop: 6 }}>Na Meta (Webhook do WhatsApp), use este endereço de retorno: <b style={{ wordBreak: 'break-all' }}>{status.webhookUrl}</b> e assine o campo <b>messages</b>.</div>
        </div>
      )}

      {tab === 'modelos' && <Modelos isAdmin={isAdmin} tpls={tpls} erro={tplErro} carregando={tplCarregando} onReload={function() { carregarTpls(true) }} canais={canais} escopo={escopo} />}
      {disparoAberto && isAdmin && <div style={tab === 'disparo' ? { display: 'contents' } : { display: 'none' }}><Disparo tpls={tpls} onLoadTpls={carregarTpls} canais={canais} /></div>}
      {tab === 'fluxos' && isAdmin && <Fluxos />}
      {tab === 'produtos' && isAdmin && <Produtos />}
      {tab === 'conhecimento' && isAdmin && <BaseConhecimento />}
      {tab === 'eventos' && isAdmin && <Eventos onAbrir={abrirDeEvento} />}
      {tab === 'assistente' && isAdmin && (
        <div style={{ padding: '16px 14px', maxWidth: 620 }}>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 4 }}>Assistente (Júnior)</div>
          <div style={{ fontSize: 13, color: 'var(--muted2)', marginBottom: 12 }}>Liga ou desliga o assistente de IA nas conversas do WhatsApp.</div>
          <div className="at-ias">
            <div className="at-ia-linha">
              <i className="ti ti-robot" />
              <div style={{ flex: 1, minWidth: 0 }}>Assistente em todas as conversas<small>{iaGeral ? 'Respondendo sozinho agora' : 'Desligado'}</small></div>
              <button className={'at-sw' + (iaGeral ? ' on' : '')} role="switch" aria-checked={iaGeral} aria-label="Assistente em todas as conversas" title="Liga ou desliga o assistente de IA em todas as conversas de uma vez (inclusive as novas)" onClick={alternarIAGeral} />
            </div>
            <div className="at-ia-linha">
              <i className="ti ti-clock" />
              <div style={{ flex: 1, minWidth: 0 }}>Suporte: liga sozinho no horário<small>{iaAgenda.resumo || (iaAgenda.inicio.slice(0, 2) + 'h às ' + iaAgenda.fim.slice(0, 2) + 'h')}</small></div>
              <button className={'at-sw' + (iaAgenda.agenda ? ' on' : '')} role="switch" aria-checked={iaAgenda.agenda} aria-label="Suporte: ligar o Júnior sozinho no horário" title="O Júnior atende o suporte no horário de atendimento da semana. 10 minutos antes de fechar ele avisa que vai encerrar; o que chegar fora do horário ele responde quando abrir." onClick={alternarAgenda} />
            </div>
            <div className="at-ia-linha">
              <i className="ti ti-shopping-cart" />
              <div style={{ flex: 1, minWidth: 0 }}>Recuperação: Júnior 24 horas<small>{iaRecup ? 'Respondendo sozinho, todos os dias' : 'Desligado'}</small></div>
              <button className={'at-sw' + (iaRecup ? ' on' : '')} role="switch" aria-checked={iaRecup} aria-label="Recuperação: Júnior 24 horas" title="Liga ou desliga o Júnior no WhatsApp de Recuperação. Ele responde 24 horas, todos os dias." onClick={alternarRecup} />
            </div>
          </div>
        </div>
      )}
      {tab === 'contatos' && isAdmin && <Contatos onVoltar={function() { setTab('conversas') }} />}
      {tab === 'webhooks' && isAdmin && <Webhooks onVoltar={function() { setTab('conversas') }} />}
      {tab === 'conexoes' && isAdmin && <Conexoes />}

      <div className="at-wrap" style={tab === 'conversas' ? undefined : { display: 'none' }}>
        {/* Lista */}
        <div className="at-list">
          <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {escopo === 'todos' && (
              <div className="at-seg">
                {([['suporte', 'Suporte', 'headset'], ['recuperacao', 'Recuperação', 'shopping-cart'], ['assistente', 'Assistente', 'robot']] as const).filter(function(t) { return t[0] !== 'recuperacao' || canais.length > 0 }).map(function(t) {
                  const on = canal === t[0]
                  const nl = naoLidasCanal(t[0])
                  return (
                    <button key={t[0]} className={on ? 'on' : ''} title={abertasCanal(t[0]) + ' conversa(s) aberta(s)'} onClick={function() { if (canal !== t[0]) { setCanal(t[0]); setSel(null); setMsgs([]) } }} style={{ flexDirection: 'column', gap: 1, padding: '6px 4px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><i className={'ti ti-' + t[2]} />{t[1]}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600 }}><span className="at-cnt">{abertasCanal(t[0])} abertas</span>{nl > 0 && <span className="at-n">{nl}</span>}</span>
                    </button>
                  )
                })}
              </div>
            )}
            {canal === 'assistente' && <div style={{ fontSize: 12, color: 'var(--muted2)', lineHeight: 1.5, padding: '0 2px' }}>Conversas que o assistente está atendendo agora. Quando ele passa para a equipe, a conversa volta para o chat de Suporte ou Recuperação.</div>}
            {escopo === 'recuperacao' && <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13.5, color: '#c2410c', padding: '2px 2px' }}><i className="ti ti-shopping-cart" style={{ fontSize: 17 }} />Chat de recuperação</div>}
            <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
              <div className="at-busca" style={{ flex: 1 }}><i className="ti ti-search" /><input className="at-input" placeholder="Buscar nome, número ou frase" value={busca} onChange={function(e) { setBusca(e.target.value) }} /></div>
              <button title="Começar uma conversa nova com um número" aria-label="Nova conversa" onClick={function() { setNovaConv({ numero: '', nome: '', conn: canal === 'recuperacao' && canais[0] ? canais[0].id : '', erro: '', abrindo: false }) }}
                style={{ flexShrink: 0, border: '1px solid var(--border2)', background: 'var(--surface)', color: '#15803d', borderRadius: 10, padding: '0 12px', cursor: 'pointer', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}><i className="ti ti-message-plus" style={{ fontSize: 18 }} />Nova</button>
            </div>
            {novaConv && (
              <div onClick={function() { if (!novaConv.abrindo) setNovaConv(null) }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                <div onClick={function(e) { e.stopPropagation() }} style={{ background: 'var(--surface)', color: 'var(--text)', borderRadius: 16, padding: 20, width: '100%', maxWidth: 400, boxShadow: '0 18px 50px rgba(0,0,0,.3)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <button className="at-b" aria-label="Voltar" onClick={function() { setNovaConv(null) }}><i className="ti ti-arrow-left" /></button>
                    <div style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, fontSize: 18 }}>Nova conversa</div>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--muted2)', lineHeight: 1.5, marginBottom: 14 }}>Para falar com alguém pela primeira vez, o WhatsApp exige uma mensagem de modelo aprovado. Depois de abrir, escolha o modelo e envie.</div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Número com DDD</label>
                  <input className="at-input" autoFocus inputMode="tel" placeholder="Ex.: 37 99999-9999" value={novaConv.numero} onChange={function(e) { setNovaConv({ ...novaConv, numero: e.target.value, erro: '' }) }} onKeyDown={function(e) { if (e.key === 'Enter') criarNovaConversa() }} style={{ width: '100%', margin: '4px 0 12px', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)' }} />
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Nome (opcional)</label>
                  <input className="at-input" placeholder="Ex.: Maria" value={novaConv.nome} onChange={function(e) { setNovaConv({ ...novaConv, nome: e.target.value }) }} onKeyDown={function(e) { if (e.key === 'Enter') criarNovaConversa() }} style={{ width: '100%', margin: '4px 0 12px', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)' }} />
                  {canais.length > 0 && (
                    <>
                      <label style={{ fontSize: 13, fontWeight: 700 }}>Enviar pelo número</label>
                      <select value={novaConv.conn} onChange={function(e) { setNovaConv({ ...novaConv, conn: e.target.value }) }} style={{ width: '100%', margin: '4px 0 12px', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)' }}>
                        <option value="">Suporte</option>
                        {canais.map(function(c) { return <option key={c.id} value={c.id}>{c.nome || 'Recuperação'}{c.numero ? ' (' + c.numero + ')' : ''}</option> })}
                      </select>
                    </>
                  )}
                  {novaConv.erro && <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 10 }}>{novaConv.erro}</div>}
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button onClick={function() { setNovaConv(null) }} disabled={novaConv.abrindo} style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border2)', background: 'transparent', color: 'var(--text)', cursor: 'pointer' }}>Cancelar</button>
                    <button onClick={criarNovaConversa} disabled={novaConv.abrindo || !novaConv.numero.trim()} style={{ padding: '10px 16px', borderRadius: 10, border: 0, background: '#16a34a', color: '#fff', fontWeight: 700, cursor: 'pointer', opacity: novaConv.abrindo || !novaConv.numero.trim() ? .6 : 1 }}>{novaConv.abrindo ? 'Abrindo…' : 'Abrir conversa'}</button>
                  </div>
                </div>
              </div>
            )}
            {(function() {
              // Estilo Unnichat: dois botoes fixos (Em espera / Minhas) + menu com as demais visoes (so admin)
              const cont = function(k: string) { return convs.filter(function(c) { return canalDaConv(c) === canal && c.status !== 'resolvida' && !c.arquivada && (k === 'todas' ? true : k === 'sem' ? !c.assigned_to : c.assigned_to === k) }).length }
              const nomeFiltro = function(k: string) { return k === 'todas' ? 'Todas' : k === meuId ? 'Minhas' : primeiroNome(k) }
              const emEspera = filtro === 'sem'
              const botao = function(on: boolean): React.CSSProperties { return { cursor: 'pointer', border: '1px solid ' + (on ? '#16a34a' : 'var(--border2)'), borderRadius: 10, padding: '8px 6px', fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', background: on ? 'rgba(22,163,74,0.10)' : 'var(--surface)', color: on ? '#15803d' : 'var(--muted2)', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 } }
              const pessoasMenu = pessoas.filter(function(x) { return canal === 'assistente' || atendeCanal(x, canal === 'recuperacao') }).sort(function(x, y) { return (x.id === meuId ? -1 : 0) - (y.id === meuId ? -1 : 0) })
              return (
                <div style={{ position: 'relative', display: 'flex', gap: 6 }}>
                  <button onClick={function() { setFiltro('sem'); setMenuAberto(false) }} style={{ ...botao(emEspera), flex: 1 }}><i className="ti ti-hourglass" style={{ fontSize: 15 }} />Em espera <span className="at-cnt">{cont('sem')}</span></button>
                  <button onClick={function() { if (emEspera) setFiltro(isAdmin ? 'todas' : meuId); setMenuAberto(false) }} style={{ ...botao(!emEspera), flex: 1 }}><i className="ti ti-inbox" style={{ fontSize: 15 }} />{emEspera ? (isAdmin ? 'Todas' : 'Minhas') : nomeFiltro(filtro)} <span className="at-cnt">{cont(emEspera ? (isAdmin ? 'todas' : meuId) : filtro)}</span></button>
                  {isAdmin && menuAberto && (
                    <>
                      <div onClick={function() { setMenuAberto(false) }} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />
                      <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 6, width: '100%', maxHeight: 320, overflowY: 'auto', zIndex: 41, background: 'var(--surface)', border: '1px solid var(--border2)', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.18)' }}>
                        {([{ k: 'todas', t: 'Todas as conversas', i: 'users' }] as { k: string; t: string; i: string }[]).concat(pessoasMenu.map(function(pp) { return { k: pp.id, t: pp.id === meuId ? 'Minhas' : (pp.nome || pp.email), i: 'user' } })).map(function(f) {
                          const on = filtro === f.k
                          return (
                            <div key={f.k} onClick={function() { setFiltro(f.k); setMenuAberto(false) }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)', background: on ? 'var(--accent-light)' : undefined, color: 'var(--text)', fontSize: 14, fontWeight: on ? 800 : 600 }}>
                              <i className={'ti ti-' + f.i} style={{ width: 20, textAlign: 'center', fontSize: 17, color: 'var(--muted2)' }} />
                              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.t}</span>
                              <span style={{ color: 'var(--muted2)', fontWeight: 700 }}>({cont(f.k)})</span>
                            </div>
                          )
                        })}
                      </div>
                    </>
                  )}
                </div>
              )
            })()}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div className="at-seg at-abas" style={{ flex: 1, minWidth: 0 }}>
              {(['abertas', 'naolidas', 'resolvidas'] as const).map(function(a) {
                const on = aba === a
                const qtdNaoLidas = convs.filter(function(c) { return canalDaConv(c) === canal && c.status !== 'resolvida' && !c.arquivada && c.unread > 0 }).length
                return <button key={a} className={on ? 'on' : ''} onClick={function() { setAba(a) }}>
                  {a === 'abertas' ? 'Abertas' : a === 'resolvidas' ? 'Finalizadas' : 'Não lidas'}
                  {a === 'naolidas' && qtdNaoLidas > 0 && <span className="at-n">{qtdNaoLidas}</span>}
                </button>
              })}
              {/* Arquivadas: discreta, ao lado de Finalizadas (so o nome, sem icone) */}
              <button className={'at-arq' + (aba === 'arquivadas' ? ' on' : '')} title="Arquivadas" aria-label="Arquivadas" onClick={function() { setAba('arquivadas') }}>
                Arquivadas
                {aba !== 'arquivadas' && (function() { const q = convs.filter(function(c) { return canalDaConv(c) === canal && c.arquivada && c.unread > 0 }).length; return q > 0 ? <span className="at-n">{q}</span> : null })()}
              </button>
              </div>
              {lista.length > 0 && (function() {
                const n = lista.filter(function(c) { return marcadas[c.id] }).length
                const todas = n === lista.length
                const algumas = n > 0 && !todas
                return (
                  <button title={modoSel && todas ? 'Desmarcar todas' : 'Selecionar todas as conversas da lista'} onClick={function() {
                    if (modoSel && todas) { setModoSel(false); setMarcadas({}); return }
                    const m: Record<string, boolean> = {}
                    lista.forEach(function(c) { m[c.id] = true })
                    setMarcadas(m); setModoSel(true); setAcaoMsg('')
                  }} aria-label="Selecionar conversas" style={{ cursor: 'pointer', flex: '0 0 22px', width: 22, height: 22, alignSelf: 'center', borderRadius: 6, border: '2px solid ' + (modoSel ? '#16a34a' : 'var(--border2)'), background: modoSel ? '#16a34a' : 'transparent', color: '#fff', fontSize: 14, fontWeight: 900, lineHeight: 1, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{modoSel ? (algumas ? '−' : <i className="ti ti-check" style={{ fontSize: 14 }} />) : ''}</button>
                )
              })()}
            </div>
            {aba === 'arquivadas' && !modoSel && lista.length > 0 && (
              <button type="button" onClick={function() { const m: Record<string, boolean> = {}; lista.forEach(function(c) { m[c.id] = true }); setMarcadas(m); setModoSel(true); setAcaoMsg('') }} style={{ alignSelf: 'flex-start', cursor: 'pointer', border: 0, background: 'transparent', color: '#16a34a', fontWeight: 800, fontSize: 12.5, padding: '2px 2px' }}>Selecionar todas ({lista.length})</button>
            )}
            {acaoMsg && !modoSel && <div style={{ fontSize: 12.5, color: acaoMsg.indexOf('⚠') === 0 ? '#b91c1c' : '#15803d', fontWeight: 700 }}>{acaoMsg}</div>}
            {modoSel && (function() {
              const n = lista.filter(function(c) { return marcadas[c.id] }).length
              const pessoasDestino = pessoas.filter(function(x) { return canal === 'assistente' || atendeCanal(x, canal === 'recuperacao') })
              const off = acaoRodando || n === 0
              const btn = function(cor: string, desl: boolean): React.CSSProperties { return { cursor: desl ? 'default' : 'pointer', border: 0, borderRadius: 8, padding: '7px 10px', fontWeight: 800, fontSize: 12.5, background: cor, color: '#fff', opacity: desl ? 0.5 : 1 } }
              return (
                <div style={{ background: 'var(--surface2)', borderRadius: 10, padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ flex: 1, fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>{n} selecionada(s)</span>
                    {aba === 'resolvidas'
                      ? <button disabled={off} onClick={function() { acaoMassa('reabrir') }} style={btn('#1f7a5a', off)}>↩ Reabrir</button>
                      : <button disabled={off} onClick={function() { acaoMassa('finalizar') }} style={btn('#16a34a', off)}>✓ Finalizar</button>}
                    <button disabled={off} onClick={function() { acaoMassa(aba === 'arquivadas' ? 'desarquivar' : 'arquivar') }} style={btn('#64748b', off)}>{aba === 'arquivadas' ? 'Desarquivar' : 'Arquivar'}</button>
                  </div>
                  {isAdmin && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <select value={destino} onChange={function(e) { setDestino(e.target.value) }} style={{ flex: 1, minWidth: 0, border: '1px solid var(--border2)', background: 'var(--surface)', color: 'var(--text)', borderRadius: 8, padding: '6px 8px', fontSize: 12.5, fontWeight: 700 }}>
                        <option value="__">Transferir para…</option>
                        <option value="">⏳ Fila de espera</option>
                        {pessoasDestino.map(function(pp) { return <option key={pp.id} value={pp.id}>{pp.id === meuId ? 'Eu (' + (pp.nome || pp.email) + ')' : (pp.nome || pp.email)}</option> })}
                      </select>
                      <button disabled={off || destino === '__'} onClick={function() { acaoMassa('transferir') }} style={btn('#2563eb', off || destino === '__')}>Transferir</button>
                    </div>
                  )}
                  {isAdmin && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button disabled={off} onClick={function() { const ids = lista.filter(function(c) { return marcadas[c.id] }).map(function(c) { return c.id }); if (window.confirm('Ligar o assistente de IA em ' + ids.length + ' conversa(s)? Ele passa a responder sozinho.')) { alternarIA(ids, true); setMarcadas({}); setModoSel(false) } }} style={btn('#7c3aed', off)}>🤖 Ligar assistente</button>
                      <button disabled={off} onClick={function() { const ids = lista.filter(function(c) { return marcadas[c.id] }).map(function(c) { return c.id }); alternarIA(ids, false); setMarcadas({}); setModoSel(false) }} style={btn('#6b7280', off)}>Desligar</button>
                    </div>
                  )}
                  {acaoRodando && <div style={{ fontSize: 12.5, color: 'var(--muted2)' }}>Aplicando…</div>}
                </div>
              )
            })()}
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {lista.length === 0 && <div style={{ padding: '36px 20px', fontSize: 13.5, color: 'var(--muted2)', textAlign: 'center', lineHeight: 1.5 }}><i className={'ti ti-' + (buscaAtiva ? 'search' : 'inbox')} style={{ display: 'block', fontSize: 30, marginBottom: 8, opacity: 0.6 }} />{buscaAtiva ? (buscando ? 'Buscando…' : 'Nenhuma conversa encontrada para “' + termo + '”.') : aba === 'abertas' ? 'Nenhuma conversa aberta.' : aba === 'naolidas' ? 'Nenhuma mensagem não lida.' : 'Nenhuma conversa finalizada.'}</div>}
            {listaJSX}
          </div>
        </div>

        <BarraLargura />

        {/* Conversa */}
        <div className="at-chat" style={{ position: 'relative' }}
          onDragEnter={function(e) { if (!temArquivo(e)) return; e.preventDefault(); arrasteN.current++; setArrastando(true) }}
          onDragOver={function(e) { if (!temArquivo(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }}
          onDragLeave={function(e) { if (!temArquivo(e)) return; arrasteN.current = Math.max(0, arrasteN.current - 1); if (arrasteN.current === 0) setArrastando(false) }}
          onDrop={soltarArquivo}>
          {arrastando && atual && (
            <div style={{ position: 'absolute', inset: 0, zIndex: 50, background: 'rgba(22,163,74,0.14)', border: '3px dashed #16a34a', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
              <div style={{ background: 'var(--surface)', color: '#15803d', fontWeight: 800, fontSize: 16, padding: '14px 22px', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.18)' }}>{janelaAberta ? '📎 Solte o arquivo aqui para enviar' : '⏳ Passaram 24 horas: não dá para enviar arquivo agora'}</div>
            </div>
          )}
          {!atual ? (
            <div className="at-msgs" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
              <div className="at-vazio">
                <div className="at-vazio-ico"><i className={'ti ti-' + (canal === 'recuperacao' ? 'shopping-cart' : canal === 'assistente' ? 'robot' : 'messages')} /></div>
                <div style={{ fontWeight: 800, fontSize: 17, color: 'var(--text)', marginBottom: 6, fontFamily: 'Syne, sans-serif', letterSpacing: '-0.02em' }}>Atendimento Cristão Próspero</div>
                <div style={{ fontSize: 13.5, color: 'var(--muted2)', lineHeight: 1.55, textWrap: 'balance' as any }}>{canal === 'recuperacao' ? 'Aqui ficam as mensagens enviadas pelos fluxos da Hubla e as respostas das pessoas.' : canal === 'assistente' ? 'Aqui ficam as conversas que o assistente está atendendo. Escolha uma para acompanhar.' : 'Escolha uma conversa à esquerda para responder.'}</div>
              </div>
            </div>
          ) : (
            <>
              <div className="at-head">
                <button className="at-back" aria-label="Voltar para a lista" onClick={function() { setSel(null) }} style={{ border: 0, background: 'var(--surface)', color: 'var(--text)', borderRadius: 9, width: 28, height: 28, cursor: 'pointer', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}><i className="ti ti-arrow-left" /></button>
                <Avatar c={atual} size={32} />
                <div className="at-head-info">
                  <div style={{ fontWeight: 800, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomeDe(atual)}{atual.connection_id && <span style={{ marginLeft: 8, display: 'inline-flex', alignItems: 'center', gap: 4, verticalAlign: 'middle', fontSize: 11, fontWeight: 800, color: '#c2410c', background: 'rgba(234,88,12,0.12)', borderRadius: 999, padding: '2px 8px' }}><i className="ti ti-shopping-cart" />Recuperação</span>}</div>
                  <div className="at-head-sub">{fmtPhone(atual.wa_id)}{atual.profile_label ? ' · 🎓 ' + (info ? atual.profile_label.split(' · ')[0] + ' · ' + (info.plano || 'Sem plano') : atual.profile_label) : ''}
                    {compra && (compra.comprou_em
                      ? <span style={{ color: '#15803d', fontWeight: 700 }}> · 🛒 {compra.cat === 'm' || !compra.produto ? 'Comprou a Mentoria em ' : 'Comprou ' + compra.produto + ' em '}{fmtDia(compra.comprou_em)}{compra.por === 'nome' ? ' (pelo nome)' : ''}</span>
                      : info && info.plano
                        ? <span style={{ color: '#15803d', fontWeight: 700 }}> · 🛒 Conta criada em {fmtDia(info.cadastro_em)}</span>
                        : <span style={{ color: 'var(--muted2)' }}> · 🛒 Sem compra registrada</span>)}
                    {info && info.reembolso_em && <span style={{ color: '#b91c1c', fontWeight: 700 }}> · Reembolsado em {fmtDia(info.reembolso_em)}</span>}
                  </div>
                </div>
                <div className="at-head-acoes">
                {isAdmin
                  ? <button onClick={function() { alternarIA([atual.id], !iaOn(atual)) }} title={iaOn(atual) ? 'O assistente está respondendo sozinho nesta conversa. Clique para desligar.' : 'Clique para o assistente de IA passar a responder sozinho nesta conversa.'} className={'at-b' + (iaOn(atual) ? ' at-b-ia' : '')}><i className="ti ti-robot" />{iaOn(atual) ? 'Assistente ligado' : 'Ligar assistente'}</button>
                  : iaOn(atual) ? <span title="O assistente de IA está respondendo esta conversa" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(124,58,237,0.12)', color: '#7c3aed', borderRadius: 10, padding: '6px 10px', fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap' }}><i className="ti ti-robot" />Assistente ativo</span> : null}
                {isAdmin && (
                  <select value={atual.assigned_to || ''} onChange={function(e) { atribuir(e.target.value) }} title="Atendente desta conversa" style={{ border: '1px solid var(--border2)', background: 'var(--surface)', color: 'var(--text)', borderRadius: 10, padding: '7px 10px', fontSize: 12.5, fontWeight: 700, maxWidth: 160, fontFamily: 'inherit' }}>
                    <option value="">Em espera</option>
                    {pessoas.filter(function(x) { return x.id === atual.assigned_to || atendeCanal(x, !!atual.connection_id) }).map(function(p) { return <option key={p.id} value={p.id}>{p.id === meuId ? 'Eu (' + (p.nome.split(' ')[0] || 'admin') + ')' : (p.nome.split(' ')[0] || p.email)}</option> })}
                  </select>
                )}
                {fluxoConv && fluxoConv.conv === atual.id && (fluxoConv.fluxos.length > 0 || fluxoConv.ativos.length > 0) && (
                  <button ref={fluxoBotaoRef} onClick={function(e) {
                    const abrir = !fluxoMenu
                    // O menu abre logo embaixo do botao (sem passar da borda da conversa)
                    const b = e.currentTarget, pai = b.offsetParent as HTMLElement | null
                    if (abrir && pai) { const larg = Math.min(380, window.innerWidth - 20); setFluxoMenuEsq(Math.max(10, Math.min(b.offsetLeft, pai.clientWidth - larg - 10))) } else setFluxoMenuEsq(null)
                    setFluxoMenu(abrir); setFluxoErro(''); if (abrir) carregarFluxoConv(atual.id)
                  }} aria-expanded={fluxoMenu} aria-haspopup="dialog"
                    title={fluxoConv.ativos.length ? 'Esta pessoa está no fluxo "' + fluxoConv.ativos[0].nome + '". Clique para ver ou cancelar.' : 'Disparar um fluxo para esta pessoa'}
                    className={'at-b' + (fluxoConv.ativos.length ? ' at-b-fluxo' : '')}>
                    <i className="ti ti-bolt" /><span className="at-txt-fluxo">{fluxoConv.ativos.length ? <><span className="at-txt-fluxo-pre">Fluxo: </span>{fluxoConv.ativos[0].nome + (fluxoConv.ativos.length > 1 ? ' +' + (fluxoConv.ativos.length - 1) : '')}</> : 'Fluxos'}</span><i className="ti ti-chevron-down" />
                  </button>
                )}
                <button onClick={function() { marcarNaoLida(atual.id) }} title="Marcar como não lida (volta para a lista em destaque)" className="at-b" aria-label="Marcar como não lida"><i className="ti ti-mail" /><span className="at-txt-nl">Não lida</span></button>
                {atual.status === 'resolvida'
                  ? <button onClick={function() { mudarStatus('aberta') }} className="at-b"><i className="ti ti-arrow-back-up" />Reabrir</button>
                  : <button onClick={function() { mudarStatus('resolvida') }} className="at-b at-b-ok"><i className="ti ti-check" />Finalizar</button>}
                </div>
                {fluxoMenu && fluxoConv && fluxoConv.conv === atual.id && (
                  <div ref={fluxoMenuRef} className="at-fluxo-menu" role="dialog" aria-label="Fluxos desta conversa" style={fluxoMenuEsq !== null ? { left: fluxoMenuEsq, right: 'auto' } : undefined}>
                    <div className="at-fluxo-tit"><b><i className="ti ti-bolt" />Fluxos desta conversa</b><button className="at-fluxo-x" onClick={function() { setFluxoMenu(false) }} aria-label="Fechar"><i className="ti ti-x" /></button></div>
                    {fluxoConv.ativos.length === 0
                      ? <div className="at-fluxo-sub">Esta pessoa não está em nenhum fluxo agora.</div>
                      : fluxoConv.ativos.map(function(r) {
                        return (
                          <div key={r.id} className="at-fluxo-card at-fluxo-ativo">
                            <div style={{ minWidth: 0 }}><div className="at-fluxo-nome">Está no fluxo “{r.nome}”</div><div className="at-fluxo-sub">{situacaoFluxo(r)}</div></div>
                            <button className="at-b at-b-perigo" disabled={!!fluxoOcupado} onClick={function() { cancelarFluxoConv(r) }}><i className="ti ti-circle-x" />{fluxoOcupado === r.id ? 'Cancelando...' : 'Cancelar fluxo'}</button>
                          </div>
                        )
                      })}
                    <div className="at-fluxo-sep">Disparar um fluxo</div>
                    {fluxoConv.fluxos.length === 0 && <div className="at-fluxo-sub">Nenhum fluxo ligado neste número. Ligue um na aba Fluxos.</div>}
                    {fluxoConv.fluxos.map(function(f) {
                      const ja = fluxoConv.ativos.some(function(x) { return x.seq_id === f.id })
                      const semJanela = !fluxoConv.janela && f.comeca === 'mensagem'
                      return (
                        <div key={f.id} className="at-fluxo-card">
                          <div style={{ minWidth: 0 }}><div className="at-fluxo-nome">{f.nome}</div><div className="at-fluxo-sub">{ja ? 'Já está rodando para esta pessoa' : semJanela ? 'Começa com mensagem comum, e a pessoa não escreve há mais de 24 horas' : f.comeca === 'modelo' ? 'Começa com um modelo aprovado' : f.comeca === 'nada' ? 'Não tem mensagem para mandar' : 'Começa com mensagem comum'}</div></div>
                          <button className="at-b at-b-ok" disabled={!!fluxoOcupado || ja || semJanela || f.comeca === 'nada'} onClick={function() { dispararFluxoConv(f) }}><i className="ti ti-send" />{fluxoOcupado === f.id ? 'Disparando...' : 'Disparar'}</button>
                        </div>
                      )
                    })}
                    <div className="at-fluxo-nota">Se alguém da equipe escrever nesta conversa, o fluxo para sozinho.</div>
                    {fluxoErro && <div className="at-fluxo-erro">{fluxoErro}</div>}
                  </div>
                )}
              </div>

              <div className="at-msgs" style={{ flex: 1, overflowY: 'auto', padding: '14px 4% 8px 4%', display: 'flex', flexDirection: 'column', gap: 2 }}>
                {limMsgs.current[sel || ''] !== -1 && msgs.length >= (limMsgs.current[sel || ''] || 150) && <button type="button" onClick={function() { if (!sel) return; limMsgs.current[sel] = (limMsgs.current[sel] || 150) + 200; carregarMsgs(sel) }} style={{ alignSelf: 'center', cursor: 'pointer', border: '1px solid var(--border2)', background: 'var(--surface)', color: 'var(--text)', borderRadius: 999, padding: '7px 14px', fontSize: 12.5, fontWeight: 700, margin: '4px 0 8px' }}>Ver mensagens anteriores</button>}
                {msgsJSX}
                <div ref={fim} />
              </div>

              <div style={{ padding: '10px 14px 12px', background: 'var(--surface)', borderTop: '1px solid var(--border)' }}>
                {erro && <div style={{ marginBottom: 8, fontSize: 13, color: '#b91c1c', fontWeight: 600 }}>{erro}</div>}
                {!atual.assigned_to && <div style={{ marginBottom: 8, fontSize: 12.5, color: '#b45309', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}><i className="ti ti-hourglass" />Esta conversa está em espera. Ao responder, ela fica com você.</div>}
                {janelaAberta ? (
                  <>
                    <div style={{ fontSize: 11.5, color: 'var(--muted2)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}><i className="ti ti-clock" />Você pode responder por mais ~{horasRestantes}h.</div>
                    {(function() {
                      const lista: { id?: string; titulo: string; texto: string; tem_video?: boolean; itens?: ItemRapidaTela[] }[] = rapidasDb[canalConv] || (atual.connection_id ? RAPIDAS : RAPIDAS_SUPORTE)
                      const btnModelo = <button type="button" title="Enviar modelo aprovado" onClick={function() { setMostrarTpl(!mostrarTpl) }} className={'at-ico' + (mostrarTpl ? ' on' : '')} style={{ borderRadius: 999, height: 'auto', padding: '6px 13px', marginBottom: 8, fontSize: 12.5 }}><i className="ti ti-template" />Modelo</button>
                      if (lista.length === 0 && !isAdmin) return <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{btnModelo}</div>
                      return (
                        <>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                        <button onClick={function() { setVerRapidas(!verRapidas) }} aria-expanded={verRapidas} style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--border2)', background: verRapidas ? 'rgba(22,163,74,0.10)' : 'var(--surface)', color: 'var(--text)', borderRadius: 999, padding: '6px 13px', fontSize: 12.5, fontWeight: 700, marginBottom: 8, fontFamily: 'inherit' }}><i className="ti ti-bolt" style={{ color: '#16a34a' }} />{verRapidas ? 'Esconder respostas rápidas' : 'Respostas rápidas'}<i className={verRapidas ? 'ti ti-chevron-up' : 'ti ti-chevron-down'} /></button>
                        {btnModelo}
                        {/* Atalhos ao lado do Modelo (pedido do Breno): as mensagens mais usadas, sem abrir a lista */}
                        {[/^reembolso$/i, /^app$/i, /^link da plataforma$/i].map(function(re) {
                          const r = lista.find(function(x) { return re.test(x.titulo.trim()) })
                          if (!r) return null
                          return <button key={'atalho-' + (r.id || r.titulo)} type="button" disabled={enviando} title={r.texto} onClick={function() { if (window.confirm('Enviar "' + r.titulo + '" para ' + (atual && atual.name ? atual.name : 'esta pessoa') + '?')) usarRapida(r) }} style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid var(--border2)', background: 'var(--surface)', color: 'var(--text)', borderRadius: 999, padding: '6px 13px', fontSize: 12.5, fontWeight: 700, marginBottom: 8, opacity: enviando ? 0.55 : 1, fontFamily: 'inherit' }}><i className={'ti ti-' + iconeRapida(r.itens)} style={{ fontSize: 14, color: '#16a34a' }} />{r.titulo.trim().toUpperCase() === r.titulo.trim() ? r.titulo.trim().charAt(0) + r.titulo.trim().slice(1).toLowerCase() : r.titulo.trim()}</button>
                        })}
                        </div>
                        {progressoRapida && <div style={{ fontSize: 12.5, fontWeight: 700, color: '#15803d', marginBottom: 8 }}><i className="ti ti-clock" style={{ marginRight: 4 }} />{progressoRapida}</div>}
                        {verRapidas && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                          {lista.map(function(r) {
                            return <button key={r.id || r.titulo} disabled={enviando} title={r.texto} onClick={function() { setVerRapidas(false); usarRapida(r) }} style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid var(--border2)', background: 'var(--surface)', color: 'var(--text)', borderRadius: 999, padding: '5px 11px', fontSize: 12.5, fontWeight: 700, opacity: enviando ? 0.55 : 1, fontFamily: 'inherit' }}><i className={'ti ti-' + iconeRapida(r.itens)} style={{ fontSize: 14, color: '#16a34a' }} />{r.titulo}</button>
                          })}
                          {isAdmin && <button onClick={function() { setGerRapidas(true) }} title="Adicionar, editar ou apagar mensagens rápidas" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, border: '1px dashed var(--border2)', background: 'transparent', color: 'var(--muted2)', borderRadius: 999, padding: '5px 11px', fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit' }}><i className="ti ti-plus" style={{ fontSize: 14 }} />Adicionar / editar</button>}
                        </div>}
                        </>
                      )
                    })()}
                    {mostrarTpl && <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: 10, marginBottom: 8 }}><TemplatePicker key={atual ? atual.id : ""} tpls={tplsDaConversa} enviando={enviando} nomeContato={nomeAtual} onSend={function(t) { enviar(t) }} /></div>}
                    {gravando ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 12, padding: '10px 12px' }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#dc2626', display: 'inline-block' }} />
                        <div style={{ flex: 1, fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>Gravando… {Math.floor(segs / 60)}:{String(segs % 60).padStart(2, '0')}</div>
                        <button onClick={function() { pararGravacao(true) }} style={{ cursor: 'pointer', border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 8, padding: '7px 11px', fontWeight: 700, fontSize: 13 }}>Cancelar</button>
                        <button onClick={function() { pararGravacao(false) }} style={{ cursor: 'pointer', border: 0, background: '#16a34a', color: '#fff', borderRadius: 8, padding: '7px 13px', fontWeight: 800, fontSize: 13 }}>Enviar áudio</button>
                      </div>
                    ) : (
                      <>
                        {respondendo && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface2)', borderLeft: '3px solid #16a34a', borderRadius: 8, padding: '6px 10px', marginBottom: 8, fontSize: 13, color: 'var(--text)' }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 800, fontSize: 11.5, color: '#15803d' }}>Respondendo a {respondendo.direction === 'out' ? (respondendo.sent_by ? (nomes[respondendo.sent_by] || 'Atendente') : 'Resposta automática') : nomeDe(atual)}</div>
                              <div style={{ opacity: 0.8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{resumo(respondendo)}</div>
                            </div>
                            <button title="Cancelar" onClick={function() { setRespondendo(null) }} style={{ border: 0, background: 'transparent', color: 'var(--muted2)', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>×</button>
                          </div>
                        )}
                        {anexo && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface2)', borderRadius: 10, padding: '7px 10px', marginBottom: 8, fontSize: 13, color: 'var(--text)' }}>
                            <span>📎</span>
                            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{anexo.name}</span>
                            <span style={{ color: 'var(--muted2)', fontSize: 12 }}>{anexo.size > 1048576 ? (anexo.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(anexo.size / 1024)) + ' KB'}</span>
                            <button onClick={function() { setAnexo(null) }} style={{ border: 0, background: 'transparent', color: 'var(--muted2)', cursor: 'pointer', fontSize: 16 }}>×</button>
                          </div>
                        )}
                        {mostrarEmoji && <EmojiPicker onPick={inserirEmoji} />}
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
                        <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex' }}>
                        <CampoQueCresce painel=".at-chat" lista=".at-msgs" className="at-input" data-msg="1" rows={2} placeholder={anexo ? 'Legenda (opcional)…' : 'Digite a resposta…'} value={texto} onChange={function(e) { setTexto(e.target.value) }}
                          onKeyDown={function(e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (anexo) enviarArquivo(anexo, anexo.name, mimeDe(anexo), texto); else enviar() } }} style={{ resize: 'none', flex: 1, minWidth: 0, borderRadius: 14, padding: '10px 84px 10px 14px', background: 'var(--surface2)' }} />
                          <input ref={galeriaRef} type="file" accept="image/*,video/*" style={{ display: 'none' }} onChange={function(e) { escolherArquivo(e.target.files && e.target.files[0]); e.target.value = '' }} />
                          <div style={{ position: 'absolute', right: 6, bottom: 6, display: 'flex', gap: 2 }}>
                            <button type="button" title="Foto ou vídeo da galeria" aria-label="Abrir a galeria" onClick={function() { if (galeriaRef.current) galeriaRef.current.click() }} style={{ width: 34, height: 34, border: 0, borderRadius: 10, background: 'transparent', color: 'var(--muted2)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><i className="ti ti-camera" style={{ fontSize: 22 }} /></button>
                            <button type="button" title="Gravar áudio" aria-label="Gravar áudio" onClick={iniciarGravacao} disabled={enviando} style={{ width: 34, height: 34, border: 0, borderRadius: 10, background: 'transparent', color: 'var(--muted2)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', opacity: enviando ? 0.5 : 1 }}><i className="ti ti-microphone" style={{ fontSize: 22 }} /></button>
                          </div>
                        </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                          <input ref={fileRef} type="file" accept="image/jpeg,image/png,video/mp4,video/3gpp,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.json,application/json" style={{ display: 'none' }} onChange={function(e) { escolherArquivo(e.target.files && e.target.files[0]); e.target.value = '' }} />
                          <div style={{ flex: 1 }} />
                          <button disabled={enviando || (!texto.trim() && !anexo)} onClick={function() { if (anexo) enviarArquivo(anexo, anexo.name, mimeDe(anexo), texto); else enviar() }} className="at-b at-b-ok" style={{ height: 38, padding: '0 18px', fontSize: 14 }}>{enviando ? 'Enviando…' : <>Enviar<i className="ti ti-send" /></>}</button>
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div style={{ background: 'rgba(217,119,6,0.1)', borderRadius: 12, padding: 12 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}><i className="ti ti-clock" style={{ color: '#d97706', fontSize: 16 }} />Passaram 24 horas desde a última mensagem do aluno.</div>
                    <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginBottom: 8 }}>Para voltar a falar, escolha um <b>modelo aprovado</b>. Quando o aluno responder, a conversa volta a ficar livre.</div>
                    <TemplatePicker key={atual ? atual.id : ""} tpls={tplsDaConversa} enviando={enviando} nomeContato={nomeAtual} onSend={function(t) { enviar(t) }} />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

    </div>
  )
}
