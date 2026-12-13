'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import SeletorProduto from '@/components/whatsapp/SeletorProduto'
import { createClient } from '@/lib/supabase-browser'
import { EVENTOS, VARIAVEIS } from '@/lib/waAutoTipos'
import { ehEnvio, fimExpandido, novoId, textoAtraso, MAX_ITENS, MAX_PAUSA_S, ROTULO_TIPO, type ItemMsg, type PassoSeq, type Pos, type Sequencia, type Unidade } from '@/lib/waSeqTipos'

export type StatsSeq = { runs: { step_index: number; status: string; vencido: boolean; n: number }[]; sends: { step_id: string; status: string; n: number }[] }
export type ConexaoSeq = { id: string; name: string; display_phone: string | null; active: boolean }
type Modelo = { name: string; language: string; status: string; body: string; vars: number }

const W = 220          // largura de cada bloco
const GAP = 90         // espaco entre blocos
const PORTA_Y = 22     // altura da bolinha de entrada (a partir do topo do bloco)
const OFFS = [70, 0, 96, 24] // alturas alternadas, como no desenho do exemplo

const MENU: { tipo: PassoSeq['tipo']; icone: string; cor: string; desc: string }[] = [
  { tipo: 'atraso', icone: '⏱', cor: '#ef4444', desc: 'Espera um tempo antes do próximo bloco' },
  { tipo: 'resposta', icone: '↩️', cor: '#8b5cf6', desc: 'Espera a pessoa responder antes de continuar' },
  { tipo: 'ia', icone: '🤖', cor: '#0ea5e9', desc: 'A IA continua a conversa, sem cumprimentar de novo' },
  { tipo: 'texto', icone: '💬', cor: '#16a34a', desc: 'Envia uma mensagem de texto' },
  { tipo: 'audio', icone: '🎤', cor: '#16a34a', desc: 'Envia um áudio' },
  { tipo: 'imagem', icone: '🖼️', cor: '#16a34a', desc: 'Envia uma imagem com legenda' },
  { tipo: 'video', icone: '🎬', cor: '#16a34a', desc: 'Envia um vídeo com legenda' },
  { tipo: 'mensagens', icone: '🗂️', cor: '#16a34a', desc: 'Texto, áudio, imagem, vídeo e documento no mesmo bloco' },
  { tipo: 'modelo', icone: '📄', cor: '#16a34a', desc: 'Modelo aprovado da Meta (vale depois de 24 horas)' },
]
function iconeDe(tipo: string): string { const m = MENU.find(function(x) { return x.tipo === tipo }); return m ? m.icone : '📎' }

// Itens do bloco "Várias mensagens"
const ITENS: { tipo: ItemMsg['tipo']; nome: string; ti: string; icone: string }[] = [
  { tipo: 'texto', nome: 'Texto', ti: 'ti-message-circle', icone: '💬' },
  { tipo: 'audio', nome: 'Áudio', ti: 'ti-microphone', icone: '🎤' },
  { tipo: 'imagem', nome: 'Imagem', ti: 'ti-photo', icone: '🖼️' },
  { tipo: 'video', nome: 'Vídeo', ti: 'ti-video', icone: '🎬' },
  { tipo: 'documento', nome: 'Documento', ti: 'ti-file-text', icone: '📄' },
  { tipo: 'pausa', nome: 'Pausa', ti: 'ti-clock', icone: '⏱' },
]
function novoItem(tipo: ItemMsg['tipo']): ItemMsg {
  const id = novoId()
  if (tipo === 'texto') return { id, tipo, texto: '' }
  if (tipo === 'pausa') return { id, tipo, segundos: 5 }
  if (tipo === 'audio') return { id, tipo, path: '', mime: '', nome: '' }
  return { id, tipo, path: '', mime: '', nome: '', legenda: '' }
}
// Um bloco de mensagem simples vira o primeiro item do bloco "Várias mensagens" (mantem o id, para os numeros continuarem)
function itemDoPasso(p: PassoSeq): ItemMsg | null {
  if (p.tipo === 'texto') return { id: p.id, tipo: 'texto', texto: p.texto }
  if (p.tipo === 'audio') return { id: p.id, tipo: 'audio', path: p.path, mime: p.mime, nome: p.nome }
  if (p.tipo === 'imagem' || p.tipo === 'video' || p.tipo === 'documento') return { id: p.id, tipo: p.tipo, path: p.path, mime: p.mime, nome: p.nome, legenda: p.legenda }
  return null
}
function resumoItem(it: ItemMsg): string {
  if (it.tipo === 'texto') return '💬 ' + (it.texto.trim() || '(texto vazio)')
  if (it.tipo === 'pausa') return '⏱ Pausa de ' + it.segundos + ' s'
  const ic = it.tipo === 'audio' ? '🎤 ' : it.tipo === 'imagem' ? '🖼️ ' : it.tipo === 'video' ? '🎬 ' : '📄 '
  return ic + (it.path ? (it.nome || it.tipo) : '(sem arquivo)')
}
type TipoArquivo = 'audio' | 'imagem' | 'video' | 'documento'
const ACEITA: Record<TipoArquivo, string> = { audio: 'audio/*', imagem: 'image/jpeg,image/png', video: 'video/mp4,video/3gpp', documento: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv' }
const LIMITE_TXT: Record<TipoArquivo, string> = { audio: 'mp3, m4a, aac, ogg ou amr, até 16 MB.', imagem: 'JPG ou PNG, até 5 MB.', video: 'MP4 ou 3GP, até 16 MB.', documento: 'PDF, Word, Excel, PowerPoint ou texto, até 20 MB.' }

function novoPasso(tipo: PassoSeq['tipo']): PassoSeq {
  const id = novoId()
  if (tipo === 'mensagens') return { id, tipo, itens: [novoItem('texto')] }
  if (tipo === 'documento') return { id, tipo, path: '', mime: '', nome: '', legenda: '' }
  if (tipo === 'atraso') return { id, tipo, valor: 5, unidade: 'segundos' }
  if (tipo === 'ia') return { id, tipo }
  if (tipo === 'resposta') return { id, tipo, valor: 0, unidade: 'horas', aoExpirar: 'encerrar' }
  if (tipo === 'texto') return { id, tipo, texto: '' }
  if (tipo === 'audio') return { id, tipo, path: '', mime: '', nome: '' }
  if (tipo === 'imagem') return { id, tipo, path: '', mime: '', nome: '', legenda: '' }
  if (tipo === 'video') return { id, tipo, path: '', mime: '', nome: '', legenda: '' }
  return { id, tipo: 'modelo', template: '', language: 'pt_BR', params: [] }
}

// ---------- numeros de cada bloco ----------
function numeros(st: StatsSeq | undefined, passos: PassoSeq[], i: number) {
  const s = st || { runs: [], sends: [] }
  const p = passos[i]
  // O motor conta os passos com cada mensagem de "Várias mensagens" separada: fim = posicao logo depois deste bloco
  const fim = fimExpandido(passos, i)
  if (p && (p.tipo === 'atraso' || p.tipo === 'resposta' || p.tipo === 'ia')) {
    let agendado = 0, pendente = 0, concluido = 0
    for (const r of s.runs) {
      if (r.status === 'ativo' && r.step_index === fim) { if (r.vencido) pendente += r.n; else agendado += r.n }
      else if (r.step_index > fim || (r.status === 'concluido' && r.step_index === fim)) concluido += r.n
    }
    return { agendado, pendente, concluido }
  }
  // Várias mensagens: enviado/entregue/lido contam pela primeira mensagem (uma por pessoa); falha conta qualquer uma
  const ids = p && p.tipo === 'mensagens' ? p.itens.filter(function(x) { return x.tipo !== 'pausa' }).map(function(x) { return x.id }) : p ? [p.id] : []
  const base = ids[0]
  let enviado = 0, entregue = 0, lido = 0, falha = 0
  for (const x of s.sends) {
    if (ids.indexOf(x.step_id) < 0) continue
    if (x.status === 'failed') falha += x.n
    else if (x.step_id === base) { enviado += x.n; if (x.status === 'delivered' || x.status === 'read') entregue += x.n; if (x.status === 'read') lido += x.n }
  }
  const pct = function(a: number, b: number) { return b > 0 ? Math.round((a / b) * 100) + '%' : '0%' }
  return { enviado, entregue: pct(entregue, enviado), lido: pct(lido, enviado), falha: pct(falha, enviado + falha) }
}

const tituloCartao: React.CSSProperties = { fontWeight: 800, fontSize: 14, color: 'var(--text)', lineHeight: 1.25 }
const etiqueta: React.CSSProperties = { fontSize: 10.5, fontWeight: 800, letterSpacing: 0.6, color: 'var(--muted2)', textTransform: 'uppercase' }
const caixa: React.CSSProperties = { background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', fontSize: 12, color: 'var(--text)', lineHeight: 1.4, wordBreak: 'break-word' }
const lab: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: 'var(--text)', marginBottom: 4, display: 'block' }

function Numeros({ itens }: { itens: [string, string | number][] }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', gap: 4 }}>
      {itens.map(function(x) {
        return (
          <div key={x[0]} style={{ textAlign: 'center', flex: 1 }}>
            <div style={{ fontSize: 9.5, color: 'var(--muted2)', fontWeight: 600 }}>{x[0]}</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)' }}>{x[1]}</div>
          </div>
        )
      })}
    </div>
  )
}

export default function ConstrutorFluxo({ inicial, conexoes, stats, onVoltar }: { inicial: Sequencia; conexoes: ConexaoSeq[]; stats?: StatsSeq; onVoltar: (recarregar: boolean) => void }) {
  // Blocos soltos (fora do fluxo, nao rodam) ficam guardados em trigger.soltos. Na tela ficam no fim da lista;
  // corteId = primeiro bloco solto (dali em diante nada roda). null = todos ligados.
  const [seq, setSeq] = useState<Sequencia>(function() {
    const soltosIni: PassoSeq[] = Array.isArray((inicial.trigger as any).soltos) ? (inicial.trigger as any).soltos : []
    const tr: any = { ...inicial.trigger }
    delete tr.soltos
    return { ...inicial, trigger: tr, steps: inicial.steps.concat(soltosIni) }
  })
  const [corteId, setCorteId] = useState<string | null>(function() {
    const soltosIni: PassoSeq[] = Array.isArray((inicial.trigger as any).soltos) ? (inicial.trigger as any).soltos : []
    return soltosIni.length ? soltosIni[0].id : null
  })
  const [linhaSel, setLinhaSel] = useState<number | null>(null)
  const [ligando, setLigando] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  const [id, setId] = useState<string | undefined>(inicial.id)
  const [sel, setSel] = useState<string>('gatilho')
  const [menu, setMenu] = useState<{ i: number; x: number; y: number } | null>(null) // i: -1 = depois do gatilho; i = depois do bloco i (x,y = onde abrir, na tela)
  const [sujo, setSujo] = useState(!inicial.id)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState('')
  const [view, setView] = useState({ x: 24, y: 8, k: 1 })
  const [alturas, setAlturas] = useState<Record<string, number>>({})
  const [palavrasTxt, setPalavrasTxt] = useState((inicial.trigger.tipo === 'palavra' ? inicial.trigger.palavras : []).join(', '))
  const [modelos, setModelos] = useState<Modelo[]>([])
  const [carregandoModelos, setCarregandoModelos] = useState(false)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [enviandoId, setEnviandoId] = useState<string | null>(null) // bloco ou item cujo arquivo esta subindo
  const enviando = enviandoId !== null
  const [teste, setTeste] = useState(false)
  const [tNum, setTNum] = useState('')
  const [tNome, setTNome] = useState('')
  const [tPular, setTPular] = useState(true)
  const [testando, setTestando] = useState(false)
  const [busca, setBusca] = useState('')
  const [blocosRecolhidos, setBlocosRecolhidos] = useState(false)
  const [painelFechado, setPainelFechado] = useState(false)
  useEffect(function() {
    try {
      setBlocosRecolhidos(localStorage.getItem('mcpia_fluxo_blocos') === 'recolhido')
      setPainelFechado(localStorage.getItem('mcpia_fluxo_painel') === 'fechado')
    } catch (e) { /* sem armazenamento: comeca aberto */ }
  }, [])
  function recolherBlocos(v: boolean) { setBlocosRecolhidos(v); try { localStorage.setItem('mcpia_fluxo_blocos', v ? 'recolhido' : 'aberto') } catch (e) {} }
  function fecharPainel(v: boolean) { setPainelFechado(v); try { localStorage.setItem('mcpia_fluxo_painel', v ? 'fechado' : 'aberto') } catch (e) {} }
  const [dragPos, setDragPos] = useState<{ key: string; x: number; y: number } | null>(null)
  const arrNo = useRef<{ key: string; sx: number; sy: number; ox: number; oy: number; moveu: boolean; id: number } | null>(null)
  const posRef = useRef<Record<string, Pos>>({})
  const area = useRef<HTMLDivElement>(null)
  const refs = useRef<Record<string, HTMLDivElement | null>>({})
  const arrasto = useRef<{ x: number; y: number; vx: number; vy: number; moveu: boolean; id: number } | null>(null)
  const viewRef = useRef(view)
  viewRef.current = view

  // Escolhe sozinho o numero quando so existe um ativo
  useEffect(function() {
    if (!seq.connection_id) {
      const ativos = conexoes.filter(function(c) { return c.active })
      if (ativos.length === 1) setSeq(function(s) { return { ...s, connection_id: ativos[0].id } })
    }
  }, [])

  function mudar(fn: (s: Sequencia) => Sequencia) { setSeq(fn); setSujo(true); setOk('') }

  // Modelos aprovados do numero escolhido
  useEffect(function() {
    if (!seq.connection_id) { setModelos([]); return }
    setCarregandoModelos(true)
    fetch('/api/whatsapp/templates?connection=' + seq.connection_id, { cache: 'no-store' })
      .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, j: j } }) })
      .then(function(x) { setModelos(x.ok ? (x.j.templates || []).filter(function(t: Modelo) { return t.status === 'APPROVED' }) : []) })
      .catch(function() { setModelos([]) }).finally(function() { setCarregandoModelos(false) })
  }, [seq.connection_id])

  // Altura real de cada bloco (para desenhar as linhas)
  useLayoutEffect(function() {
    const novo: Record<string, number> = {}
    let mudou = false
    for (const k of Object.keys(refs.current)) {
      const el = refs.current[k]
      if (el) { novo[k] = el.offsetHeight; if (alturas[k] !== el.offsetHeight) mudou = true }
    }
    if (mudou) setAlturas(novo)
  })

  // Link para tocar/ver o arquivo do bloco selecionado
  const passoSel = seq.steps.find(function(s) { return s.id === sel })
  const caminhosSel: string[] = !passoSel ? [] : passoSel.tipo === 'mensagens'
    ? passoSel.itens.map(function(x) { return x.tipo !== 'texto' && x.tipo !== 'pausa' ? x.path : '' }).filter(Boolean)
    : (passoSel.tipo === 'audio' || passoSel.tipo === 'imagem' || passoSel.tipo === 'video' || passoSel.tipo === 'documento') && passoSel.path ? [passoSel.path] : []
  const chaveCaminhos = caminhosSel.join('|')
  useEffect(function() {
    for (const c of caminhosSel) {
      if (urls[c]) continue
      fetch('/api/whatsapp/seq/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ver: c }) })
        .then(function(r) { return r.json() }).then(function(j) { if (j.url) setUrls(function(u) { return { ...u, [c]: j.url } }) }).catch(function() {})
    }
  }, [chaveCaminhos])

  const idxCorte = corteId ? seq.steps.findIndex(function(x) { return x.id === corteId }) : -1
  const conectados = idxCorte >= 0 ? idxCorte : seq.steps.length
  function apagarLinha(k: number) {
    // linha k liga nos[k] ao bloco de indice k: ele e os seguintes ficam soltos
    const alvo = seq.steps[k]
    if (!alvo) return
    setCorteId(alvo.id); setLinhaSel(null)
    mudar(function(s) { return s })
  }
  function religar() { setCorteId(null); mudar(function(s) { return s }) }
  function setPasso(pid: string, fn: (p: PassoSeq) => PassoSeq) { mudar(function(s) { return { ...s, steps: s.steps.map(function(p) { return p.id === pid ? fn(p) : p }) } }) }
  // Quadro livre: depois que um bloco foi arrastado, todos guardam a propria posicao
  const livre = !!seq.trigger.pos || seq.steps.some(function(x) { return !!x.pos })
  function comPosicoes(s: Sequencia, troca: Record<string, Pos>): Sequencia {
    const atual = posRef.current
    const P = function(key: string, own?: Pos) { return troca[key] || own || atual[key] }
    return { ...s, trigger: { ...s.trigger, pos: P('gatilho', s.trigger.pos) } as any, steps: s.steps.map(function(p) { return { ...p, pos: P(p.id, p.pos) } as PassoSeq }) }
  }
  function adicionar(depoisDe: number, tipo: PassoSeq['tipo'], onde?: Pos) {
    const p = novoPasso(tipo)
    const soltoLivre = livre || !!onde
    mudar(function(s) {
      const base = soltoLivre ? comPosicoes(s, {}) : s
      const l = base.steps.slice()
      if (soltoLivre) {
        const ant = depoisDe < 0 ? base.trigger.pos : (l[depoisDe] ? l[depoisDe].pos : undefined)
        p.pos = onde || (ant ? { x: ant.x + W + GAP, y: ant.y } : undefined)
      }
      l.splice(depoisDe + 1, 0, p)
      return { ...base, steps: l }
    })
    setMenu(null); setSel(p.id)
    setTimeout(function() { mostrarNo(p.id) }, 40)
  }
  function duplicar(i: number) {
    const o = seq.steps[i]
    const c: PassoSeq = { ...(o as any), id: novoId(), ...(o.tipo === 'mensagens' ? { itens: o.itens.map(function(x) { return { ...x, id: novoId() } }) } : {}), ...(o.pos ? { pos: { x: o.pos.x + 30, y: o.pos.y + 40 } } : {}) }
    mudar(function(s) { const l = s.steps.slice(); l.splice(i + 1, 0, c); return { ...s, steps: l } })
    setSel(c.id)
  }
  function remover(i: number) {
    const o = seq.steps[i]
    if (corteId === o.id) { const prox = seq.steps[i + 1]; setCorteId(prox ? prox.id : null) }
    mudar(function(s) { return { ...s, steps: s.steps.filter(function(p) { return p.id !== o.id }) } })
    if (sel === o.id) setSel('gatilho')
  }

  async function salvar(comEnabled?: boolean): Promise<boolean> {
    setSalvando(true); setMsg(''); setOk('')
    const ligados = seq.steps.slice(0, conectados)
    const soltos = seq.steps.slice(conectados)
    const corpo: any = { action: 'salvar', ...seq, steps: ligados, trigger: { ...seq.trigger, ...(soltos.length ? { soltos } : {}) }, id, ...(comEnabled === undefined ? {} : { enabled: comEnabled }) }
    try {
      const r = await fetch('/api/whatsapp/seq', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) { setMsg(j.error || 'Não foi possível salvar.'); setSalvando(false); return false }
      if (j.id) setId(j.id)
      if (comEnabled !== undefined) setSeq(function(s) { return { ...s, enabled: comEnabled } })
      setSujo(false); setOk('Salvo!')
      setSalvando(false)
      return true
    } catch (e) { setMsg('Sem conexão. Tente de novo.'); setSalvando(false); return false }
  }

  async function alternarLigado() {
    await salvar(!seq.enabled)
  }

  async function apagar() {
    if (!id) { onVoltar(false); return }
    if (!window.confirm('Apagar o fluxo "' + (seq.name || 'sem nome') + '"? Quem está no meio dele deixa de receber as próximas mensagens.')) return
    try { await fetch('/api/whatsapp/seq', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'apagar', id }) }) } catch (e) {}
    onVoltar(true)
  }

  async function testar() {
    setMsg(''); setOk('')
    if (sujo) { const salvou = await salvar(); if (!salvou) return }
    if (!id && !sujo) { setMsg('Salve o fluxo antes de testar.'); return }
    setTestando(true)
    try {
      const r = await fetch('/api/whatsapp/seq', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'teste', id, numero: tNum, nome: tNome, pularAtrasos: tPular }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setMsg(j.error || 'Não foi possível testar.'); else setOk('Teste agendado! Chega no seu WhatsApp em até 15 segundos.')
    } catch (e) { setMsg('Sem conexão.') }
    setTestando(false)
  }

  // Sobe o arquivo direto para o armazenamento; devolve onde ficou (ou null, com o motivo na tela)
  async function subirArquivo(quem: string, tipo: TipoArquivo, f: File): Promise<{ path: string; mime: string; nome: string } | null> {
    setEnviandoId(quem); setMsg('')
    try {
      const r = await fetch('/api/whatsapp/seq/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mime: f.type, size: f.size, filename: f.name }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) { setMsg(j.error || 'Não consegui enviar o arquivo.'); return null }
      const esperado = tipo === 'imagem' ? 'image' : tipo === 'documento' ? 'document' : tipo
      if (j.kind !== esperado) { setMsg('Esse arquivo não é ' + (tipo === 'audio' ? 'um áudio' : tipo === 'imagem' ? 'uma imagem' : tipo === 'video' ? 'um vídeo' : 'um documento') + '.'); return null }
      const up = await createClient().storage.from('wa-media').uploadToSignedUrl(j.path, j.token, f, { contentType: j.mime })
      if (up.error) { setMsg('Não consegui enviar o arquivo. Tente de novo.'); return null }
      setUrls(function(u) { const c = { ...u }; delete c[j.path]; return c })
      return { path: j.path, mime: j.mime, nome: f.name }
    } catch (e) { setMsg('Não consegui enviar o arquivo. Tente de novo.'); return null }
    finally { setEnviandoId(null) }
  }

  async function enviarArquivo(p: PassoSeq, f: File) {
    if (p.tipo !== 'audio' && p.tipo !== 'imagem' && p.tipo !== 'video' && p.tipo !== 'documento') return
    const a = await subirArquivo(p.id, p.tipo, f)
    if (a) setPasso(p.id, function(x) { return { ...(x as any), path: a.path, mime: a.mime, nome: a.nome } })
  }

  // ---------- bloco "Várias mensagens" ----------
  function setItens(pid: string, fn: (l: ItemMsg[]) => ItemMsg[]) {
    setPasso(pid, function(x) { return x.tipo === 'mensagens' ? { ...x, itens: fn(x.itens) } : x })
  }
  function setItem(pid: string, iid: string, fn: (it: ItemMsg) => ItemMsg) {
    setItens(pid, function(l) { return l.map(function(it) { return it.id === iid ? fn(it) : it }) })
  }
  function moverItem(pid: string, iid: string, d: number) {
    setItens(pid, function(l) {
      const i = l.findIndex(function(x) { return x.id === iid }), j = i + d
      if (i < 0 || j < 0 || j >= l.length) return l
      const c = l.slice(); const t = c[i]; c[i] = c[j]; c[j] = t
      return c
    })
  }
  // Adiciona mais uma mensagem ao bloco. Um bloco simples (texto, áudio, imagem, vídeo) vira "Várias mensagens" com o que já tinha em primeiro.
  function adicionarItem(p: PassoSeq, tipo: ItemMsg['tipo']) {
    const novo = novoItem(tipo)
    if (p.tipo === 'mensagens') {
      if (p.itens.length >= MAX_ITENS) { setMsg('Cabem até ' + MAX_ITENS + ' mensagens em um bloco. Crie outro bloco para continuar.'); return }
      setItens(p.id, function(l) { return l.concat(novo) })
      return
    }
    const primeiro = itemDoPasso(p)
    if (!primeiro) return
    const nid = novoId()
    mudar(function(s) { return { ...s, steps: s.steps.map(function(x) { return x.id === p.id ? ({ id: nid, tipo: 'mensagens', itens: [primeiro, novo], ...(x.pos ? { pos: x.pos } : {}) } as PassoSeq) : x }) } })
    if (corteId === p.id) setCorteId(nid)
    setSel(nid)
  }
  async function arquivoDoItem(pid: string, it: ItemMsg, f: File) {
    if (it.tipo === 'texto' || it.tipo === 'pausa') return
    const a = await subirArquivo(it.id, it.tipo, f)
    if (a) setItem(pid, it.id, function(x) { return { ...(x as any), path: a.path, mime: a.mime, nome: a.nome } })
  }

  function voltar() {
    if (sujo && !window.confirm('Tem alterações que não foram salvas. Sair mesmo assim?')) return
    onVoltar(true)
  }

  // ---------- posicoes ----------
  const nos: { key: string; passo: PassoSeq | null; i: number }[] = [{ key: 'gatilho', passo: null, i: -1 }]
  seq.steps.forEach(function(p, i) { nos.push({ key: p.id, passo: p, i }) })
  const pos: Pos[] = nos.map(function(n, k) {
    if (dragPos && dragPos.key === n.key) return { x: dragPos.x, y: dragPos.y }
    const own = n.passo ? n.passo.pos : seq.trigger.pos
    return own || { x: 40 + k * (W + GAP), y: OFFS[k % OFFS.length] + 30 }
  })
  const mapa: Record<string, Pos> = {}
  nos.forEach(function(n, k) { mapa[n.key] = pos[k] })
  posRef.current = mapa
  const h = function(key: string) { return alturas[key] || 110 }
  const minX = Math.min(...pos.map(function(p) { return p.x }))
  const minY = Math.min(...pos.map(function(p) { return p.y }))
  const maxX = Math.max(...pos.map(function(p) { return p.x })) + W
  const maxY = Math.max(...nos.map(function(n, k) { return pos[k].y + h(n.key) }))
  const largura = Math.max(0, maxX) + 400
  const altura = Math.max(0, maxY) + 200

  // ---------- mover e dar zoom no quadro ----------
  function limita(k: number) { return Math.min(2, Math.max(0.3, k)) }
  function zoomEm(cx: number, cy: number, fator: number) {
    setView(function(v) {
      const k = limita(v.k * fator)
      const r = k / v.k
      return { k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }
    })
  }
  function zoomCentro(fator: number) {
    const el = area.current
    if (!el) return
    zoomEm(el.clientWidth / 2, el.clientHeight / 2, fator)
  }
  function ajustar() {
    const el = area.current
    if (!el) return
    const cw = el.clientWidth, ch = el.clientHeight
    const cw2 = maxX - minX + 40
    const ch2 = maxY - minY + 40
    const k = limita(Math.min(1, (cw - 32) / cw2, (ch - 32) / ch2))
    setView({ k, x: 16 - (minX - 20) * k, y: Math.max(16, (ch - ch2 * k) / 2) - (minY - 20) * k })
  }
  function cem() { setView({ x: 24, y: 8, k: 1 }) }
  // Traz um bloco para a parte visivel do quadro (depois de adicionar)
  function mostrarNo(key: string) {
    const el = area.current
    const alvo = posRef.current[key]
    if (!el || !alvo) return
    const v = viewRef.current
    const xd = alvo.x
    const direita = v.x + (xd + W + 24) * v.k
    const esquerda = v.x + (xd - 24) * v.k
    let nx = v.x
    if (direita > el.clientWidth) nx = el.clientWidth - (xd + W + 24) * v.k
    if (esquerda + (nx - v.x) < 0) nx = -(xd - 24) * v.k
    if (nx !== v.x) setView({ ...v, x: nx })
  }
  function aoPressionar(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('[data-ctl]')) return
    if (!(e.target as Element).closest('[data-linha]')) setLinhaSel(null)
    if (e.button !== undefined && e.button > 0 && e.button !== 1) return
    arrasto.current = { x: e.clientX, y: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y, moveu: false, id: e.pointerId }
    setMenu(null)
  }
  function aoMover(e: React.PointerEvent) {
    const a = arrasto.current
    if (!a) return
    const dx = e.clientX - a.x, dy = e.clientY - a.y
    if (!a.moveu) {
      if (Math.hypot(dx, dy) < 5) return
      a.moveu = true
      try { (e.currentTarget as HTMLElement).setPointerCapture(a.id) } catch (err) {}
    }
    setView(function(v) { return { ...v, x: a.vx + dx, y: a.vy + dy } })
  }
  function soltar() { arrasto.current = null }

  // Arrastar um bloco pelo quadro (um toque sem arrastar so seleciona o bloco)
  function noPressionar(e: React.PointerEvent, key: string, k: number) {
    if ((e.target as HTMLElement).closest('[data-ctl]')) return
    if (e.button !== undefined && e.button > 0) return
    e.stopPropagation()
    arrNo.current = { key, sx: e.clientX, sy: e.clientY, ox: pos[k].x, oy: pos[k].y, moveu: false, id: e.pointerId }
    setMenu(null)
  }
  function noMover(e: React.PointerEvent) {
    const a = arrNo.current
    if (!a) return
    const z = viewRef.current.k
    const dx = e.clientX - a.sx, dy = e.clientY - a.sy
    if (!a.moveu) {
      if (Math.hypot(dx, dy) < 5) return
      a.moveu = true
      try { (e.currentTarget as HTMLElement).setPointerCapture(a.id) } catch (err) {}
    }
    setDragPos({ key: a.key, x: Math.round(a.ox + dx / z), y: Math.round(a.oy + dy / z) })
  }
  function noSoltar(e: React.PointerEvent) {
    const a = arrNo.current
    arrNo.current = null
    if (!a) return
    if (!a.moveu) { setSel(a.key); return }
    const z = viewRef.current.k
    const fim: Pos = { x: Math.round(a.ox + (e.clientX - a.sx) / z), y: Math.round(a.oy + (e.clientY - a.sy) / z) }
    const troca: Record<string, Pos> = {}
    troca[a.key] = fim
    mudar(function(s) { return comPosicoes(s, troca) })
    setDragPos(null)
  }
  function soltarDoMenu(e: React.DragEvent) {
    const tipo = e.dataTransfer.getData('text/bloco') as PassoSeq['tipo']
    if (!tipo || !MENU.some(function(m) { return m.tipo === tipo })) return
    e.preventDefault()
    const el = area.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const v = viewRef.current
    adicionar(conectados - 1, tipo, { x: Math.round((e.clientX - r.left - v.x) / v.k - W / 2), y: Math.round((e.clientY - r.top - v.y) / v.k - 20) })
  }

  // Roda do mouse: zoom na posicao do mouse (como na Zapfy).
  useEffect(function() {
    const el = area.current
    if (!el) return
    function roda(e: WheelEvent) {
      e.preventDefault()
      const r = el!.getBoundingClientRect()
      // Roda do mouse (ou pinca do touchpad): aproxima/afasta onde o mouse esta. Para mover o quadro, arraste.
      const passo = e.ctrlKey || e.metaKey ? 0.01 : 0.0025
      zoomEm(e.clientX - r.left, e.clientY - r.top, Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * passo))
    }
    el.addEventListener('wheel', roda, { passive: false })
    return function() { el.removeEventListener('wheel', roda) }
  }, [])

  // Esc fecha o menu de blocos
  useEffect(function() {
    function tecla(e: KeyboardEvent) { if (e.key === 'Escape') setMenu(null) }
    window.addEventListener('keydown', tecla)
    return function() { window.removeEventListener('keydown', tecla) }
  }, [])

  // Ao abrir: se o fluxo for largo, ajusta para caber na tela
  useEffect(function() {
    const t = setTimeout(function() {
      const el = area.current
      if (el && (maxX + 60 > el.clientWidth || minX < 0 || minY < 0)) ajustar()
    }, 60)
    return function() { clearTimeout(t) }
  }, [])

  const g = seq.trigger
  const evSel: string[] = g.tipo === 'evento' ? (g.eventos && g.eventos.length ? g.eventos : [g.evento]) : []
  const evObjs = EVENTOS.filter(function(x) { return evSel.indexOf(x.k) >= 0 })
  const evento = evObjs[0] || null
  function alternarEvento(k: string) {
    mudar(function(s) {
      if (s.trigger.tipo !== 'evento') return s
      const atual = s.trigger.eventos && s.trigger.eventos.length ? s.trigger.eventos : [s.trigger.evento]
      let nova = atual.indexOf(k) >= 0 ? atual.filter(function(x) { return x !== k }) : atual.concat(k)
      if (!nova.length) nova = [k]
      nova = EVENTOS.filter(function(x) { return nova.indexOf(x.k) >= 0 }).map(function(x) { return x.k })
      const t: any = { ...s.trigger, evento: nova[0], eventos: nova }
      if (!EVENTOS.some(function(x) { return nova.indexOf(x.k) >= 0 && (x as any).filtroMetodo })) delete t.metodo
      return { ...s, trigger: t }
    })
  }
  const nGatilho = (stats ? stats.runs : []).reduce(function(a, r) { return a + r.n }, 0)

  function comecarLigacao(e: React.PointerEvent, k: number) {
    if (idxCorte < 0) return
    const el = area.current
    if (!el) return
    e.stopPropagation()
    const r = el.getBoundingClientRect()
    const v = viewRef.current
    const x1 = pos[k].x + W + 9, y1 = pos[k].y + PORTA_Y
    const sx = e.clientX, sy = e.clientY
    let moveu = false
    function mover(ev: PointerEvent) {
      if (!moveu && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return
      moveu = true
      setLigando({ x1, y1, x2: (ev.clientX - r.left - v.x) / v.k, y2: (ev.clientY - r.top - v.y) / v.k })
    }
    function soltar(ev: PointerEvent) {
      window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar)
      setLigando(null)
      if (!moveu) return
      const alvo = document.elementFromPoint(ev.clientX, ev.clientY)
      const bloco = alvo && (alvo as HTMLElement).closest ? (alvo as HTMLElement).closest('[data-solto="1"]') : null
      if (bloco) religar()
    }
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar)
  }

  function cartao(n: { key: string; passo: PassoSeq | null; i: number }, k: number) {
    const p = n.passo
    const selecionado = sel === n.key
    const cor = !p ? '#f59e0b' : p.tipo === 'atraso' ? '#ef4444' : p.tipo === 'resposta' ? '#8b5cf6' : p.tipo === 'ia' ? '#0ea5e9' : '#16a34a'
    const icone = !p ? '🔔' : iconeDe(p.tipo)
    const tag = !p ? 'Gatilho' : p.tipo === 'atraso' || p.tipo === 'resposta' || p.tipo === 'ia' ? 'Lógica' : 'Mensagem'
    const titulo = !p ? 'Quando…' : ROTULO_TIPO[p.tipo]
    const num = p ? numeros(stats, seq.steps, n.i) as any : null
    let corpo: React.ReactNode = null
    if (!p) {
      corpo = g.tipo === 'palavra'
        ? <div style={caixa}><b>O contato interagiu</b><div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 2 }}>{g.match === 'igual' ? 'A mensagem é ' : 'A mensagem contém '}<b>{g.palavras.length ? g.palavras.join(', ') : '…'}</b></div></div>
        : <div style={caixa}><b>{evObjs.length ? evObjs.map(function(x) { return x.nome }).join(' ou ') : 'Evento da compra'}</b>{g.metodo ? <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 2 }}>Só {g.metodo}</div> : null}</div>
    } else if (p.tipo === 'atraso') corpo = <div style={caixa}>⏱ {textoAtraso(p)}</div>
    else if (p.tipo === 'ia') corpo = <div style={caixa}>🤖 A IA (Júnior) continua a conversa daqui</div>
    else if (p.tipo === 'resposta') corpo = <div style={caixa}>↩️ Espera a pessoa responder{p.valor > 0 ? ' por até ' + p.valor + ' ' + p.unidade + ' (depois ' + (p.aoExpirar === 'continuar' ? 'continua' : 'encerra') + ')' : ''}</div>
    else if (p.tipo === 'texto') corpo = <div style={{ ...caixa, maxHeight: 96, overflow: 'hidden', whiteSpace: 'pre-wrap' }}>{p.texto || <i style={{ color: 'var(--muted2)' }}>Mensagem vazia. Clique para escrever.</i>}</div>
    else if (p.tipo === 'audio') corpo = <div style={caixa}>{p.path ? '🎤 ' + (p.nome || 'áudio') : <i style={{ color: 'var(--muted2)' }}>Sem áudio. Clique para enviar.</i>}</div>
    else if (p.tipo === 'imagem' || p.tipo === 'video' || p.tipo === 'documento') corpo = <div style={caixa}>{p.path ? (p.tipo === 'imagem' ? '🖼️ ' : p.tipo === 'video' ? '🎬 ' : '📄 ') + (p.nome || p.tipo) + (p.legenda ? ' — ' + p.legenda.slice(0, 40) : '') : <i style={{ color: 'var(--muted2)' }}>Sem arquivo. Clique para enviar.</i>}</div>
    else if (p.tipo === 'mensagens') corpo = (
      <div style={{ ...caixa, display: 'flex', flexDirection: 'column', gap: 3 }}>
        {p.itens.length === 0 && <i style={{ color: 'var(--muted2)' }}>Sem mensagens. Clique para adicionar.</i>}
        {p.itens.slice(0, 6).map(function(it) { return <div key={it.id} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{resumoItem(it)}</div> })}
        {p.itens.length > 6 && <div style={{ color: 'var(--muted2)' }}>+ {p.itens.length - 6} mensagem(ns)</div>}
      </div>
    )
    else corpo = <div style={caixa}>{p.template ? '📄 ' + p.template : <i style={{ color: 'var(--muted2)' }}>Escolha o modelo. Clique aqui.</i>}</div>
    const pausa = p && ehEnvio(p) && n.i > 0 && ehEnvio(seq.steps[n.i - 1])
    const arrastando = !!dragPos && dragPos.key === n.key
    const solto = !!p && n.i >= conectados
    const ultimoLigado = idxCorte >= 0 && n.i === conectados - 1
    return (
      <div key={n.key} data-bloco="1" data-solto={solto ? '1' : undefined} ref={function(el) { refs.current[n.key] = el }}
        onPointerDown={function(e) { noPressionar(e, n.key, k) }} onPointerMove={noMover} onPointerUp={noSoltar} onPointerCancel={function() { arrNo.current = null; setDragPos(null) }}
        style={{ position: 'absolute', left: pos[k].x, top: pos[k].y, width: W, background: 'var(--surface)', border: selecionado ? '2px solid var(--accent)' : '1px solid var(--border)', borderRadius: 12, boxShadow: arrastando ? '0 12px 30px rgba(0,0,0,0.18)' : selecionado ? '0 6px 22px rgba(0,0,0,0.12)' : '0 1px 4px rgba(0,0,0,0.06)', cursor: arrastando ? 'grabbing' : 'grab', boxSizing: 'border-box', zIndex: arrastando ? 5 : selecionado ? 2 : 1, opacity: solto && !selecionado ? 0.6 : 1, borderStyle: solto && !selecionado ? 'dashed' : 'solid' }}>
        {p && <div style={{ position: 'absolute', left: -6, top: PORTA_Y - 5, width: 10, height: 10, borderRadius: 99, background: 'var(--surface)', border: '2px solid #10b981' }} />}
        <button data-ctl="1" title={ultimoLigado ? 'Clique para adicionar o próximo bloco, ou arraste até um bloco solto para religar' : 'Adicionar o próximo bloco'} onPointerDown={ultimoLigado ? function(e) { comecarLigacao(e, k) } : undefined} onClick={function(e) { e.stopPropagation(); if (menu && menu.i === n.i) { setMenu(null); return } const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ i: n.i, x: r.right + 10, y: r.top }) }}
          style={{ position: 'absolute', right: -11, top: PORTA_Y - 10, width: 20, height: 20, borderRadius: 99, border: '2px solid #10b981', background: 'var(--surface)', color: '#10b981', fontSize: 14, lineHeight: '15px', fontWeight: 800, padding: 0, cursor: 'pointer', zIndex: 3 }}>+</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px' }}>
          <div style={{ width: 26, height: 26, borderRadius: 8, background: cor + '22', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 }}>{icone}</div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ ...tituloCartao, fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{titulo}</div>
            <div style={{ ...etiqueta, fontSize: 9.5 }}>{tag}</div>
          </div>
          {p && <button data-ctl="1" title="Duplicar bloco" onClick={function(e) { e.stopPropagation(); duplicar(n.i) }} style={iconeBtn}>⧉</button>}
          <button data-ctl="1" title="Editar" onClick={function(e) { e.stopPropagation(); setSel(n.key); setMenu(null); fecharPainel(false) }} style={iconeBtn}>✎</button>
          {p && <button data-ctl="1" title="Apagar bloco" onClick={function(e) { e.stopPropagation(); remover(n.i) }} style={iconeBtn}>🗑</button>}
        </div>
        <div style={{ padding: '0 10px 8px' }}>
          {solto && n.i === conectados && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 6, fontSize: 11, fontWeight: 700, color: '#b45309' }}>
              <span>Fora do fluxo (não roda)</span>
              <button data-ctl="1" type="button" onClick={function(e) { e.stopPropagation(); religar() }} style={{ cursor: 'pointer', border: '1px solid #16a34a', background: 'transparent', color: '#15803d', borderRadius: 999, padding: '2px 8px', fontSize: 11, fontWeight: 800, fontFamily: 'inherit' }}>Religar</button>
            </div>
          )}
          {solto && n.i !== conectados && <div style={{ fontSize: 11, fontWeight: 700, color: '#b45309', marginBottom: 6 }}>Fora do fluxo (não roda)</div>}
          {pausa && <div style={{ fontSize: 11, color: 'var(--muted2)', marginBottom: 5 }}>⏱ Pausa natural antes de enviar</div>}
          {corpo}
        </div>
        <div style={{ borderTop: '1px solid var(--border)', background: 'var(--surface2)', borderRadius: '0 0 11px 11px' }}>
          {!p && <Numeros itens={[['Iniciaram', nGatilho]]} />}
          {p && p.tipo === 'atraso' && <Numeros itens={[['Agendado', num.agendado], ['Pendente', num.pendente], ['Concluído', num.concluido]]} />}
          {p && p.tipo === 'ia' && <Numeros itens={[['Transferidos', num.concluido]]} />}
          {p && p.tipo === 'resposta' && <Numeros itens={[['Aguardando', num.agendado], ['Pendente', num.pendente], ['Concluído', num.concluido]]} />}
          {p && ehEnvio(p) && <Numeros itens={[['Enviado', num.enviado], ['Entregue', num.entregue], ['Lido', num.lido], ['Falha', num.falha]]} />}
        </div>
      </div>
    )
  }

  // ---------- painel de edicao ----------
  function painel() {
    if (sel === 'gatilho') {
      return (
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 10, color: 'var(--text)' }}>🔔 Como o fluxo começa</div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            <button onClick={function() { mudar(function(s) { return { ...s, trigger: { tipo: 'palavra', palavras: [], match: 'contem' } } }); setPalavrasTxt('') }} style={abaBtn(g.tipo === 'palavra')}>Contato enviou uma palavra</button>
            <button onClick={function() { mudar(function(s) { return { ...s, trigger: { tipo: 'evento', evento: 'lead.abandoned_checkout' } } }) }} style={abaBtn(g.tipo === 'evento')}>Evento da compra</button>
          </div>
          {g.tipo === 'palavra' && (
            <div>
              <label style={lab}>Palavra(s) que iniciam o fluxo</label>
              <input className="at-input" value={palavrasTxt} placeholder="Ex.: quero, mentoria" onChange={function(e) {
                const v = e.target.value
                setPalavrasTxt(v)
                const lista = v.split(/[,\n]/).map(function(x) { return x.trim() }).filter(Boolean)
                mudar(function(s) { return { ...s, trigger: { tipo: 'palavra', palavras: lista, match: s.trigger.tipo === 'palavra' ? s.trigger.match : 'contem' } } })
              }} />
              <div style={{ fontSize: 12, color: 'var(--muted2)', margin: '4px 0 10px' }}>Separe várias palavras por vírgula. Não importa maiúscula, minúscula ou acento.</div>
              <label style={lab}>Quando considerar que combinou</label>
              <select className="at-input" value={g.match} onChange={function(e) { const m = e.target.value === 'igual' ? 'igual' : 'contem'; mudar(function(s) { return s.trigger.tipo === 'palavra' ? { ...s, trigger: { ...s.trigger, match: m } } : s }) }}>
                <option value="contem">A mensagem contém a palavra</option>
                <option value="igual">A mensagem é exatamente a palavra</option>
              </select>
              <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 10, lineHeight: 1.5 }}>Vale para as mensagens que chegam no número escolhido lá em cima. A mesma pessoa só entra de novo neste fluxo depois de 12 horas. Enquanto o fluxo roda, o assistente não responde essa primeira mensagem.</div>
            </div>
          )}
          {g.tipo === 'evento' && (
            <div>
              <label style={lab}>Eventos (marque um ou mais)</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {EVENTOS.map(function(x) {
                  const on = evSel.indexOf(x.k) >= 0
                  return (
                    <label key={x.k} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '8px 10px', borderRadius: 10, border: '1px solid ' + (on ? 'var(--accent)' : 'var(--border)'), background: on ? 'var(--surface2, var(--surface))' : 'transparent', cursor: 'pointer' }}>
                      <input type="checkbox" checked={on} onChange={function() { alternarEvento(x.k) }} style={{ width: 16, height: 16, marginTop: 2, flexShrink: 0 }} />
                      <span><b style={{ fontSize: 13.5, color: 'var(--text)' }}>{x.nome}</b><span style={{ display: 'block', fontSize: 12, color: 'var(--muted2)', marginTop: 2, lineHeight: 1.4 }}>{x.desc}</span></span>
                    </label>
                  )
                })}
              </div>
              {evSel.length > 1 && <div style={{ fontSize: 12, color: 'var(--muted2)', margin: '-4px 0 10px', lineHeight: 1.5 }}>O fluxo começa com qualquer um desses eventos. Quem já está dentro dele não entra de novo por outro evento.</div>}
              {evObjs.some(function(x) { return (x as any).filtroMetodo }) && (
                <div>
                  <label style={lab}>Forma de pagamento</label>
                  <select className="at-input" value={g.metodo || ''} onChange={function(e) { const v = e.target.value as any; mudar(function(s) { return s.trigger.tipo === 'evento' ? { ...s, trigger: { ...s.trigger, metodo: v } } : s }) }}>
                    <option value="">Qualquer</option><option value="pix">Só Pix</option><option value="boleto">Só boleto</option><option value="cartao">Só cartão</option>
                  </select>
                </div>
              )}
              <label style={{ ...lab, marginTop: 10 }}>Só para o produto (opcional)</label>
              <SeletorProduto valor={g.produto || ''} onChange={function(v) { mudar(function(s) { return s.trigger.tipo === 'evento' ? { ...s, trigger: { ...s.trigger, produto: v } } : s }) }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, fontSize: 13, fontWeight: 700, color: 'var(--text)', cursor: 'pointer' }}>
                <input type="checkbox" checked={seq.cancel_on_purchase} onChange={function(e) { const v = e.target.checked; mudar(function(s) { return { ...s, cancel_on_purchase: v } }) }} style={{ width: 16, height: 16 }} />
                Parar o fluxo se a pessoa comprar
              </label>
              <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 10, lineHeight: 1.5 }}>Nesse caso a pessoa ainda não falou com você: o primeiro envio precisa ser um <b>Modelo aprovado</b>. Texto, áudio, imagem e vídeo só saem se ela tiver falado com você nas últimas 24 horas.</div>
            </div>
          )}
        </div>
      )
    }
    const p = passoSel
    if (!p) return null
    const titulo = <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 10, color: 'var(--text)' }}>{iconeDe(p.tipo)} {ROTULO_TIPO[p.tipo]}</div>
    // Botoes "Adicionar" no fim de um bloco de mensagem: mais mensagens no mesmo bloco
    const adicionarMais = (
      <div style={{ marginTop: 14, border: '1.5px dashed var(--border2, var(--border))', borderRadius: 12, padding: 12 }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--muted2)', marginBottom: 8 }}>{p.tipo === 'mensagens' ? 'Adicionar' : 'Adicionar mais mensagens neste bloco'}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {ITENS.map(function(x) {
            return <button key={x.tipo} type="button" onClick={function() { adicionarItem(p, x.tipo) }} style={chipAdd}><i className={'ti ' + x.ti} />{x.nome}</button>
          })}
        </div>
      </div>
    )
    if (p.tipo === 'mensagens') {
      return (
        <div>
          {titulo}
          <div style={{ fontSize: 12, color: 'var(--muted2)', lineHeight: 1.5, marginBottom: 10 }}>As mensagens saem nesta ordem, uma depois da outra, com uma pequena pausa natural entre elas. Use a <b>Pausa</b> para esperar mais tempo.</div>
          {p.itens.length === 0 && <div style={{ ...caixa, marginBottom: 10 }}>Nenhuma mensagem ainda. Use os botões abaixo.</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {p.itens.map(function(it, k) {
              const info = ITENS.find(function(x) { return x.tipo === it.tipo })!
              const url = it.tipo !== 'texto' && it.tipo !== 'pausa' && it.path ? urls[it.path] : ''
              return (
                <div key={it.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 10, background: 'var(--surface)', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ width: 28, height: 28, borderRadius: 8, background: it.tipo === 'pausa' ? '#0ea5e91f' : '#16a34a1f', color: it.tipo === 'pausa' ? '#0284c7' : '#15803d', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }}><i className={'ti ' + info.ti} /></span>
                    <b style={{ fontSize: 13.5, color: 'var(--text)', flex: 1 }}>{info.nome}</b>
                    <button type="button" title="Subir" aria-label="Subir mensagem" disabled={k === 0} onClick={function() { moverItem(p.id, it.id, -1) }} style={{ ...iconeBtn, fontSize: 15, opacity: k === 0 ? 0.3 : 1 }}><i className="ti ti-chevron-up" /></button>
                    <button type="button" title="Descer" aria-label="Descer mensagem" disabled={k === p.itens.length - 1} onClick={function() { moverItem(p.id, it.id, 1) }} style={{ ...iconeBtn, fontSize: 15, opacity: k === p.itens.length - 1 ? 0.3 : 1 }}><i className="ti ti-chevron-down" /></button>
                    <button type="button" title="Apagar esta mensagem" aria-label="Apagar mensagem" onClick={function() { setItens(p.id, function(l) { return l.filter(function(x) { return x.id !== it.id }) }) }} style={{ ...iconeBtn, fontSize: 15, color: '#dc2626' }}><i className="ti ti-trash" /></button>
                  </div>
                  {it.tipo === 'texto' && (
                    <div>
                      <textarea className="at-input" rows={4} value={it.texto} placeholder="Escreva a mensagem. Use {{nome}} para o primeiro nome da pessoa." onChange={function(e) { const v = e.target.value; setItem(p.id, it.id, function(x) { return { ...(x as any), texto: v } }) }} style={{ resize: 'vertical' }} />
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                        <button type="button" onClick={function() { setItem(p.id, it.id, function(x) { return { ...(x as any), texto: (x as any).texto + '{{nome}}' } }) }} style={miniTxt}>+ {'{{nome}}'}</button>
                        <span style={{ fontSize: 12, color: 'var(--muted2)' }}>{it.texto.length}/4000</span>
                      </div>
                    </div>
                  )}
                  {it.tipo === 'pausa' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 13, color: 'var(--text)' }}>
                      Esperar
                      <input className="at-input" type="number" min={1} max={MAX_PAUSA_S} value={it.segundos} onChange={function(e) { const v = Math.max(1, Math.min(MAX_PAUSA_S, Math.round(Number(e.target.value) || 1))); setItem(p.id, it.id, function(x) { return { ...(x as any), segundos: v } }) }} style={{ width: 80 }} />
                      segundos antes da próxima mensagem
                      <div style={{ fontSize: 11.5, color: 'var(--muted2)', flexBasis: '100%' }}>De 1 segundo a 10 minutos. Para esperar mais, use o bloco Atraso inteligente.</div>
                    </div>
                  )}
                  {it.tipo !== 'texto' && it.tipo !== 'pausa' && (
                    <div>
                      {it.path ? (
                        <div style={{ marginBottom: 8 }}>
                          {it.tipo === 'audio' && (url ? <audio controls src={url} style={{ width: '100%' }} /> : <div style={caixa}>Carregando áudio…</div>)}
                          {it.tipo === 'imagem' && (url ? <img src={url} alt="" style={{ width: '100%', borderRadius: 10 }} /> : <div style={caixa}>Carregando imagem…</div>)}
                          {it.tipo === 'video' && (url ? <video controls src={url} style={{ width: '100%', borderRadius: 10 }} /> : <div style={caixa}>Carregando vídeo…</div>)}
                          {it.tipo === 'documento' && <div style={caixa}>📄 {url ? <a href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 700 }}>{it.nome || 'Abrir documento'}</a> : (it.nome || 'Documento')}</div>}
                          {it.tipo !== 'documento' && <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 4 }}>{it.nome}</div>}
                        </div>
                      ) : <div style={{ ...caixa, marginBottom: 8 }}>Nenhum arquivo ainda.</div>}
                      <label style={{ ...miniTxt, display: 'inline-block', opacity: enviando ? 0.6 : 1 }}>
                        {enviandoId === it.id ? 'Enviando…' : it.path ? 'Trocar arquivo' : 'Escolher arquivo'}
                        <input type="file" accept={ACEITA[it.tipo]} disabled={enviando} style={{ display: 'none' }} onChange={function(e) { const f = e.target.files && e.target.files[0]; if (f) arquivoDoItem(p.id, it, f); e.target.value = '' }} />
                      </label>
                      <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 6 }}>{LIMITE_TXT[it.tipo]}</div>
                      {it.tipo !== 'audio' && (
                        <div style={{ marginTop: 8 }}>
                          <label style={lab}>Legenda (opcional)</label>
                          <textarea className="at-input" rows={2} value={it.legenda} onChange={function(e) { const v = e.target.value; setItem(p.id, it.id, function(x) { return { ...(x as any), legenda: v } }) }} style={{ resize: 'vertical' }} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {adicionarMais}
        </div>
      )
    }
    if (p.tipo === 'atraso') {
      return (
        <div>
          {titulo}
          <label style={lab}>Esperar</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="at-input" type="number" min={1} value={p.valor} onChange={function(e) { const v = Math.round(Number(e.target.value)); setPasso(p.id, function(x) { return { ...(x as any), valor: v > 0 ? v : 0 } }) }} style={{ width: 100 }} />
            <select className="at-input" value={p.unidade} onChange={function(e) { const u = e.target.value as Unidade; setPasso(p.id, function(x) { return { ...(x as any), unidade: u } }) }} style={{ width: 'auto' }}>
              <option value="segundos">segundos</option><option value="minutos">minutos</option><option value="horas">horas</option><option value="dias">dias</option>
            </select>
          </div>
          <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 8, lineHeight: 1.5 }}>Depois desse tempo o fluxo segue para o próximo bloco. De 1 segundo até 30 dias. Cuidado: texto, áudio, imagem e vídeo só saem até 24 horas depois da última mensagem da pessoa. Passou disso, use um Modelo aprovado.</div>
        </div>
      )
    }
    if (p.tipo === 'ia') {
      return (
        <div>
          {titulo}
          <div style={{ ...caixa, marginBottom: 12, lineHeight: 1.5 }}>Aqui o fluxo termina e a <b>IA (Júnior)</b> continua a conversa. Ela lê tudo o que já foi dito e responde <b>sem dar oi nem se apresentar</b>, direto no assunto.</div>
          <div style={{ fontSize: 12, color: 'var(--muted2)', lineHeight: 1.5 }}>Se a pessoa acabou de responder, a IA responde logo em seguida. Se não, ela responde na próxima mensagem da pessoa. A IA fica ligada nessa conversa. Este precisa ser o <b>último bloco</b> do fluxo.</div>
        </div>
      )
    }
    if (p.tipo === 'resposta') {
      return (
        <div>
          {titulo}
          <div style={{ ...caixa, marginBottom: 12, lineHeight: 1.5 }}>O fluxo para aqui e só segue para o próximo bloco <b>depois que a pessoa responder</b> (qualquer resposta: texto, áudio ou imagem). Quando ela responde, a janela de 24 horas se abre e dá para enviar texto, áudio, imagem e vídeo.</div>
          <label style={lab}>Esperar a resposta por até (0 = sem limite, até 30 dias)</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="at-input" type="number" min={0} value={p.valor} onChange={function(e) { const v = Math.max(0, Math.round(Number(e.target.value) || 0)); setPasso(p.id, function(x) { return { ...(x as any), valor: v } }) }} style={{ width: 100 }} />
            <select className="at-input" value={p.unidade} onChange={function(e) { const u = e.target.value as Unidade; setPasso(p.id, function(x) { return { ...(x as any), unidade: u } }) }} style={{ width: 'auto' }}>
              <option value="minutos">minutos</option><option value="horas">horas</option><option value="dias">dias</option>
            </select>
          </div>
          {p.valor > 0 && (
            <div style={{ marginTop: 12 }}>
              <label style={lab}>Se a pessoa não responder nesse tempo</label>
              <select className="at-input" value={p.aoExpirar} onChange={function(e) { const v = e.target.value === 'continuar' ? 'continuar' : 'encerrar'; setPasso(p.id, function(x) { return { ...(x as any), aoExpirar: v } }) }}>
                <option value="encerrar">Encerrar o fluxo</option>
                <option value="continuar">Continuar para o próximo bloco mesmo assim</option>
              </select>
            </div>
          )}
          <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 10, lineHeight: 1.5 }}>Enquanto a pessoa responde o fluxo, o assistente não responde essas mensagens: o próprio fluxo continua a conversa.</div>
        </div>
      )
    }
    if (p.tipo === 'texto') {
      return (
        <div>
          {titulo}
          <label style={lab}>Mensagem</label>
          <textarea className="at-input" rows={8} value={p.texto} placeholder="Escreva a mensagem. Use {{nome}} para o primeiro nome da pessoa." onChange={function(e) { const v = e.target.value; setPasso(p.id, function(x) { return { ...(x as any), texto: v } }) }} style={{ resize: 'vertical' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
            <button onClick={function() { setPasso(p.id, function(x) { return { ...(x as any), texto: (x as any).texto + '{{nome}}' } }) }} style={miniTxt}>+ {'{{nome}}'}</button>
            <span style={{ fontSize: 12, color: 'var(--muted2)' }}>{p.texto.length}/4000</span>
          </div>
          {adicionarMais}
        </div>
      )
    }
    if (p.tipo === 'audio' || p.tipo === 'imagem' || p.tipo === 'video' || p.tipo === 'documento') {
      const aceita = ACEITA[p.tipo]
      const url = p.path ? urls[p.path] : ''
      return (
        <div>
          {titulo}
          {p.path ? (
            <div style={{ marginBottom: 10 }}>
              {p.tipo === 'audio' && (url ? <audio controls src={url} style={{ width: '100%' }} /> : <div style={caixa}>Carregando áudio…</div>)}
              {p.tipo === 'imagem' && (url ? <img src={url} alt="" style={{ width: '100%', borderRadius: 10 }} /> : <div style={caixa}>Carregando imagem…</div>)}
              {p.tipo === 'video' && (url ? <video controls src={url} style={{ width: '100%', borderRadius: 10 }} /> : <div style={caixa}>Carregando vídeo…</div>)}
              {p.tipo === 'documento' && <div style={caixa}>📄 {url ? <a href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontWeight: 700 }}>{p.nome || 'Abrir documento'}</a> : (p.nome || 'Documento')}</div>}
              {p.tipo !== 'documento' && <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 4 }}>{p.nome}</div>}
            </div>
          ) : <div style={{ ...caixa, marginBottom: 10 }}>Nenhum arquivo ainda.</div>}
          <label style={{ ...miniTxt, display: 'inline-block', opacity: enviando ? 0.6 : 1 }}>
            {enviandoId === p.id ? 'Enviando…' : p.path ? 'Trocar arquivo' : 'Escolher arquivo'}
            <input type="file" accept={aceita} disabled={enviando} style={{ display: 'none' }} onChange={function(e) { const f = e.target.files && e.target.files[0]; if (f) enviarArquivo(p, f); e.target.value = '' }} />
          </label>
          <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 6 }}>{LIMITE_TXT[p.tipo]}</div>
          {p.tipo !== 'audio' && (
            <div style={{ marginTop: 12 }}>
              <label style={lab}>Legenda (opcional)</label>
              <textarea className="at-input" rows={3} value={(p as any).legenda} onChange={function(e) { const v = e.target.value; setPasso(p.id, function(x) { return { ...(x as any), legenda: v } }) }} style={{ resize: 'vertical' }} />
            </div>
          )}
          {adicionarMais}
        </div>
      )
    }
    // modelo
    const m = modelos.find(function(x) { return x.name === p.template && x.language === p.language })
    return (
      <div>
        {titulo}
        {!seq.connection_id && <div style={{ ...caixa, marginBottom: 8 }}>Escolha o número de WhatsApp lá em cima para ver os modelos.</div>}
        <select className="at-input" value={p.template ? p.template + '|' + p.language : ''} onChange={function(e) {
          const [nome, lang] = e.target.value.split('|')
          const t = modelos.find(function(x) { return x.name === nome && x.language === lang })
          const params: { mode: 'nome' | 'produto' | 'link' | 'texto'; value: string }[] = []
          for (let i = 0; i < (t ? t.vars : 0); i++) params.push({ mode: i === 0 ? 'nome' : 'texto', value: '' })
          setPasso(p.id, function(x) { return { ...(x as any), template: nome || '', language: lang || 'pt_BR', params } })
        }}>
          <option value="">{carregandoModelos ? 'Carregando modelos…' : modelos.length === 0 ? 'Nenhum modelo aprovado neste número' : 'Escolha o modelo…'}</option>
          {modelos.map(function(x) { return <option key={x.name + x.language} value={x.name + '|' + x.language}>{x.name} ({x.language})</option> })}
          {p.template && !m && !carregandoModelos && <option value={p.template + '|' + p.language}>{p.template} (não encontrado)</option>}
        </select>
        {m && p.params.map(function(x, i) {
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{'{{' + (i + 1) + '}}'} =</span>
              <select className="at-input" value={x.mode} onChange={function(e) { const mode = e.target.value as any; setPasso(p.id, function(y) { return { ...(y as any), params: (y as any).params.map(function(z: any, j: number) { return j === i ? { mode, value: z.value } : z }) } }) }} style={{ width: 'auto' }}>
                {VARIAVEIS.map(function(v) { return <option key={v.k} value={v.k}>{v.nome}</option> })}
              </select>
              {x.mode === 'texto' && <input className="at-input" value={x.value} placeholder="Texto" onChange={function(e) { const val = e.target.value; setPasso(p.id, function(y) { return { ...(y as any), params: (y as any).params.map(function(z: any, j: number) { return j === i ? { mode: z.mode, value: val } : z }) } }) }} style={{ flex: '1 1 140px' }} />}
            </div>
          )
        })}
        {m && <div style={{ background: '#d9fdd3', color: '#111b21', borderRadius: 10, padding: '8px 10px', fontSize: 13.5, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word', marginTop: 10 }}><div style={{ fontSize: 11, fontWeight: 700, opacity: 0.6, marginBottom: 2 }}>Prévia</div>{m.body}</div>}
      </div>
    )
  }

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <style>{`
        .cb-corpo { flex: 1; min-height: 0; display: flex; }
        .cb-painel { width: 340px; flex-shrink: 0; border-left: 1px solid var(--border); background: var(--surface); overflow-y: auto; padding: 14px; }
        .cb-blocos { width: 248px; flex-shrink: 0; border-right: 1px solid var(--border); background: var(--surface); overflow-y: auto; overflow-x: hidden; padding: 12px; display: flex; flex-direction: column; gap: 12px; transition: width .2s cubic-bezier(.2,.8,.2,1), padding .2s; }
        .cb-blocos.recolhido { width: 60px; padding: 10px 8px; }
        .cb-blocos-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .cb-blocos.recolhido .cb-blocos-topo { justify-content: center; }
        .cb-blocos-titulo { font-family: Syne, sans-serif; font-weight: 800; font-size: 15px; letter-spacing: -0.02em; color: var(--text); }
        .cb-recolher { width: 32px; height: 32px; flex-shrink: 0; border-radius: 9px; border: 1px solid var(--border2); background: var(--surface); color: var(--muted2); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; font-size: 17px; transition: color .15s, background .15s; }
        .cb-recolher:hover { color: var(--text); background: var(--surface2); }
        .cb-recolher:focus-visible, .cb-item:focus-visible { outline: 2px solid #16a34a; outline-offset: 2px; }
        .cb-grupo { display: flex; flex-direction: column; gap: 3px; }
        .cb-grupo-titulo { font-size: 12px; font-weight: 700; color: var(--muted2); padding: 0 6px 2px; }
        .cb-item { cursor: grab; display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; border: 1px solid transparent; background: transparent; color: var(--text); padding: 6px; border-radius: 11px; font-family: inherit; transition: background .15s, border-color .15s; }
        .cb-item:hover { background: var(--surface2); border-color: var(--border); }
        .cb-item:active { cursor: grabbing; }
        .cb-ico { width: 34px; height: 34px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0; }
        .cb-item-txt { min-width: 0; display: flex; flex-direction: column; line-height: 1.25; }
        .cb-item-nome { font-weight: 700; font-size: 13px; }
        .cb-item-desc { font-size: 11.5px; color: var(--muted2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cb-blocos.recolhido .cb-item { justify-content: center; padding: 4px; }
        .cb-blocos.recolhido .cb-item-txt, .cb-blocos.recolhido .cb-grupo-titulo, .cb-blocos.recolhido .cb-dica, .cb-blocos.recolhido .at-busca, .cb-blocos.recolhido .cb-blocos-titulo { display: none; }
        .cb-blocos.recolhido .cb-grupo + .cb-grupo { border-top: 1px solid var(--border); padding-top: 8px; }
        .cb-dica { font-size: 11.5px; color: var(--muted2); line-height: 1.45; margin-top: auto; padding: 0 4px; }
        .cb-painel-topo { display: flex; justify-content: flex-end; margin: -4px -4px 4px 0; }
        .cb-abrir-painel { position: absolute; top: 12px; right: 12px; z-index: 5; display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--border2); background: var(--surface); color: var(--text); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
        .cb-abrir-painel:hover { background: var(--surface2); }
        @media (prefers-reduced-motion: reduce) { .cb-blocos { transition: none; } }
        .cb-chave { position: relative; width: 40px; height: 22px; border-radius: 99px; border: 0; cursor: pointer; padding: 0; transition: background .2s; }
        .cb-chave span { position: absolute; top: 3px; width: 16px; height: 16px; border-radius: 99px; background: #fff; transition: left .2s; box-shadow: 0 1px 3px rgba(0,0,0,.25); }
        @media (max-width: 900px) {
          .cb-corpo { flex-direction: column; }
          .cb-blocos { width: auto; border-right: 0; border-bottom: 1px solid var(--border); padding: 8px; }
          .cb-blocos, .cb-blocos.recolhido { width: auto; flex-direction: row; align-items: center; }
          .cb-blocos .at-busca, .cb-dica, .cb-blocos-topo, .cb-grupo-titulo, .cb-item-desc { display: none; }
          .cb-grupo { flex-direction: row; gap: 4px; }
          .cb-lista { flex-direction: row; overflow-x: auto; gap: 4px; }
          .cb-item { width: auto; flex-shrink: 0; background: var(--surface2); white-space: nowrap; }
          .cb-painel { width: auto; border-left: 0; border-top: 1px solid var(--border); max-height: 46vh; }
        }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '10px 14px', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
        <button onClick={voltar} style={{ cursor: 'pointer', border: 0, background: 'transparent', color: 'var(--accent)', fontWeight: 800, fontSize: 13.5, padding: 0 }}>← Fluxos</button>
        <input className="at-input" value={seq.name} onChange={function(e) { const v = e.target.value; mudar(function(s) { return { ...s, name: v } }) }} placeholder="Nome do fluxo" style={{ flex: '1 1 160px', maxWidth: 280, fontWeight: 800 }} />
        <select className="at-input" value={seq.connection_id || ''} onChange={function(e) { const v = e.target.value || null; mudar(function(s) { return { ...s, connection_id: v } }) }} style={{ width: 'auto', maxWidth: 220 }}>
          <option value="">Escolha o número…</option>
          {conexoes.map(function(c) { return <option key={c.id} value={c.id}>{c.name}{c.display_phone ? ' · ' + c.display_phone : ''}{c.active ? '' : ' (inativo)'}</option> })}
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13, color: 'var(--text)', marginLeft: 6 }}>
          <button onClick={alternarLigado} disabled={salvando} title={seq.enabled ? 'Clique para desligar' : 'Clique para ligar'} className="cb-chave" style={{ background: seq.enabled ? '#16a34a' : 'var(--border2, #cbd5e1)' }}>
            <span style={{ left: seq.enabled ? 21 : 3 }} />
          </button>
          {seq.enabled ? 'Ativo' : 'Desligado'}
        </label>
        <div style={{ flex: 1 }} />
        {ok && <span style={{ fontSize: 12.5, color: '#15803d', fontWeight: 800 }}>{ok}</span>}
        {!sujo && !ok && id && <span style={{ fontSize: 12, color: 'var(--muted2)' }}>Salvo</span>}
        {sujo && !ok && <span style={{ fontSize: 12, color: 'var(--muted2)' }}>Alterações não salvas</span>}
        <button onClick={function() { setTeste(!teste) }} style={{ cursor: 'pointer', border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 10, padding: '8px 14px', fontWeight: 800, fontSize: 13 }}>Testar</button>
        <button onClick={function() { salvar() }} disabled={salvando} style={{ cursor: 'pointer', border: 0, background: '#16a34a', color: '#fff', borderRadius: 10, padding: '9px 18px', fontWeight: 800, fontSize: 13.5, opacity: salvando ? 0.6 : 1 }}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        {id && <button onClick={apagar} title="Apagar fluxo" style={{ cursor: 'pointer', border: '1px solid rgba(220,38,38,0.4)', background: 'transparent', color: '#dc2626', borderRadius: 10, padding: '8px 12px', fontWeight: 700, fontSize: 13 }}>Apagar</button>}
      </div>
      {msg && <div style={{ fontSize: 13, color: '#b91c1c', fontWeight: 700, padding: '6px 14px', background: 'var(--surface)' }}>{msg}</div>}
      {teste && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '8px 14px', background: 'var(--surface2)', borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>Enviar um teste para:</span>
          <input className="at-input" value={tNum} onChange={function(e) { setTNum(e.target.value) }} placeholder="Seu WhatsApp com DDD" style={{ width: 190 }} />
          <input className="at-input" value={tNome} onChange={function(e) { setTNome(e.target.value) }} placeholder="Nome (opcional)" style={{ width: 150 }} />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text)', cursor: 'pointer' }}><input type="checkbox" checked={tPular} onChange={function(e) { setTPular(e.target.checked) }} />Pular os atrasos</label>
          <button onClick={testar} disabled={testando || !tNum.trim()} style={{ cursor: 'pointer', border: 0, background: 'var(--accent)', color: '#fff', borderRadius: 10, padding: '8px 14px', fontWeight: 800, fontSize: 13, opacity: testando || !tNum.trim() ? 0.6 : 1 }}>{testando ? 'Agendando…' : 'Enviar teste'}</button>
          <span style={{ fontSize: 12, color: 'var(--muted2)', flexBasis: '100%' }}>Texto, áudio, imagem e vídeo só chegam se você mandou mensagem para esse número nas últimas 24 horas.</span>
        </div>
      )}
      <div className="cb-corpo">
        <div className={'cb-blocos' + (blocosRecolhidos ? ' recolhido' : '')}>
          <div className="cb-blocos-topo">
            <span className="cb-blocos-titulo">Blocos</span>
            <button type="button" className="cb-recolher" onClick={function() { recolherBlocos(!blocosRecolhidos) }} title={blocosRecolhidos ? 'Mostrar os nomes dos blocos' : 'Recolher para ter mais espaço no quadro'} aria-label={blocosRecolhidos ? 'Abrir a coluna de blocos' : 'Recolher a coluna de blocos'} aria-expanded={!blocosRecolhidos}>
              <i className={'ti ti-' + (blocosRecolhidos ? 'chevron-right' : 'chevron-left')} />
            </button>
          </div>
          <div className="at-busca"><i className="ti ti-search" /><input className="at-input" value={busca} onChange={function(e) { setBusca(e.target.value) }} placeholder="Buscar blocos" /></div>
          {([['Mensagens', ['texto', 'audio', 'imagem', 'video', 'mensagens', 'modelo']], ['Lógica', ['atraso', 'resposta', 'ia']]] as [string, string[]][]).map(function(g) {
            const q = blocosRecolhidos ? '' : busca.trim().toLowerCase()
            const itens = MENU.filter(function(m) { return g[1].indexOf(m.tipo) >= 0 && (!q || (ROTULO_TIPO[m.tipo] + ' ' + m.desc).toLowerCase().indexOf(q) >= 0) })
            if (itens.length === 0) return null
            return (
              <div key={g[0]} className="cb-grupo">
                <div className="cb-grupo-titulo">{g[0]}</div>
                {itens.map(function(m) {
                  return (
                    <button key={m.tipo} type="button" draggable title={ROTULO_TIPO[m.tipo] + ': ' + m.desc + ' (clique para pôr no fim, ou arraste para o quadro)'}
                      onDragStart={function(e) { e.dataTransfer.setData('text/bloco', m.tipo); e.dataTransfer.effectAllowed = 'copy' }}
                      onClick={function() { adicionar(conectados - 1, m.tipo) }} className="cb-item">
                      <span className="cb-ico" style={{ background: m.cor + '1f' }}>{m.icone}</span>
                      <span className="cb-item-txt"><span className="cb-item-nome">{ROTULO_TIPO[m.tipo]}</span><span className="cb-item-desc">{m.desc}</span></span>
                    </button>
                  )
                })}
              </div>
            )
          })}
          <div className="cb-dica">Clique num bloco para colocá-lo no fim do fluxo, ou arraste para o quadro.</div>
        </div>
        <div style={{ flex: 1, minWidth: 0, minHeight: 320, position: 'relative' }}>
          <div ref={area} onPointerDown={aoPressionar} onPointerMove={aoMover} onPointerUp={soltar} onPointerCancel={soltar}
            onDragOver={function(e) { if (e.dataTransfer.types.indexOf('text/bloco') >= 0) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } }} onDrop={soltarDoMenu}
            style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'var(--surface2)', backgroundImage: 'radial-gradient(var(--border) 1px, transparent 1px)', backgroundSize: (22 * view.k) + 'px ' + (22 * view.k) + 'px', backgroundPosition: view.x + 'px ' + view.y + 'px', cursor: arrasto.current && arrasto.current.moveu ? 'grabbing' : 'grab', userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'none' }}>
            <div style={{ position: 'absolute', left: 0, top: 0, width: largura, height: altura, transformOrigin: '0 0', transform: 'translate(' + view.x + 'px, ' + view.y + 'px) scale(' + view.k + ')' }}>
              <svg width={largura} height={altura} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}>
                {nos.slice(0, -1).map(function(n, k) {
                  // linha k: de nos[k] ate o bloco de indice k
                  if (k === conectados) return null
                  const soltoL = k > conectados
                  const x1 = pos[k].x + W + 9
                  const y1 = pos[k].y + PORTA_Y
                  const x2 = pos[k + 1].x - 6
                  const y2 = pos[k + 1].y + PORTA_Y
                  const c = Math.max(50, Math.abs(x2 - x1) * 0.5)
                  const d = 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + c) + ' ' + y1 + ', ' + (x2 - c) + ' ' + y2 + ', ' + x2 + ' ' + y2
                  const marcada = linhaSel === k
                  return (
                    <g key={n.key}>
                      <path d={d} fill="none" stroke={soltoL ? '#9ca3af' : marcada ? '#ef4444' : '#10b981'} strokeOpacity={soltoL ? 0.6 : marcada ? 1 : 0.7} strokeWidth={marcada ? 2.6 : 1.6} strokeDasharray={soltoL ? '6 5' : undefined} />
                      {!soltoL && <path data-linha="1" d={d} fill="none" stroke="transparent" strokeWidth={16} style={{ pointerEvents: 'stroke', cursor: 'pointer' }} onClick={function(e) { e.stopPropagation(); setLinhaSel(linhaSel === k ? null : k) }} />}
                    </g>
                  )
                })}
                {ligando && <path d={'M ' + ligando.x1 + ' ' + ligando.y1 + ' L ' + ligando.x2 + ' ' + ligando.y2} fill="none" stroke="#10b981" strokeWidth={2} strokeDasharray="6 5" />}
              </svg>
              {nos.map(function(n, k) { return cartao(n, k) })}
              {linhaSel !== null && linhaSel < conectados && nos[linhaSel + 1] && (function() {
                const k = linhaSel
                const mx = ((pos[k].x + W + 9) + (pos[k + 1].x - 6)) / 2
                const my = ((pos[k].y + PORTA_Y) + (pos[k + 1].y + PORTA_Y)) / 2
                return (
                  <button data-ctl="1" type="button" title="Apagar esta linha (o bloco seguinte e os depois dele ficam fora do fluxo)" aria-label="Apagar esta linha"
                    onClick={function(e) { e.stopPropagation(); apagarLinha(k) }}
                    style={{ position: 'absolute', left: mx - 16, top: my - 16, width: 32, height: 32, borderRadius: 99, border: '2px solid #ef4444', background: 'var(--surface)', color: '#dc2626', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.18)', padding: 0 }}>
                    <i className="ti ti-trash" />
                  </button>
                )
              })()}
            </div>
          </div>
          <div data-ctl="1" style={{ position: 'absolute', left: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 4, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 3, boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
            <button title="Diminuir" onClick={function() { zoomCentro(1 / 1.2) }} style={miniBtn}>−</button>
            <button title="Voltar para 100%" onClick={cem} style={{ ...miniBtn, width: 'auto', minWidth: 52, padding: '0 6px', fontSize: 12.5 }}>{view.k.toFixed(2)}</button>
            <button title="Aumentar" onClick={function() { zoomCentro(1.2) }} style={miniBtn}>+</button>
            <button title="Ajustar o fluxo à tela" onClick={ajustar} style={{ ...miniBtn, width: 'auto', padding: '0 8px', fontSize: 12.5 }}>Ajustar</button>
          </div>
          {painelFechado && <button type="button" data-ctl="1" className="cb-abrir-painel" onClick={function() { fecharPainel(false) }}><i className="ti ti-adjustments-horizontal" />Editar bloco</button>}
          <div data-ctl="1" style={{ position: 'absolute', right: 12, bottom: 12, fontSize: 11.5, color: 'var(--muted2)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '4px 8px', pointerEvents: 'none' }}>Arraste para mover · Roda do mouse para zoom</div>
        </div>
        {!painelFechado && (
          <div className="cb-painel">
            <div className="cb-painel-topo">
              <button type="button" className="cb-recolher" onClick={function() { fecharPainel(true) }} title="Fechar o painel para ter mais espaço no quadro" aria-label="Fechar o painel de edição"><i className="ti ti-x" /></button>
            </div>
            {painel()}
          </div>
        )}
      </div>
      {menu && (
        <div data-ctl="1" style={{ position: 'fixed', left: Math.max(8, Math.min(menu.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 290)), top: Math.max(8, Math.min(menu.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 380)), width: 270, maxHeight: 'calc(100vh - 16px)', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: '0 10px 30px rgba(0,0,0,0.22)', zIndex: 1000, padding: 6 }}>
          <div style={{ ...etiqueta, padding: '6px 8px' }}>Adicionar bloco</div>
          {MENU.map(function(m) {
            return (
              <button key={m.tipo} onClick={function() { adicionar(menu.i, m.tipo) }} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', border: 0, background: 'transparent', color: 'var(--text)', padding: '8px', borderRadius: 8 }}>
                <span style={{ width: 32, height: 32, borderRadius: 8, background: m.cor + '22', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>{m.icone}</span>
                <span><span style={{ display: 'block', fontWeight: 800, fontSize: 13 }}>{ROTULO_TIPO[m.tipo]}</span><span style={{ display: 'block', fontSize: 11.5, color: 'var(--muted2)' }}>{m.desc}</span></span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

const iconeBtn: React.CSSProperties = { cursor: 'pointer', width: 22, height: 22, borderRadius: 6, border: 0, background: 'transparent', color: 'var(--muted2)', fontSize: 12, padding: 0, lineHeight: '22px', flexShrink: 0 }
const miniBtn: React.CSSProperties = { cursor: 'pointer', width: 28, height: 28, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', fontSize: 14, fontWeight: 700, padding: 0, lineHeight: '26px' }
const chipAdd: React.CSSProperties = { cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', borderRadius: 10, padding: '7px 12px', fontWeight: 700, fontSize: 12.5, fontFamily: 'inherit' }
const miniTxt: React.CSSProperties = { cursor: 'pointer', border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', borderRadius: 8, padding: '6px 12px', fontWeight: 700, fontSize: 12.5 }
function abaBtn(on: boolean): React.CSSProperties {
  return { cursor: 'pointer', flex: 1, border: on ? '2px solid var(--accent)' : '1px solid var(--border)', background: on ? 'var(--accent-light)' : 'var(--surface2)', color: 'var(--text)', borderRadius: 10, padding: '8px 8px', fontWeight: 800, fontSize: 12.5 }
}
