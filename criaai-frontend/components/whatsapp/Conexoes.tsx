'use client'
import { useEffect, useState } from 'react'

type Achado = { waba: string; nome: string; erro: string; numeros: { id: string; numero: string; nome: string; qualidade: string }[] }
type Conexao = { id?: string; apelido?: string; ativo?: boolean; leituraOk?: boolean; principal: boolean; phoneId: string; waba: string; nome: string; wabaNome: string; numero: string; limite: string; verificacao: string; status: 'ok' | 'analise' | 'atencao'; numStatus: string; qualidade: string; webhookLigado: boolean; apps: string[] }

const box: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 16, marginBottom: 14 }
const linha: React.CSSProperties = { fontSize: 13.5, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }

function Selo({ cor, children }: { cor: 'verde' | 'amarelo' | 'vermelho' | 'cinza'; children: React.ReactNode }) {
  const c = cor === 'verde' ? ['#15803d', 'rgba(22,163,74,0.5)'] : cor === 'amarelo' ? ['#b45309', 'rgba(217,119,6,0.5)'] : cor === 'vermelho' ? ['#dc2626', 'rgba(220,38,38,0.5)'] : ['var(--muted2)', 'var(--border2)']
  return <span style={{ fontSize: 11.5, fontWeight: 800, color: c[0], border: '1px solid ' + c[1], borderRadius: 999, padding: '2px 9px', letterSpacing: 0.3, whiteSpace: 'nowrap' }}>{children}</span>
}

function fmtNumero(n: string): string {
  const d = n.replace(/\D/g, '')
  if (d.length === 13 && d.indexOf('55') === 0) return '+55 ' + d.slice(2, 4) + ' ' + d.slice(4, 9) + '-' + d.slice(9)
  return n
}

// Lista de conexoes do WhatsApp (numeros ligados na plataforma)
export default function Conexoes() {
  const [lista, setLista] = useState<Conexao[] | null>(null)
  const [erro, setErro] = useState('')
  const [faltam, setFaltam] = useState<string[]>([])
  const [carregando, setCarregando] = useState(false)
  const [msg, setMsg] = useState('')
  const [novo, setNovo] = useState(false)
  const [achados, setAchados] = useState<Achado[] | null>(null)
  const [diag, setDiag] = useState<string[]>([])
  const [procurando, setProcurando] = useState(false)
  const [wabaDigitado, setWabaDigitado] = useState('')
  const [atualPhone, setAtualPhone] = useState('')
  const [copiado, setCopiado] = useState('')
  const [fNome, setFNome] = useState('Recuperação')
  const [fPhone, setFPhone] = useState('')
  const [fWaba, setFWaba] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function carregar() {
    setCarregando(true); setErro('')
    try {
      const r = await fetch('/api/whatsapp/connections', { cache: 'no-store' })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setErro(j.error || 'Não foi possível carregar.')
      else { setLista(j.conexoes || []); setFaltam(j.faltam || []); if (j.erro) setErro(j.erro) }
    } catch (e) { setErro('Sem conexão.') }
    setCarregando(false)
  }
  useEffect(function() { carregar() }, [])

  async function ligarWebhook() {
    setMsg('')
    try {
      const r = await fetch('/api/whatsapp/subscribe', { method: 'POST' })
      const j = await r.json().catch(function() { return {} })
      setMsg(r.ok ? 'Webhook ligado. Apps ligados: ' + ((j.apps || []).join(', ') || '—') : (j.error || 'Não foi possível ligar.'))
      carregar()
    } catch (e) { setMsg('Sem conexão.') }
  }

  async function cadastrar() {
    setSalvando(true); setMsg('')
    try {
      const r = await fetch('/api/whatsapp/connections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'adicionar', nome: fNome, phoneId: fPhone, waba: fWaba }) })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setMsg(j.error || 'Não foi possível cadastrar.')
      else { setMsg('Conexão cadastrada. Agora clique em “Ligar webhook” nela.'); setNovo(false); setFPhone(''); setFWaba(''); carregar() }
    } catch (e) { setMsg('Sem conexão.') }
    setSalvando(false)
  }
  async function acao(c: Conexao, action: string) {
    if (action === 'remover' && !window.confirm('Remover a conexão "' + (c.apelido || c.nome) + '" da plataforma? O número continua na Meta.')) return
    setMsg('')
    try {
      const r = await fetch('/api/whatsapp/connections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, id: c.id }) })
      const j = await r.json().catch(function() { return {} })
      setMsg(r.ok ? (action === 'webhook' ? 'Webhook ligado nesta conta.' : 'Pronto.') : (j.error || 'Não foi possível.'))
      carregar()
    } catch (e) { setMsg('Sem conexão.') }
  }

  async function procurar() {
    setProcurando(true); setMsg('')
    try {
      const r = await fetch('/api/whatsapp/numbers' + (wabaDigitado.replace(/\D/g, '').length >= 8 ? '?waba=' + encodeURIComponent(wabaDigitado) : ''), { cache: 'no-store' })
      const j = await r.json().catch(function() { return {} })
      if (!r.ok) setMsg(j.error || 'Não foi possível procurar.')
      else { setAchados(j.contas || []); setDiag(j.diag || []); setAtualPhone(String(j.atual?.phoneId || '')) }
    } catch (e) { setMsg('Sem conexão.') }
    setProcurando(false)
  }
  function copiar(texto: string, k: string) {
    try { navigator.clipboard.writeText(texto); setCopiado(k); setTimeout(function() { setCopiado('') }, 2000) } catch (e) {}
  }

  const total = lista ? lista.length : 0
  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 20 }}>
      <div style={{ maxWidth: 1100, width: '100%', boxSizing: 'border-box', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 220px', minWidth: 0 }}>
            <h2 style={{ margin: 0, fontFamily: 'Syne, sans-serif', fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)' }}>Lista de conexões</h2>
            <div style={{ fontSize: 13, color: 'var(--muted2)', marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>{lista ? total + ' conexão' + (total === 1 ? '' : 'ões') + ' cadastrada' + (total === 1 ? '' : 's') : 'Carregando…'}</div>
          </div>
          <button className="at-b" onClick={carregar} disabled={carregando} style={{ opacity: carregando ? 0.6 : 1 }}><i className={'ti ti-' + (carregando ? 'loader' : 'refresh')} />{carregando ? 'Atualizando…' : 'Atualizar'}</button>
          <button className="at-b at-b-ok" onClick={function() { setNovo(!novo) }}><i className={'ti ti-' + (novo ? 'x' : 'plus')} />Adicionar conexão</button>
        </div>
        <div style={{ height: 16 }} />

        {novo && (
          <div style={{ ...box, border: '1px solid rgba(22,163,74,0.45)' }}>
            <div style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--text)', marginBottom: 6 }}>Adicionar outro WhatsApp oficial</div>
            <div style={{ fontSize: 13.5, color: 'var(--text)', lineHeight: 1.6 }}>
              Para ligar mais um número, você precisa me passar:
              <ol style={{ margin: '6px 0 6px 18px', padding: 0 }}>
                <li><b>Phone Number ID</b> do número (Meta → WhatsApp → Configuração da API).</li>
                <li><b>ID da conta do WhatsApp (WABA)</b> dele.</li>
                <li>O nome que você quer dar à conexão (ex: Recuperação).</li>
              </ol>
              Se o número estiver em outro app da Meta, a chave de acesso dele é colocada direto na Vercel (nunca aqui no chat). Esses IDs não são secretos, pode mandar no chat.
            </div>
            <div style={{ marginTop: 12, border: '1px solid var(--border)', borderRadius: 12, padding: 12, background: 'var(--surface2)' }}>
              <div style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--text)', marginBottom: 8 }}>Cadastrar o número</div>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>Nome da conexão</label>
              <input className="at-input" value={fNome} maxLength={60} onChange={function(e) { setFNome(e.target.value) }} style={{ marginTop: 4, marginBottom: 8 }} />
              <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>Phone Number ID</label>
              <input className="at-input" placeholder="Ex: 1123306704209618" value={fPhone} onChange={function(e) { setFPhone(e.target.value) }} style={{ marginTop: 4, marginBottom: 8 }} />
              <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>ID da conta do WhatsApp (WABA)</label>
              <input className="at-input" placeholder="Ex: 931704369886996" value={fWaba} onChange={function(e) { setFWaba(e.target.value) }} style={{ marginTop: 4 }} />
              <button className="at-b at-b-ok" onClick={cadastrar} disabled={salvando || !fNome.trim() || !fPhone.trim() || !fWaba.trim()} style={{ marginTop: 10, opacity: salvando || !fPhone.trim() || !fWaba.trim() ? 0.6 : 1 }}>{salvando ? 'Conferindo na Meta…' : 'Cadastrar conexão'}</button>
              <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 6 }}>A plataforma confere na Meta se o número pertence mesmo a essa conta. Não muda nada no número de suporte.</div>
            </div>
            <div style={{ marginTop: 12 }}>
              <button className="at-b" onClick={procurar} disabled={procurando} style={{ opacity: procurando ? 0.6 : 1 }}><i className="ti ti-search" />{procurando ? 'Procurando…' : 'Procurar números disponíveis'}</button>
              <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 6 }}>Mostra os números que a plataforma já consegue enxergar na Meta, com os IDs. É só leitura, não muda nada.</div>
              <div style={{ marginTop: 10, fontSize: 13, color: 'var(--text)', fontWeight: 700 }}>Já tem o ID da conta (WABA) do número novo? Cole aqui:</div>
              <input className="at-input" placeholder="Ex: 123456789012345" value={wabaDigitado} onChange={function(e) { setWabaDigitado(e.target.value) }} onKeyDown={function(e) { if (e.key === 'Enter') procurar() }} style={{ marginTop: 6 }} />
              <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 4 }}>Depois clique em Procurar: a plataforma acha o Phone Number ID sozinha.</div>
            </div>
            {achados && (
              <div style={{ marginTop: 12 }}>
                {achados.length === 0 && <div style={{ fontSize: 13, color: '#b45309', fontWeight: 700 }}>Não encontrei nenhuma conta. Confira se o Breno app tem acesso ao número novo.</div>}
                {achados.map(function(a) {
                  return (
                    <div key={a.waba} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 10, marginBottom: 8, background: 'var(--surface2)' }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)' }}>Conta {a.nome ? '“' + a.nome + '” ' : ''}<span style={{ fontWeight: 600, color: 'var(--muted2)' }}>· WABA {a.waba}</span></div>
                      {a.erro && <div style={{ fontSize: 12.5, color: '#b91c1c', marginTop: 4 }}>{a.erro}</div>}
                      {a.numeros.map(function(n) {
                        const k = a.waba + n.id
                        const ja = n.id === atualPhone
                        return (
                          <div key={n.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6, fontSize: 13, color: 'var(--text)' }}>
                            <b>{n.numero}</b><span style={{ color: 'var(--muted2)' }}>{n.nome}</span>
                            {ja ? <span style={{ fontSize: 11.5, fontWeight: 800, color: '#15803d' }}>JÁ LIGADO (SUPORTE)</span> : <button onClick={function() { copiar('Número ' + n.numero + ' · Phone Number ID: ' + n.id + ' · WABA: ' + a.waba, k) }} className="at-b" style={{ padding: '4px 10px', fontSize: 12 }}><i className={'ti ti-' + (copiado === k ? 'check' : 'copy')} />{copiado === k ? 'Copiado' : 'Copiar IDs'}</button>}
                            <div style={{ width: '100%', fontSize: 12, color: 'var(--muted2)', wordBreak: 'break-all' }}>Phone Number ID: {n.id} · WABA: {a.waba}</div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
                {diag.length > 0 && <div style={{ fontSize: 11.5, color: 'var(--muted2)', marginTop: 4, lineHeight: 1.5 }}>Detalhes técnicos: {diag.join(' | ')}</div>}
              </div>
            )}
            <div style={{ fontSize: 12.5, color: 'var(--muted2)', marginTop: 8, lineHeight: 1.5 }}>O Atendimento (conversas) continua só com o número de suporte. Os outros números enviam os fluxos automáticos por evento da Hubla.</div>
          </div>
        )}

        {erro && <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#b91c1c', fontWeight: 700, marginBottom: 10 }}><i className="ti ti-alert-triangle" />{erro}</div>}
        {faltam.length > 0 && <div style={{ ...box, fontSize: 13.5, color: 'var(--text)' }}>Falta ligar o número. Chaves que faltam na Vercel: <b>{faltam.join(', ')}</b>.</div>}
        {msg && <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text)', fontWeight: 700, marginBottom: 10 }}><i className="ti ti-info-circle" style={{ color: 'var(--muted2)' }} />{msg}</div>}

        {!lista && !erro && <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--muted2)', padding: '14px 4px' }}><i className="ti ti-loader" />Carregando conexões…</div>}
        {lista && lista.length === 0 && !erro && (
          <div style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--muted2)' }}>
            <i className="ti ti-plug-connected" style={{ fontSize: 40, opacity: 0.5 }} />
            <div style={{ fontSize: 13.5, marginTop: 6, lineHeight: 1.5 }}>Nenhum número ligado ainda. Clique em <b>Adicionar conexão</b> para começar.</div>
          </div>
        )}
        {(lista || []).map(function(c) {
          const q = c.qualidade === 'GREEN' ? ['ALTA', 'verde'] : c.qualidade === 'YELLOW' ? ['MÉDIA', 'amarelo'] : c.qualidade === 'RED' ? ['BAIXA', 'vermelho'] : ['—', 'cinza']
          return (
            <div key={c.id || c.phoneId} style={box}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
                <div style={{ position: 'relative', width: 46, height: 46, borderRadius: '50%', background: 'rgba(22,163,74,0.10)', color: '#15803d', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 23, flexShrink: 0 }}>
                  <i className="ti ti-brand-whatsapp" /><span style={{ position: 'absolute', right: -1, bottom: -1, width: 13, height: 13, borderRadius: '50%', border: '2px solid var(--surface)', background: c.numStatus === 'CONNECTED' || !c.numStatus ? '#22c55e' : '#f59e0b' }} />
                </div>
                <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text)', overflowWrap: 'anywhere' }}>{c.apelido || c.nome || 'WhatsApp'}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted2)' }}>WABA: {c.wabaNome || c.waba || '—'}</div>
                  <div style={{ fontSize: 13.5, color: 'var(--text)', fontWeight: 600, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{fmtNumero(c.numero)}</div>
                </div>
                {c.principal ? <Selo cor="verde">PRINCIPAL · SUPORTE</Selo> : <Selo cor="cinza">FLUXOS DA HUBLA</Selo>}
              </div>

              <div style={{ marginTop: 10 }}>
                <div style={linha}><b>Limite de mensagens:</b> <span style={{ color: 'var(--muted2)' }}>{c.limite || '—'}</span></div>
                <div style={linha}><b>Verificação Empresarial:</b> {c.verificacao === 'verificada' ? <Selo cor="verde">VERIFICADA</Selo> : c.verificacao === 'rejeitada' ? <Selo cor="vermelho">REJEITADA</Selo> : c.verificacao === 'pendente' ? <span style={{ color: 'var(--muted2)' }}>Pendente</span> : <span style={{ color: 'var(--muted2)' }}>—</span>}</div>
                <div style={linha}><b>Status da Conta:</b> {c.status === 'ok' ? <Selo cor="verde">OK</Selo> : c.status === 'analise' ? <Selo cor="amarelo">EM ANÁLISE</Selo> : <Selo cor="vermelho">ATENÇÃO</Selo>}</div>
                <div style={linha}><b>Qualidade:</b> <Selo cor={q[1] as any}>{q[0]}</Selo></div>
                <div style={linha}><b>Recebimento (webhook):</b> {c.webhookLigado ? <Selo cor="verde">LIGADO</Selo> : <Selo cor="vermelho">DESLIGADO</Selo>}{c.apps.length > 0 && <span style={{ color: 'var(--muted2)', fontSize: 12.5 }}>apps: {c.apps.join(', ')}</span>}</div>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                <button className="at-b" onClick={function() { if (c.principal) ligarWebhook(); else acao(c, 'webhook') }}><i className="ti ti-link" />Ligar webhook</button>
                {!c.principal && <button className="at-b" onClick={function() { acao(c, 'remover') }} style={{ color: '#dc2626', borderColor: 'rgba(220,38,38,0.4)' }}><i className="ti ti-trash" />Remover</button>}
              </div>
              {!c.principal && <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 8, lineHeight: 1.5 }}>Este número é usado só para enviar os fluxos por evento da Hubla. Respostas das pessoas nele ainda não aparecem no Atendimento.</div>}
              <div style={{ fontSize: 11.5, color: 'var(--muted2)', marginTop: 10, wordBreak: 'break-all' }}>Phone Number ID: {c.phoneId} · WABA ID: {c.waba || '—'}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
