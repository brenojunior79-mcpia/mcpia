'use client'
import { useEffect, useState } from 'react'
import EmojiBotao from '@/components/admin/EmojiBotao'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import styles from '../admin.module.css'
import PushAutoCard from '@/components/admin/PushAutoCard'
import PushRelatorioCard from '@/components/admin/PushRelatorioCard'
import PushAgendadasCard, { quandoSai, hojeEmBrasilia, type Agendada } from '@/components/admin/PushAgendadasCard'

const LINKS = [
  { value: '/dashboard', label: 'Painel do Aluno' },
  { value: '/dashboard/produtos', label: 'Produtos em Alta' },
  { value: '/dashboard/plataformas', label: 'Plataformas' },
  { value: '/dashboard/vendas', label: 'Vendendo no Automático' },
  { value: '/dashboard/aulas', label: 'Aulas ao Vivo' },
  { value: '/dashboard/chat', label: 'Assistente IA' },
  { value: '/dashboard/anuncios', label: 'Gerenciando seus anúncios' },
  { value: '/dashboard/planos', label: 'Planos' },
]

const AUDIENCES = [
  { value: 'teste', label: 'Só eu (teste)' },
  { value: 'todos', label: 'Todos que aceitaram' },
  { value: 'sem_plano', label: 'Quem não tem plano' },
  { value: 'com_plano', label: 'Quem tem plano' },
  { value: 'pro_premium', label: 'Só Pro e Premium' },
  { value: 'sem_pro_premium', label: 'Todos, menos Pro e Premium' },
]

function hasPlan(status: any) { return status === 'active' || status === 'trialing' }
function isProPremium(prof: any) {
  if (!prof || !hasPlan(prof.subscription_status)) return false
  const pl: any = Array.isArray(prof.plans) ? prof.plans[0] : prof.plans
  const n = String((pl && pl.name) || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
  return n === 'pro' || n === 'premium'
}

// Tabela de envios no mesmo visual do resultado dos disparos do WhatsApp (circulo de porcentagem)
const thN: React.CSSProperties = { padding: '12px 14px', fontSize: 11.5, fontWeight: 700, color: 'var(--muted2)', textTransform: 'uppercase', letterSpacing: '.03em', textAlign: 'left', whiteSpace: 'nowrap' }
const tdN: React.CSSProperties = { padding: '12px 14px', fontSize: 13.5, color: 'var(--text)', borderTop: '1px solid var(--border)', verticalAlign: 'middle' }
function AnelPush({ v }: { v: number }) {
  const r = 16, c = 2 * Math.PI * r
  const p = Math.max(0, Math.min(100, Math.round(v)))
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-label={p + '%'} style={{ display: 'block', margin: '0 auto' }}>
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--border)" strokeWidth="3" />
      <circle cx="20" cy="20" r={r} fill="none" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} transform="rotate(-90 20 20)" />
      <text x="20" y="23.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#16a34a">{p}%</text>
    </svg>
  )
}

export default function NotificacoesPage() {
  const supabase = createClient()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [subs, setSubs] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [myId, setMyId] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [link, setLink] = useState('/dashboard')
  const [audience, setAudience] = useState('teste')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ ok: boolean, text: string } | null>(null)
  // Agendar: dia e hora sempre no horario de Brasilia
  const [agendar, setAgendar] = useState(false)
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('')
  const [agendadas, setAgendadas] = useState<Agendada[]>([])
  const [cancelando, setCancelando] = useState('')

  async function carregarAgendadas() {
    try {
      const r = await fetch('/api/push/agendar', { cache: 'no-store' })
      const j = await r.json()
      if (r.ok) setAgendadas(j.agendadas || [])
    } catch (e) {}
  }

  async function cancelarAgendada(a: Agendada) {
    const falhou = a.status === 'falhou'
    if (!falhou && !window.confirm('Cancelar a notificação "' + a.title + '"? Ela não vai mais sair.')) return
    setCancelando(a.id)
    try {
      const r = await fetch('/api/push/agendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'cancelar', id: a.id }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) window.alert(j.error || 'Não consegui cancelar.')
      else if (!falhou && !title.trim() && !message.trim()) {
        // Formulario vazio: devolve o texto, para corrigir e agendar de novo
        setTitle(a.title); setMessage(a.body); setLink(a.url || '/dashboard'); setAudience(a.audience)
        setResult({ ok: true, text: 'Cancelada. O texto voltou para o formulário, se você quiser corrigir e agendar de novo.' })
      }
      await carregarAgendadas()
    } catch (e) { window.alert('Sem conexão. Tente de novo.') }
    setCancelando('')
  }

  async function excluirEnvio(id: string, titulo: string) {
    if (!window.confirm('Excluir o envio "' + titulo + '" da lista de últimos envios?')) return
    try {
      const r = await fetch('/api/push/historico', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
      if (!r.ok) { const j = await r.json().catch(function() { return {} }); window.alert(j.error || 'Não consegui excluir.'); return }
      setHistory(function(l) { return l.filter(function(x: any) { return x.id !== id }) })
    } catch (e) { window.alert('Sem conexão. Tente de novo.') }
  }

  async function loadAll() {
    let all: any[] = []
    let from = 0
    while (true) {
      const r = await supabase
        .from('push_subscriptions')
        .select('id, user_id, platform, profiles(subscription_status, plans(name))')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + 999)
      if (r.error) break
      const rows = r.data || []
      all = all.concat(rows)
      if (rows.length < 1000) break
      from += 1000
    }
    setSubs(all)
    const h = await supabase.from('push_broadcasts').select('*').eq('oculto', false).order('created_at', { ascending: false }).limit(20)
    setHistory(h.data || [])
    await carregarAgendadas()
  }

  useEffect(function() {
    async function load() {
      const u = await supabase.auth.getUser()
      const user = u.data.user
      if (!user) { router.push('/login'); return }
      const p = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
      if (!p.data?.is_admin) { router.push('/dashboard'); return }
      setMyId(user.id)
      await loadAll()
      setLoading(false)
    }
    load()
  }, [])

  // Com alguma agendada na lista, confere a cada minuto se ela ja saiu
  const temPendente = agendadas.some(function(a) { return a.status !== 'falhou' })
  useEffect(function() {
    if (!temPendente) return
    const t = setInterval(function() { if (document.visibilityState === 'visible') loadAll() }, 60000)
    return function() { clearInterval(t) }
  }, [temPendente])

  function countFor(aud: string) {
    return subs.filter(function(s: any) {
      const prof: any = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles
      if (aud === 'teste') return s.user_id === myId
      if (aud === 'sem_plano') return !hasPlan(prof?.subscription_status)
      if (aud === 'com_plano') return hasPlan(prof?.subscription_status)
      if (aud === 'pro_premium') return isProPremium(prof)
      if (aud === 'sem_pro_premium') return !isProPremium(prof)
      return true
    }).length
  }

  const totalDevices = subs.length
  const totalPeople = new Set(subs.map(function(s: any) { return s.user_id })).size
  const byPlatform = function(p: string) { return subs.filter(function(s: any) { return s.platform === p }).length }
  const targetCount = countFor(audience)

  async function send() {
    setResult(null)
    if (!title.trim() || !message.trim()) { setResult({ ok: false, text: 'Preencha o título e a mensagem.' }); return }
    if (agendar) { await enviarAgendada(); return }
    if (audience !== 'teste') {
      const okConfirm = window.confirm('Enviar para ' + targetCount + ' aparelho(s)? Isso não pode ser desfeito.')
      if (!okConfirm) return
    }
    setSending(true)
    try {
      const res = await fetch('/api/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), body: message.trim(), url: link, audience }),
      })
      const data = await res.json()
      if (!res.ok) {
        setResult({ ok: false, text: data.error || 'Não foi possível enviar.' })
      } else {
        setResult({ ok: true, text: 'Enviado para ' + data.sent + ' aparelho(s)' + (data.failed ? ' (' + data.failed + ' falharam' + (data.removed ? ', ' + data.removed + ' aparelhos antigos removidos' : '') + ')' : '') + '.' })
        if (audience !== 'teste') { setTitle(''); setMessage('') }
        await loadAll()
      }
    } catch (e) {
      setResult({ ok: false, text: 'Erro de conexão. Tente de novo.' })
    }
    setSending(false)
  }

  async function enviarAgendada() {
    if (!dia || !hora) { setResult({ ok: false, text: 'Escolha o dia e o horário.' }); return }
    const quando = new Date(dia + 'T' + hora + ':00-03:00')
    if (isNaN(quando.getTime()) || quando.getTime() <= Date.now()) { setResult({ ok: false, text: 'Esse horário já passou. Escolha um horário mais para frente.' }); return }
    if (audience !== 'teste' && !window.confirm('Agendar para ' + quandoSai(quando) + '? Vai para: ' + nomePublico(audience) + ' (hoje são ' + targetCount + ' aparelhos).')) return
    setSending(true)
    try {
      const res = await fetch('/api/push/agendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title.trim(), body: message.trim(), url: link, audience, data: dia, hora }) })
      const data = await res.json()
      if (!res.ok) setResult({ ok: false, text: data.error || 'Não foi possível agendar.' })
      else {
        setResult({ ok: true, text: 'Agendada! Vai sair ' + quandoSai(quando) + '. Ela está na lista "Agendadas", aqui embaixo.' })
        if (audience !== 'teste') { setTitle(''); setMessage('') }
        setHora('')
        await carregarAgendadas()
      }
    } catch (e) {
      setResult({ ok: false, text: 'Erro de conexão. Tente de novo.' })
    }
    setSending(false)
  }

  function nomePublico(a: string) {
    const x = AUDIENCES.filter(function(p) { return p.value === a })[0]
    return x ? x.label : a
  }

  function fmt(d: string) {
    return new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  if (loading) return (
    <div className={styles.loading}>
      <i className="ti ti-loader" style={{ fontSize: 32 }} />
    </div>
  )

  const input: React.CSSProperties = { width: '100%', padding: '11px 13px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box' }
  const label: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--muted2)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }

  return (
    <div className={styles.page}>
      <div className={styles.topbar}>
        <div>
          <div className={styles.title}>Notificações</div>
          <div className={styles.sub}>Envie novidades direto para o celular dos alunos</div>
        </div>
      </div>
      <div className={styles.content}>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Alunos que aceitaram</div>
            <div className={styles.statValue} style={{ color: 'var(--accent)' }}>{totalPeople}</div>
            <div className={styles.statUp} style={{ color: 'var(--muted2)' }}>{totalDevices} aparelho(s) cadastrado(s)</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Por aparelho</div>
            <div style={{ display: 'flex', gap: 18, fontSize: 13, color: 'var(--muted2)', marginTop: 4 }}>
              <div><b style={{ color: 'var(--text)', fontSize: 20 }}>{byPlatform('android')}</b><br />Android</div>
              <div><b style={{ color: 'var(--text)', fontSize: 20 }}>{byPlatform('ios')}</b><br />iPhone</div>
              <div><b style={{ color: 'var(--text)', fontSize: 20 }}>{byPlatform('computador')}</b><br />Computador</div>
            </div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Envios feitos</div>
            <div className={styles.statValue}>{history.length >= 20 ? '20+' : history.length}</div>
            <div className={styles.statUp} style={{ color: 'var(--muted2)' }}>veja o histórico abaixo</div>
          </div>
        </div>

        <PushAutoCard />
        <PushRelatorioCard />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18, marginBottom: 28 }}>
          {/* Formulario */}
          <div className={styles.tableCard} style={{ padding: 20 }}>
            <div className={styles.tableTitle} style={{ marginBottom: 16 }}>Nova notificação</div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><label style={label}>Título ({title.length}/65)</label><EmojiBotao onEscolher={function(e) { setTitle(function(t) { return (t + e).slice(0, 65) }) }} /></div>
            <input style={input} maxLength={65} value={title} onChange={function(e) { setTitle(e.target.value) }} placeholder="Ex: Nova plataforma liberada! 🎉" />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}><label style={label}>Mensagem ({message.length}/240)</label><EmojiBotao onEscolher={function(e) { setMessage(function(t) { return (t + e).slice(0, 240) }) }} /></div>
            <textarea style={{ ...input, minHeight: 90, resize: 'vertical' }} maxLength={240} value={message} onChange={function(e) { setMessage(e.target.value) }} placeholder="Ex: Acabamos de liberar uma nova plataforma para você. Toque para conferir." />

            <label style={{ ...label, marginTop: 14 }}>Ao tocar, abrir</label>
            <select style={input} value={link} onChange={function(e) { setLink(e.target.value) }}>
              {LINKS.map(function(l) { return <option key={l.value} value={l.value}>{l.label}</option> })}
            </select>

            <label style={{ ...label, marginTop: 14 }}>Enviar para</label>
            <select style={input} value={audience} onChange={function(e) { setAudience(e.target.value) }}>
              {AUDIENCES.map(function(a) { return <option key={a.value} value={a.value}>{a.label} ({countFor(a.value)})</option> })}
            </select>

            <div style={{ ...label, marginTop: 14 }}>Quando enviar</div>
            <div role="group" aria-label="Quando enviar" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[{ v: false, t: 'Enviar agora', i: 'ti-send' }, { v: true, t: 'Agendar', i: 'ti-calendar-event' }].map(function(o) {
                const on = agendar === o.v
                return (
                  <button key={o.t} type="button" aria-pressed={on} onClick={function() { setAgendar(o.v); setResult(null); if (o.v && !dia) setDia(hojeEmBrasilia()) }}
                    style={{ ...input, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', fontWeight: 700, border: '1.5px solid ' + (on ? 'var(--accent)' : 'var(--border)'), color: on ? 'var(--accent)' : 'var(--text)' }}>
                    <i className={'ti ' + o.i} style={{ fontSize: 18 }} />{o.t}
                  </button>
                )
              })}
            </div>
            {agendar && (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10, marginTop: 12 }}>
                <div>
                  <label htmlFor="push-dia" style={label}>Dia</label>
                  <input id="push-dia" className="campo-data" type="date" style={input} min={hojeEmBrasilia()} value={dia} onChange={function(e) { setDia(e.target.value) }} />
                </div>
                <div>
                  <label htmlFor="push-hora" style={label}>Horário</label>
                  <input id="push-hora" className="campo-data" type="time" style={input} value={hora} onChange={function(e) { setHora(e.target.value) }} />
                </div>
                <div style={{ gridColumn: '1 / -1', fontSize: 12.5, color: 'var(--muted2)', lineHeight: 1.5 }}>Horário de Brasília. Ela sai sozinha, mesmo com o computador desligado.</div>
              </div>
            )}

            <button
              onClick={send}
              disabled={sending}
              style={{ width: '100%', marginTop: 18, padding: '13px 16px', borderRadius: 12, border: audience === 'teste' ? '1px solid var(--border)' : 'none', cursor: 'pointer', background: audience === 'teste' ? 'var(--surface2)' : 'linear-gradient(135deg, #5b4ef8, #ec4899)', color: audience === 'teste' ? 'var(--text)' : '#fff', fontWeight: 800, fontSize: 15, opacity: sending ? 0.7 : 1 }}
            >
              {agendar ? (sending ? 'Agendando...' : audience === 'teste' ? 'Agendar teste para mim' : 'Agendar para ' + targetCount + ' aparelho(s)') : sending ? 'Enviando...' : audience === 'teste' ? 'Enviar teste para mim' : 'Enviar para ' + targetCount + ' aparelho(s)'}
            </button>

            {result && (
              <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 10, fontSize: 13, background: result.ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)', color: result.ok ? 'var(--green)' : 'var(--red)' }}>
                {result.text}
              </div>
            )}
            <div style={{ marginTop: 12, fontSize: 12, color: 'var(--muted2)', lineHeight: 1.5 }}>
              Dica: envie primeiro um teste só para você. E evite mandar mais de 1 por dia, para o aluno não bloquear.
            </div>
          </div>

          {/* Previa */}
          <div className={styles.tableCard} style={{ padding: 20 }}>
            <div className={styles.tableTitle} style={{ marginBottom: 16 }}>Como vai aparecer no celular</div>
            <div style={{ background: 'linear-gradient(160deg, #2b2f4a, #12142a)', borderRadius: 18, padding: 22 }}>
              <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 16, padding: '12px 14px', display: 'flex', gap: 12, alignItems: 'flex-start', boxShadow: '0 6px 18px rgba(0,0,0,0.25)' }}>
                <img src="/icon-192.png" alt="" style={{ width: 38, height: 38, borderRadius: 9, flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, color: '#666', marginBottom: 2 }}>Cristão Próspero · agora</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#111', wordBreak: 'break-word' }}>{title || 'Título da notificação'}</div>
                  <div style={{ fontSize: 13, color: '#333', lineHeight: 1.4, wordBreak: 'break-word' }}>{message || 'A mensagem vai aparecer aqui.'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <PushAgendadasCard lista={agendadas} nomePublico={nomePublico} onCancelar={cancelarAgendada} ocupado={cancelando} />

        {/* Historico */}
        <div className={styles.tableCard}>
          <div className={styles.tableHeader}>
            <div className={styles.tableTitle}>Últimos envios</div>
          </div>
          {history.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--muted2)', fontSize: 13 }}>Nenhum envio ainda.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
                <thead style={{ background: 'var(--surface2)' }}>
                  <tr>
                    {['Nome', 'Enviado', 'Base de contatos'].map(function(t) { return <th key={t} style={thN}>{t}</th> })}
                    {['Entregue', 'Falha', 'Ações'].map(function(t) { return <th key={t} style={{ ...thN, textAlign: 'center' }}>{t}</th> })}
                  </tr>
                </thead>
                <tbody>
                  {history.map(function(h: any) {
                    const aud = AUDIENCES.filter(function(a) { return a.value === h.audience })[0]
                    const base = Number(h.total || 0)
                    const ent = Number(h.sent_count || 0)
                    const fal = Number(h.failed_count || 0)
                    const pEnt = base > 0 ? (ent / base) * 100 : 0
                    const pFal = base > 0 ? Math.round((fal / base) * 100) : 0
                    return (
                      <tr key={h.id}>
                        <td style={tdN}><div style={{ fontWeight: 700 }}>{h.title}</div><div style={{ fontSize: 11.5, color: 'var(--muted2)' }}>{aud ? aud.label : h.audience}</div></td>
                        <td style={{ ...tdN, whiteSpace: 'nowrap' }}>{fmt(h.created_at)}</td>
                        <td style={tdN}>{base.toLocaleString('pt-BR')}</td>
                        <td style={tdN}><AnelPush v={pEnt} /></td>
                        <td style={{ ...tdN, textAlign: 'center', fontWeight: 700, color: fal > 0 ? '#dc2626' : 'var(--muted2)' }}>{pFal}%</td>
                        <td style={{ ...tdN, textAlign: 'center' }}><button type="button" title="Excluir da lista" aria-label={'Excluir ' + h.title} onClick={function() { excluirEnvio(h.id, h.title) }} style={{ border: 0, background: 'transparent', cursor: 'pointer', fontSize: 16, color: '#dc2626', padding: '2px 6px' }}><i className="ti ti-trash" /></button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
