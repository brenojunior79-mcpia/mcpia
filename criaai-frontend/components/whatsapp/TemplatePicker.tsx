'use client'
import { useState } from 'react'
import { renderTpl, type Tpl } from './Modelos'

export type TplSend = { name: string; language: string; params: string[]; preview: string }

// Primeiro nome do contato, com a primeira letra maiuscula ("" se nao tiver nome de verdade)
function primeiroNome(nome?: string): string {
  const n = String(nome || '').trim().split(/\s+/)[0] || ''
  if (!n || n.indexOf('@') >= 0 || /^\+?\d/.test(n)) return ''
  return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase()
}

// Quem digita {{1}} ou {{nome}} no campo quer o nome da pessoa: troca pelo primeiro nome antes de enviar
function trocarNome(v: string, nome: string): string {
  return v.replace(/\{\{\s*(nome|\d+)\s*\}\}/gi, nome).replace(/\s+([,.!?])/g, '$1').trim()
}

// Escolhe um modelo aprovado, preenche as variaveis e envia
export default function TemplatePicker({ tpls, enviando, onSend, nomeContato }: { tpls: Tpl[] | null; enviando: boolean; onSend: (t: TplSend) => void; nomeContato?: string }) {
  const pNome = primeiroNome(nomeContato)
  const aprovados = (tpls || []).filter(function(t) { return t.status === 'APPROVED' })
  const [key, setKey] = useState('')
  const [params, setParams] = useState<string[]>([])
  // fallback manual (quando nao deu para listar os modelos)
  const [nome, setNome] = useState('')
  const [lang, setLang] = useState('pt_BR')
  const [vars, setVars] = useState('')

  if (!tpls || aprovados.length === 0) {
    return (
      <div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: 12.5, color: 'var(--muted2)', lineHeight: 1.45, marginBottom: 8 }}><i className="ti ti-info-circle" style={{ fontSize: 15, marginTop: 1 }} /><span>
          {tpls ? 'Nenhum modelo aprovado ainda. Crie um na aba Modelos, ou digite o nome de um que já existe.' : 'Não foi possível listar os modelos. Digite o nome do modelo aprovado.'}</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="at-input" placeholder="Nome do modelo" value={nome} onChange={function(e) { setNome(e.target.value) }} style={{ flex: '1 1 150px', width: 'auto', minWidth: 0 }} />
          <input className="at-input" placeholder="Idioma" value={lang} onChange={function(e) { setLang(e.target.value) }} style={{ flex: '0 0 90px', width: 'auto' }} />
          <input className="at-input" placeholder="Variáveis separadas por | (se tiver)" value={vars} onChange={function(e) { setVars(e.target.value) }} style={{ flex: '2 1 200px', width: 'auto', minWidth: 0 }} />
          <button disabled={enviando || !nome.trim()} onClick={function() { onSend({ name: nome.trim(), language: lang.trim() || 'pt_BR', params: vars.split('|').map(function(x) { return trocarNome(x, pNome) }).filter(Boolean), preview: '' }) }} className="at-b at-b-ok"><i className={'ti ' + (enviando ? 'ti-loader' : 'ti-send')} />{enviando ? 'Enviando…' : 'Enviar modelo'}</button>
        </div>
      </div>
    )
  }

  const t = aprovados.find(function(x) { return x.name + '|' + x.language === key }) || null
  const finais = params.map(function(x) { return trocarNome(x || '', pNome) })
  const preenchido = !!t && Array.from({ length: t.vars }).every(function(_x, i) { return (finais[i] || '').length > 0 })

  // Ao escolher o modelo, a variavel {{1}} ja vem com o primeiro nome da pessoa (da para trocar)
  function escolher(k: string) {
    const novo = aprovados.find(function(x) { return x.name + '|' + x.language === k })
    setKey(k); setParams(novo && novo.vars > 0 && pNome ? [pNome] : [])
  }

  return (
    <div>
      <select className="at-input" aria-label="Modelo aprovado" value={key} onChange={function(e) { escolher(e.target.value) }}>
        <option value="">Escolha um modelo aprovado…</option>
        {aprovados.map(function(x) { return <option key={x.name + x.language} value={x.name + '|' + x.language}>{x.name} ({x.language})</option> })}
      </select>
      {t && (
        <div style={{ marginTop: 8 }}>
          {t.vars > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              {Array.from({ length: t.vars }).map(function(_x, i) {
                return <input key={i} className="at-input" placeholder={i === 0 ? 'Nome da pessoa (valor de {{1}})' : 'Valor de {{' + (i + 1) + '}}'} value={params[i] || ''} onChange={function(e) { const c = params.slice(); c[i] = e.target.value; setParams(c) }} style={{ flex: '1 1 150px', width: 'auto', minWidth: 0 }} />
              })}
            </div>
          )}
          {t.vars > 0 && <div style={{ fontSize: 11.5, color: 'var(--muted2)', margin: '-2px 0 8px' }}>{pNome ? 'O primeiro nome da pessoa já vem preenchido. Confira na prévia abaixo.' : 'Esta conversa não tem nome salvo. Digite o nome da pessoa.'}</div>}
          <div style={{ background: '#d9fdd3', color: '#111b21', borderRadius: 12, padding: '10px 12px', fontSize: 13.5, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: 160, overflowY: 'auto' }}>
            {t.header && <div style={{ fontWeight: 800, marginBottom: 4 }}>{t.header}</div>}
            {renderTpl(t.body, finais)}
            {t.footer && <div style={{ fontSize: 11.5, opacity: 0.6, marginTop: 6 }}>{t.footer}</div>}
          </div>
          <div style={{ marginTop: 8, textAlign: 'right' }}>
            <button disabled={enviando || !preenchido} onClick={function() { onSend({ name: t.name, language: t.language, params: finais.slice(0, t.vars), preview: renderTpl(t.body, finais) }) }} className="at-b at-b-ok"><i className={'ti ' + (enviando ? 'ti-loader' : 'ti-send')} />{enviando ? 'Enviando…' : 'Enviar modelo'}</button>
          </div>
        </div>
      )}
    </div>
  )
}
