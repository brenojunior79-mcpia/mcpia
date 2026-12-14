'use client'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'

export type Rapida = { id: string; canal: string; titulo: string; texto: string; tem_video?: boolean; video_nome?: string | null; arquivos?: { nome: string; tipo: string }[] }

// Cada arquivo do botao: um que ja estava salvo (antigo = posicao) ou um novo escolhido agora
type ItemArq = { chave: string; nome: string; tipo: 'imagem' | 'video'; antigo?: number; arquivo?: File }
const MAX_ARQUIVOS = 10
const MB = 1048576

// Tela do admin para adicionar, editar e apagar as mensagens rapidas de um canal
export default function GerenciarRapidas({ canal, lista, onClose, onChanged }: {
  canal: 'suporte' | 'recuperacao'
  lista: Rapida[]
  onClose: () => void
  onChanged: () => void
}) {
  const [editId, setEditId] = useState<string | null>(null)
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [itens, setItens] = useState<ItemArq[]>([])
  const [progresso, setProgresso] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  function limpar() { setEditId(null); setTitulo(''); setTexto(''); setErro(''); setItens([]); setProgresso(''); if (fileRef.current) fileRef.current.value = '' }

  // Tipo do arquivo pelo formato (o WhatsApp aceita imagem JPG/PNG ate 5 MB e video MP4/3GP ate 16 MB)
  function mimeDe(f: File): string {
    const ext = (f.name.split('.').pop() || '').toLowerCase()
    if (f.type === 'image/jpeg' || f.type === 'image/png') return f.type
    if (f.type === 'video/mp4' || f.type === 'video/3gpp') return f.type
    if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
    if (ext === 'png') return 'image/png'
    if (ext === 'mp4') return 'video/mp4'
    if (ext === '3gp') return 'video/3gpp'
    return ''
  }

  function escolherArquivos(lista: FileList | null) {
    if (!lista || lista.length === 0) return
    setErro('')
    const novos: ItemArq[] = []
    const problemas: string[] = []
    for (const f of Array.from(lista)) {
      const mime = mimeDe(f)
      const tam = (f.size / MB).toFixed(1).replace('.', ',')
      if (!mime) { problemas.push(f.name + ': use imagem JPG/PNG ou vídeo MP4'); continue }
      if (mime.indexOf('image') === 0 && f.size > 5 * MB) { problemas.push(f.name + ' tem ' + tam + ' MB (imagem até 5 MB)'); continue }
      if (mime.indexOf('video') === 0 && f.size > 16 * MB) { problemas.push(f.name + ' tem ' + tam + ' MB (vídeo até 16 MB)'); continue }
      novos.push({ chave: 'n' + Date.now() + Math.random().toString(36).slice(2, 7), nome: f.name, tipo: mime.indexOf('image') === 0 ? 'imagem' : 'video', arquivo: f })
    }
    setItens(function(atual) {
      const sobra = MAX_ARQUIVOS - atual.length
      if (novos.length > sobra) problemas.push('Cada botão aceita até ' + MAX_ARQUIVOS + ' arquivos')
      return atual.concat(novos.slice(0, Math.max(0, sobra)))
    })
    if (problemas.length) setErro('Não entrou: ' + problemas.join('; ') + '.')
    if (fileRef.current) fileRef.current.value = ''
  }

  function moverItem(i: number, d: number) {
    setItens(function(l) { const j = i + d; if (j < 0 || j >= l.length) return l; const c = l.slice(); const t = c[i]; c[i] = c[j]; c[j] = t; return c })
  }
  function tirarItem(i: number) { setItens(function(l) { return l.filter(function(_x, k) { return k !== i }) }) }

  // Sobe o arquivo direto ao armazenamento e devolve os dados para gravar no botao
  async function subirArquivo(f: File): Promise<{ path: string; mime: string; nome: string } | null> {
    const mime = mimeDe(f)
    const u = await fetch('/api/whatsapp/rapidas/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ canal, filename: f.name, mime, size: f.size }) })
    const uj = await u.json().catch(function() { return {} })
    if (!u.ok) { setErro((uj.error || 'Não foi possível preparar o envio.') + ' (' + f.name + ')'); return null }
    const up = await supabase.storage.from('wa-media').uploadToSignedUrl(uj.path, uj.token, f, { contentType: mime })
    if (up.error) { setErro('Não foi possível enviar ' + f.name + '. Tente de novo.'); return null }
    return { path: uj.path, mime, nome: f.name }
  }

  async function salvar() {
    if (!titulo.trim() || (!texto.trim() && itens.length === 0)) { setErro('Preencha o título do botão e a mensagem (ou escolha uma imagem ou vídeo).'); return }
    setSalvando(true); setErro('')
    try {
      const arquivos: any[] = []
      const totalNovos = itens.filter(function(x) { return !!x.arquivo }).length
      let n = 0
      for (const it of itens) {
        if (it.arquivo) {
          n++
          setProgresso('Enviando arquivo ' + n + ' de ' + totalNovos + '…')
          const novo = await subirArquivo(it.arquivo)
          if (!novo) { setSalvando(false); setProgresso(''); return }
          arquivos.push({ novo })
        } else arquivos.push({ antigo: it.antigo })
      }
      setProgresso('')
      const r = await fetch('/api/whatsapp/rapidas', {
        method: editId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editId ? { id: editId, titulo, texto, arquivos } : { canal, titulo, texto, arquivos }),
      })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) { setErro(j.error || 'Não consegui salvar.'); setSalvando(false); return }
      limpar(); onChanged()
    } catch (e) { setErro('Sem conexão. Tente de novo.') }
    setSalvando(false); setProgresso('')
  }

  async function apagar(r: Rapida) {
    if (!window.confirm('Apagar o botão "' + r.titulo + '"?')) return
    const x = await fetch('/api/whatsapp/rapidas?id=' + encodeURIComponent(r.id), { method: 'DELETE' })
    if (x.ok) { if (editId === r.id) limpar(); onChanged() } else setErro('Não consegui apagar.')
  }

  const campo: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 14, fontFamily: 'inherit' }
  const bt: React.CSSProperties = { cursor: 'pointer', border: '1px solid var(--border2)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 8, padding: '6px 10px', fontSize: 12.5, fontWeight: 700 }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 205, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14 }}>
      <div onClick={function(e) { e.stopPropagation() }} style={{ background: 'var(--surface)', color: 'var(--text)', borderRadius: 14, width: '100%', maxWidth: 560, maxHeight: '92vh', overflowY: 'auto', padding: 18, boxShadow: '0 12px 40px rgba(0,0,0,0.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
          <div style={{ fontWeight: 800, fontSize: 16, flex: 1 }}>⚡ Mensagens rápidas ({canal === 'recuperacao' ? 'Recuperação' : 'Suporte'})</div>
          <button onClick={onClose} style={{ ...bt, padding: '4px 10px' }} aria-label="Fechar">✕</button>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginBottom: 12 }}>Cada mensagem vira um botão no chat: um clique e ela é enviada na hora. Use <b>{'{{nome}}'}</b> para colocar o primeiro nome da pessoa.</div>

        <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: 12, marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>{editId ? 'Editando mensagem' : 'Nova mensagem'}</div>
          <input value={titulo} onChange={function(e) { setTitulo(e.target.value) }} maxLength={40} placeholder="Nome do botão (curto). Ex: 02 · Senha" style={{ ...campo, marginBottom: 8 }} />
          <textarea value={texto} onChange={function(e) { setTexto(e.target.value) }} rows={5} maxLength={3000} placeholder="Texto que será enviado para a pessoa… (com imagem ou vídeo, vira a legenda do primeiro arquivo)" style={{ ...campo, resize: 'vertical', marginBottom: 8 }} />
          <div style={{ marginBottom: 8, padding: '9px 11px', border: '1px dashed var(--border2)', borderRadius: 9 }}>
            <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,video/mp4,video/3gpp,.jpg,.jpeg,.png,.mp4,.3gp" style={{ display: 'none' }} onChange={function(e) { escolherArquivos(e.target.files) }} />
            {itens.map(function(it, i) {
              return (
                <div key={it.chave} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6, padding: '5px 8px', borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--muted2)', minWidth: 16 }}>{i + 1}</span>
                  <span aria-hidden="true">{it.tipo === 'imagem' ? '🖼️' : '🎬'}</span>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.nome}{it.arquivo ? ' (' + (it.arquivo.size / MB).toFixed(1).replace('.', ',') + ' MB)' : ''}</span>
                  <button type="button" onClick={function() { moverItem(i, -1) }} disabled={i === 0} aria-label="Subir" style={{ ...bt, padding: '3px 7px', opacity: i === 0 ? 0.4 : 1 }}><i className="ti ti-chevron-up" /></button>
                  <button type="button" onClick={function() { moverItem(i, 1) }} disabled={i === itens.length - 1} aria-label="Descer" style={{ ...bt, padding: '3px 7px', opacity: i === itens.length - 1 ? 0.4 : 1 }}><i className="ti ti-chevron-down" /></button>
                  <button type="button" onClick={function() { tirarItem(i) }} aria-label="Tirar" style={{ ...bt, padding: '3px 8px', color: '#b91c1c' }}>Tirar</button>
                </div>
              )
            })}
            {itens.length < MAX_ARQUIVOS && <button type="button" onClick={function() { if (fileRef.current) fileRef.current.click() }} style={bt}>➕ {itens.length ? 'Adicionar mais imagens ou vídeos' : 'Adicionar imagens ou vídeos'}</button>}
            <div style={{ fontSize: 11.5, color: 'var(--muted2)', marginTop: 6 }}>Opcional. Até {MAX_ARQUIVOS} arquivos, enviados nesta ordem: imagem JPG ou PNG (até 5 MB) e vídeo MP4 (até 16 MB). Pode escolher vários de uma vez. O texto acima vai como legenda do primeiro arquivo.</div>
          </div>
          {erro && <div style={{ color: '#b91c1c', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>{erro}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={salvar} disabled={salvando} style={{ cursor: 'pointer', border: 0, background: '#16a34a', color: '#fff', borderRadius: 9, padding: '9px 16px', fontWeight: 800, fontSize: 13.5, opacity: salvando ? 0.6 : 1 }}>{salvando ? (progresso || 'Salvando…') : editId ? 'Salvar alterações' : 'Adicionar'}</button>
            {editId && <button onClick={limpar} style={bt}>Cancelar edição</button>}
          </div>
        </div>

        {lista.length === 0 && <div style={{ fontSize: 13, color: 'var(--muted2)', textAlign: 'center', padding: 12 }}>Nenhuma mensagem ainda.</div>}
        {lista.map(function(r) {
          return (
            <div key={r.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '9px 11px', marginBottom: 8, background: editId === r.id ? 'var(--accent-light)' : undefined }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ fontWeight: 800, fontSize: 13.5, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.tem_video ? ((r.arquivos && r.arquivos.length && r.arquivos.every(function(a) { return a.tipo === 'imagem' })) ? '🖼️ ' : '🎬 ') : ''}{r.titulo}</div>
                <button onClick={function() { setEditId(r.id); setTitulo(r.titulo); setTexto(r.texto); setErro(''); setProgresso(''); setItens((r.arquivos && r.arquivos.length ? r.arquivos : (r.tem_video ? [{ nome: r.video_nome || 'video.mp4', tipo: 'video' }] : [])).map(function(a, k) { return { chave: 'a' + k, nome: a.nome, tipo: a.tipo === 'imagem' ? 'imagem' : 'video', antigo: k } })); if (fileRef.current) fileRef.current.value = '' }} style={bt}>Editar</button>
                <button onClick={function() { apagar(r) }} style={{ ...bt, color: '#b91c1c' }}>Apagar</button>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 5, whiteSpace: 'pre-wrap', maxHeight: 64, overflow: 'hidden' }}>{r.tem_video ? (r.arquivos && r.arquivos.length > 1 ? '📎 ' + r.arquivos.length + ' arquivos' : (r.arquivos && r.arquivos[0] && r.arquivos[0].tipo === 'imagem' ? '🖼️ Imagem: ' : '🎬 Vídeo: ') + (r.video_nome || 'arquivo')) + (r.texto ? ' — ' : '') : ''}{r.texto}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
