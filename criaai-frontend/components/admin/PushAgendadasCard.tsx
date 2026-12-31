'use client'
import styles from '@/app/dashboard/admin/admin.module.css'

// Notificacoes agendadas que ainda vao sair (Admin > Notificacoes). As que sairam vao para "Ultimos envios".
export type Agendada = { id: string; title: string; body: string; url: string | null; audience: string; enviar_em: string; status: string; erro: string | null }

const FUSO = 'America/Sao_Paulo'
// "quinta-feira, 01/01, às 19:00"
export function quandoSai(d: string | Date): string {
  const x = new Date(d)
  return x.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: FUSO }) + ', às ' + x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO })
}
export function hojeEmBrasilia(): string { return new Date().toLocaleDateString('en-CA', { timeZone: FUSO }) }

export default function PushAgendadasCard({ lista, nomePublico, onCancelar, ocupado }: { lista: Agendada[]; nomePublico: (a: string) => string; onCancelar: (a: Agendada) => void; ocupado: string }) {
  if (!lista.length) return null
  return (
    <div className={styles.tableCard} style={{ marginBottom: 28 }}>
      <div className={styles.tableHeader}>
        <div className={styles.tableTitle}>Agendadas</div>
      </div>
      {lista.map(function(a) {
        const falhou = a.status === 'falhou', saindo = a.status === 'enviando'
        return (
          <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '14px 18px', borderTop: '1px solid var(--border)' }}>
            <i className={'ti ' + (falhou ? 'ti-alert-triangle' : 'ti-clock')} style={{ fontSize: 22, color: falhou ? 'var(--red)' : 'var(--accent)' }} />
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)', wordBreak: 'break-word' }}>{a.title}</div>
              <div style={{ fontSize: 13, color: 'var(--muted2)', marginTop: 2, wordBreak: 'break-word' }}>{a.body}</div>
              <div style={{ fontSize: 13, marginTop: 6, color: falhou ? 'var(--red)' : 'var(--text)' }}>
                {falhou ? 'Não saiu: ' + (a.erro || 'deu erro no envio.') : saindo ? 'Enviando agora...' : 'Sai ' + quandoSai(a.enviar_em)}
                <span style={{ color: 'var(--muted2)' }}> · {nomePublico(a.audience)}</span>
              </div>
            </div>
            {!saindo && (
              <button type="button" disabled={ocupado === a.id} onClick={function() { onCancelar(a) }} style={{ padding: '9px 14px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface2)', color: falhou ? 'var(--text)' : 'var(--red)', fontWeight: 700, fontSize: 13, cursor: 'pointer', opacity: ocupado === a.id ? 0.6 : 1 }}>
                {falhou ? 'Tirar da lista' : 'Cancelar'}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
