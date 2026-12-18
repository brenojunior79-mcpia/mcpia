'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import ComeceAquiConteudo from '@/components/ComeceAquiConteudo'
import { CHAVE_COMECE_VISTO, podeVerComeceAqui } from '@/lib/acessoComeceAqui'

// Comece aqui: a aula "Entendendo Tudo Agora", explicando como usar a plataforma antes do Passo 1
export default function ComeceAquiPage() {
  const router = useRouter()
  const supabase = createClient()
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'negado'>('carregando')

  useEffect(function() {
    // Abriu o Comece aqui: o guia "Clique aqui" nao aparece mais neste aparelho
    try { localStorage.setItem(CHAVE_COMECE_VISTO, '1'); window.dispatchEvent(new Event('comece-aqui-visto')) } catch (e) {}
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
  return <ComeceAquiConteudo onVoltar={function() { router.back() }} />
}
