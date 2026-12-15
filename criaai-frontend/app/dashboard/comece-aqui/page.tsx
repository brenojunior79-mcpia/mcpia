'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import PlayerVimeo from '@/components/PlayerVimeo'
import { COMECE_AQUI_PARA_ALUNOS, COMECE_AQUI_VIDEO, podeVerComeceAqui } from '@/lib/acessoComeceAqui'

// Comece aqui: uma aula so, explicando como usar a plataforma antes do Passo 1
export default function ComeceAquiPage() {
  const router = useRouter()
  const supabase = createClient()
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'negado'>('carregando')

  useEffect(function() {
    supabase.auth.getUser().then(async function(r) {
      const uid = r.data.user ? r.data.user.id : null
      if (!uid) { setEstado('negado'); router.replace('/dashboard'); return }
      const p = await supabase.from('profiles').select('is_admin').eq('id', uid).maybeSingle()
      if (!podeVerComeceAqui(!!(p.data as any)?.is_admin)) { setEstado('negado'); router.replace('/dashboard'); return }
      setEstado('ok')
    })
  }, [])

  if (estado !== 'ok') {
    return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted2)', fontSize: 13 }}>{estado === 'carregando' ? 'Carregando...' : 'Redirecionando...'}</div>
  }

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '24px 16px 48px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <button className="at-b" aria-label="Voltar" onClick={function() { router.back() }}><i className="ti ti-arrow-left" /></button>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 26, fontWeight: 800, margin: 0, color: 'var(--text)' }}>Comece aqui</h1>
      </div>
      <p style={{ color: 'var(--muted2)', fontSize: 15, margin: '0 0 18px', lineHeight: 1.5 }}>Assista esta aula antes de tudo. Ela mostra como usar a plataforma e o caminho do Passo 1 ao Passo 3.</p>

      {!COMECE_AQUI_PARA_ALUNOS && (
        <div style={{ background: 'rgba(124,92,252,0.10)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: 12, padding: '10px 14px', fontSize: 13, marginBottom: 14 }}>
          <i className="ti ti-shield" style={{ marginRight: 6 }} />Só você (admin) está vendo este menu. Os alunos ainda não veem.
        </div>
      )}

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
        {COMECE_AQUI_VIDEO
          ? <PlayerVimeo videoId={COMECE_AQUI_VIDEO} title="Como usar a plataforma" radius={12} />
          : (
            <div style={{ position: 'relative', width: '100%', paddingBottom: '56.25%', borderRadius: 12, background: 'var(--surface2)', border: '2px dashed var(--border2)' }}>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--muted2)', textAlign: 'center', padding: 16 }}>
                <i className="ti ti-device-tv" style={{ fontSize: 40 }} />
                <div style={{ fontWeight: 800, fontSize: 16, color: 'var(--text)' }}>Aula em gravação</div>
                <div style={{ fontSize: 13 }}>O vídeo vai aparecer aqui assim que for gravado.</div>
              </div>
            </div>
          )}
        <div style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 17, color: 'var(--text)' }}>👋 Como usar a plataforma</div>
          <div style={{ color: 'var(--muted2)', fontSize: 14, marginTop: 4, lineHeight: 1.5 }}>Depois de assistir, siga os menus na ordem: Passo 1, Passo 2 e Passo 3.</div>
        </div>
      </div>
    </div>
  )
}
