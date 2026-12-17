'use client'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'

// Item de um botao como a tela recebe do servidor (sem o caminho do arquivo)
export type ItemRapidaTela = { tipo: 'texto' | 'pausa' | 'imagem' | 'video' | 'audio' | 'documento'; texto?: string; s?: number; nome?: string }
export type Rapida = { id: string; canal: string; titulo: string; texto: string; tem_video?: boolean; video_nome?: string | null; itens?: ItemRapidaTela[] }

type TipoArq = 'imagem' | 'video' | 'audio' | 'documento'
// Cada bloco do editor: texto, pausa, arquivo que ja estava salvo (antigo = posicao) ou arquivo novo escolhido agora
type Bloco = { chave: string; tipo: 'texto' | 'pausa' | TipoArq; texto?: string; s?: number; nome?: string; antigo?: number; arquivo?: File }

const MAX_ITENS = 15
const MAX_PAUSA = 120
const MB = 1048576

// Formatos que o WhatsApp aceita, pela extensao do arquivo
const EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  mp4: 'video/mp4', '3gp': 'video/3gpp',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', amr: 'audio/amr',
  pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}
const CONF: Record<TipoArq, { rotulo: string; icone: string; accept: string; max: number; formatos: string }> = {
  imagem: { rotulo: 'Imagem', icone: 'photo', accept: '.jpg,.jpeg,.png,image/jpeg,image/png', max: 5, formatos: 'JPG ou PNG, até 5 MB' },
  video: { rotulo: 'Vídeo', icone: 'video', accept: '.mp4,.3gp,video/mp4,video/3gpp', max: 16, formatos: 'MP4, até 16 MB' },
  audio: { rotulo: 'Áudio', icone: 'microphone', accept: '.mp3,.m4a,.aac,.ogg,.opus,.amr,audio/*', max: 16, formatos: 'MP3, M4A ou OGG, até 16 MB' },
  documento: { rotulo: 'Documento', icone: 'file-text', accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv', max: 20, formatos: 'PDF, Word, Excel ou PowerPoint, até 20 MB' },
}

function mimeDe(f: File): string {
  const ext = (f.name.split('.').pop() || '').toLowerCase()
  return EXT_MIME[ext] || ''
}
function tipoDoMime(m: string): TipoArq | null {
  if (m.indexOf('image/') === 0) return 'imagem'
  if (m.indexOf('video/') === 0) return 'video'
  if (m.indexOf('audio/') === 0) return 'audio'
  return m ? 'documento' : null
}
function novaChave() { return 'n' + Date.now() + Math.random().toString(36).slice(2, 7) }

// Tela do admin para adicionar, editar e apagar as mensagens rapidas de um canal.
// Cada botao e uma lista de blocos enviados em ordem: texto, audio, imagem, video, documento e pausa.
export default function GerenciarRapidas({ canal, lista, onClose, onChanged }: {
  canal: 'suporte' | 'recuperacao'
  lista: Rapida[]
  onClose: () => void
  onChanged: () => void
}) {
  const [editId, setEditId] = useState<string | null>(null)
  const [titulo, setTitulo] = useState('')
  const [blocos, setBlocos] = useState<Bloco[]>([])
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [progresso, setProgresso] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const tipoEscolhido = useRef<TipoArq>('imagem')
  const [accept, setAccept] = useState(CONF.imagem.accept)
  const supabase = createClient()

  function limpar() { setEditId(null); setTitulo(''); setBlocos([]); setErro(''); setProgresso(''); if (fileRef.current) fileRef.current.value = '' }

  function cheio(): boolean {
    if (blocos.length >= MAX_ITENS) { setErro('Cada botão aceita até ' + MAX_ITENS + ' blocos.'); return true }
    return false
  }
  function addTexto() { if (cheio()) return; setErro(''); setBlocos(function(l) { return l.concat([{ chave: novaChave(), tipo: 'texto', texto: '' }]) }) }
  function addPausa() { if (cheio()) return; setErro(''); setBlocos(function(l) { return l.concat([{ chave: novaChave(), tipo: 'pausa', s: 5 }]) }) }
  function addArquivo(t: TipoArq) {
    if (cheio()) return
    tipoEscolhido.current = t
    setAccept(CONF[t].accept)
    setTimeout(function() { if (fileRef.current) { fileRef.current.value = ''; fileRef.current.click() } }, 0)
  }

  function escolherArquivos(fl: FileList | null) {
    if (!fl || fl.length === 0) return
    setErro('')
    const novos: Bloco[] = []
    const problemas: string[] = []
    for (const f of Array.from(fl)) {
      const mime = mimeDe(f)
      const t = tipoDoMime(mime)
      const tam = (f.size / MB).toFixed(1).replace('.', ',')
      if (!t) { problemas.push(f.name + ': formato não aceito pelo WhatsApp'); continue }
      if (f.size > CONF[t].max * MB) { problemas.push(f.name + ' tem ' + tam + ' MB (' + CONF[t].rotulo.toLowerCase() + ' até ' + CONF[t].max + ' MB)'); continue }
      novos.push({ chave: novaChave(), tipo: t, nome: f.name, arquivo: f })
    }
    setBlocos(function(atual) {
      const sobra = MAX_ITENS - atual.length
      if (novos.length > sobra) problemas.push('cada botão aceita até ' + MAX_ITENS + ' blocos')
      return atual.concat(novos.slice(0, Math.max(0, sobra)))
    })
    if (problemas.length) setErro('Não entrou: ' + problemas.join('; ') + '.')
    if (fileRef.current) fileRef.current.value = ''
  }

  function mudar(i: number, campos: Partial<Bloco>) { setBlocos(function(l) { return l.map(function(b, k) { return k === i ? { ...b, ...campos } : b }) }) }
  function mover(i: number, d: number) {
    setBlocos(function(l) { const j = i + d; if (j < 0 || j >= l.length) return l; const c = l.slice(); const t = c[i]; c[i] = c[j]; c[j] = t; return c })
  }
  function tirar(i: number) { setBlocos(function(l) { return l.filter(function(_x, k) { return k !== i }) }) }

  // Sobe o arquivo direto ao armazenamento e devolve os dados para gravar no botao
  async function subirArquivo(f: File): Promise<{ path: string; mime: string; nome: string } | null> {
    const mime = mimeDe(f)
    const u = await fetch('/api/whatsapp/rapidas/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ canal, filename: f.name, mime, size: f.size }) })
    const uj = await u.json().catch(function() { return {} })
    if (!u.ok) { setErro((uj.error || 'Não foi possível preparar o envio.') + ' (' + f.name + ')'); return null }
    const up = await supabase.storage.from('wa-media').uploadToSignedUrl(uj.path, uj.token, f, { contentType: uj.mime || mime })
    if (up.error) { setErro('Não foi possível enviar ' + f.name + '. Tente de novo.'); return null }
    return { path: uj.path, mime: uj.mime || mime, nome: f.name }
  }

  async function salvar() {
    if (!titulo.trim()) { setErro('Dê um nome curto para o botão.'); return }
    const temConteudo = blocos.some(function(b) { return b.tipo === 'texto' ? !!(b.texto || '').trim() : b.tipo !== 'pausa' })
    if (!temConteudo) { setErro('Adicione pelo menos um texto, áudio, imagem, vídeo ou documento.'); return }
    setSalvando(true); setErro('')
    try {
      const itens: any[] = []
      const totalNovos = blocos.filter(function(x) { return !!x.arquivo }).length
      let n = 0
      for (const b of blocos) {
        if (b.tipo === 'texto') { if ((b.texto || '').trim()) itens.push({ tipo: 'texto', texto: b.texto }) }
        else if (b.tipo === 'pausa') itens.push({ tipo: 'pausa', s: b.s || 1 })
        else if (b.arquivo) {
          n++
          setProgresso('Enviando arquivo ' + n + ' de ' + totalNovos + '…')
          const novo = await subirArquivo(b.arquivo)
          if (!novo) { setSalvando(false); setProgresso(''); return }
          itens.push({ novo })
        } else itens.push({ antigo: b.antigo })
      }
      setProgresso('')
      const r = await fetch('/api/whatsapp/rapidas', {
        method: editId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editId ? { id: editId, titulo, itens } : { canal, titulo, itens }),
      })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) { setErro(j.error || 'Não consegui salvar.'); setSalvando(false); return }
      limpar(); onChanged()
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
    setSalvando(false); setProgresso('')
  }

  function editar(r: Rapida) {
    setEditId(r.id); setTitulo(r.titulo); setErro(''); setProgresso('')
    const its = r.itens && r.itens.length ? r.itens : (r.texto ? [{ tipo: 'texto' as const, texto: r.texto }] : [])
    setBlocos(its.map(function(it, k) {
      if (it.tipo === 'texto') return { chave: 'a' + k, tipo: 'texto', texto: it.texto || '' }
      if (it.tipo === 'pausa') return { chave: 'a' + k, tipo: 'pausa', s: it.s || 1 }
      return { chave: 'a' + k, tipo: it.tipo, nome: it.nome || 'arquivo', antigo: k }
    }))
    if (fileRef.current) fileRef.current.value = ''
  }

  const [duplicando, setDuplicando] = useState('')
  async function duplicar(r: Rapida) {
    if (duplicando) return
    setDuplicando(r.id); setErro('')
    try {
      const x = await fetch('/api/whatsapp/rapidas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'duplicar', id: r.id }) })
      const j = await x.json().catch(function() { return {} })
      if (x.ok) onChanged(); else setErro(j.error || 'Não consegui duplicar.')
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
    setDuplicando('')
  }

  async function apagar(r: Rapida) {
    if (!window.confirm('Apagar o botão "' + r.titulo + '"?')) return
    const x = await fetch('/api/whatsapp/rapidas?id=' + encodeURIComponent(r.id), { method: 'DELETE' })
    if (x.ok) { if (editId === r.id) limpar(); onChanged() } else setErro('Não consegui apagar.')
  }

  function resumoBotao(r: Rapida): string {
    const its = r.itens || []
    if (its.length === 0) return r.texto
    return its.map(function(it) {
      if (it.tipo === 'texto') return '💬 ' + (it.texto || '').replace(/\s+/g, ' ').slice(0, 60)
      if (it.tipo === 'pausa') return '⏱️ ' + it.s + ' s'
      return (it.tipo === 'imagem' ? '🖼️ ' : it.tipo === 'video' ? '🎬 ' : it.tipo === 'audio' ? '🎤 ' : '📄 ') + (it.nome || 'arquivo')
    }).join('   ·   ')
  }

  const campo: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 14, fontFamily: 'inherit' }
  const bt: React.CSSProperties = { cursor: 'pointer', border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, fontWeight: 700, fontFamily: 'inherit' }
  const btAdd: React.CSSProperties = { ...bt, display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--surface)', borderRadius: 10, padding: '7px 12px', fontSize: 13 }
  const btMini: React.CSSProperties = { ...bt, padding: '3px 7px' }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 205, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
      <div onClick={function(e) { e.stopPropagation() }} style={{ background: 'var(--surface)', color: 'var(--text)', borderRadius: 14, width: '100%', maxWidth: 580, maxHeight: '92vh', overflowY: 'auto', padding: 18, boxShadow: '0 12px 40px rgba(0,0,0,0.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
          <div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>⚡ Mensagens rápidas ({canal === 'recuperacao' ? 'Recuperação' : 'Suporte'})</div>
          <button onClick={onClose} style={{ ...bt, padding: '4px 10px' }} aria-label="Fechar">✕</button>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginBottom: 12 }}>Cada mensagem vira um botão no chat. Monte os blocos na ordem em que devem chegar: texto, áudio, imagem, vídeo, documento e pausa. Use <b>{'{{nome}}'}</b> no texto para colocar o primeiro nome da pessoa.</div>

        <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: 12, marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>{editId ? 'Editando mensagem' : 'Nova mensagem'}</div>
          <input value={titulo} onChange={function(e) { setTitulo(e.target.value) }} maxLength={40} placeholder="Nome do botão (curto). Ex: 02 · Senha" style={{ ...campo, marginBottom: 10, background: 'var(--surface)' }} />
          <input ref={fileRef} type="file" multiple accept={accept} style={{ display: 'none' }} onChange={function(e) { escolherArquivos(e.target.files) }} />

          {blocos.map(function(b, i) {
            const cab = b.tipo === 'texto' ? { ic: 'message', t: 'Texto' } : b.tipo === 'pausa' ? { ic: 'clock', t: 'Pausa entre mensagens' } : { ic: CONF[b.tipo].icone, t: CONF[b.tipo].rotulo }
            return (
              <div key={b.chave} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: b.tipo === 'texto' || b.tipo === 'pausa' ? 8 : 0 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--muted2)', minWidth: 14 }}>{i + 1}</span>
                  <span style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(22,163,74,0.12)', color: '#15803d', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><i className={'ti ti-' + cab.ic} style={{ fontSize: 16 }} /></span>
                  <span style={{ fontWeight: 800, fontSize: 13.5 }}>{cab.t}</span>
                  {b.tipo !== 'texto' && b.tipo !== 'pausa' && <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: 'var(--muted2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.nome}{b.arquivo ? ' (' + (b.arquivo.size / MB).toFixed(1).replace('.', ',') + ' MB)' : ''}</span>}
                  {(b.tipo === 'texto' || b.tipo === 'pausa') && <span style={{ flex: 1 }} />}
                  <button type="button" onClick={function() { mover(i, -1) }} disabled={i === 0} aria-label="Subir" style={{ ...btMini, opacity: i === 0 ? 0.4 : 1 }}><i className="ti ti-chevron-up" /></button>
                  <button type="button" onClick={function() { mover(i, 1) }} disabled={i === blocos.length - 1} aria-label="Descer" style={{ ...btMini, opacity: i === blocos.length - 1 ? 0.4 : 1 }}><i className="ti ti-chevron-down" /></button>
                  <button type="button" onClick={function() { tirar(i) }} aria-label="Tirar este bloco" title="Tirar este bloco" style={{ ...btMini, color: '#b91c1c' }}><i className="ti ti-trash" /></button>
                </div>
                {b.tipo === 'texto' && <textarea value={b.texto || ''} onChange={function(e) { mudar(i, { texto: e.target.value }) }} rows={4} maxLength={3000} placeholder="Texto que será enviado para a pessoa…" style={{ ...campo, resize: 'vertical' }} />}
                {b.tipo === 'pausa' && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted2)' }}><span>1 segundo</span><b style={{ color: 'var(--text)', fontSize: 13 }}>{b.s} segundo{b.s === 1 ? '' : 's'}</b><span>{MAX_PAUSA} segundos</span></div>
                    <input type="range" min={1} max={MAX_PAUSA} value={b.s || 1} onChange={function(e) { mudar(i, { s: Number(e.target.value) }) }} aria-label="Tempo da pausa em segundos" style={{ width: '100%', accentColor: '#16a34a' }} />
                    <div style={{ fontSize: 11.5, color: 'var(--muted2)' }}>Espera esse tempo antes de mandar o próximo bloco, para parecer mais natural.</div>
                  </div>
                )}
              </div>
            )
          })}

          <div style={{ border: '1px dashed var(--border2)', borderRadius: 12, padding: 12, marginBottom: 10 }}>
            <div style={{ fontSize: 12.5, color: 'var(--muted2)', fontWeight: 700, marginBottom: 8 }}>Adicionar</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" onClick={addTexto} style={btAdd}><i className="ti ti-message" />Texto</button>
              <button type="button" onClick={function() { addArquivo('audio') }} style={btAdd}><i className="ti ti-microphone" />Áudio</button>
              <button type="button" onClick={function() { addArquivo('imagem') }} style={btAdd}><i className="ti ti-photo" />Imagem</button>
              <button type="button" onClick={function() { addArquivo('video') }} style={btAdd}><i className="ti ti-video" />Vídeo</button>
              <button type="button" onClick={function() { addArquivo('documento') }} style={btAdd}><i className="ti ti-file-text" />Documento</button>
              <button type="button" onClick={addPausa} style={btAdd}><i className="ti ti-clock" />Pausa</button>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted2)', marginTop: 8 }}>Até {MAX_ITENS} blocos. Imagem JPG ou PNG (5 MB), vídeo MP4 (16 MB), áudio MP3, M4A ou OGG (16 MB), documento PDF, Word, Excel ou PowerPoint (20 MB). Pode escolher vários arquivos de uma vez.</div>
          </div>

          {erro && <div style={{ color: '#b91c1c', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{erro}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={salvar} disabled={salvando} style={{ cursor: 'pointer', border: 0, background: '#16a34a', color: '#fff', borderRadius: 9, padding: '9px 16px', fontWeight: 800, fontSize: 13.5, opacity: salvando ? 0.6 : 1, fontFamily: 'inherit' }}>{salvando ? (progresso || 'Salvando…') : editId ? 'Salvar alterações' : 'Adicionar botão'}</button>
            {editId && <button onClick={limpar} style={bt}>Cancelar edição</button>}
          </div>
        </div>

        {lista.length === 0 && <div style={{ fontSize: 13, color: 'var(--muted2)', textAlign: 'center', padding: 12 }}>Nenhuma mensagem ainda.</div>}
        {lista.map(function(r) {
          return (
            <div key={r.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '9px 11px', marginBottom: 8, background: editId === r.id ? 'var(--accent-light)' : undefined }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ fontWeight: 800, fontSize: 13.5, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.titulo}</div>
                <button onClick={function() { editar(r) }} style={bt}>Editar</button>
                <button onClick={function() { duplicar(r) }} disabled={!!duplicando} title="Cria uma cópia logo abaixo" style={{ ...bt, opacity: duplicando && duplicando !== r.id ? 0.5 : 1 }}>{duplicando === r.id ? 'Duplicando…' : 'Duplicar'}</button>
                <button onClick={function() { apagar(r) }} style={{ ...bt, color: '#b91c1c' }}>Apagar</button>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 5, maxHeight: 54, overflow: 'hidden' }}>{resumoBotao(r)}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
