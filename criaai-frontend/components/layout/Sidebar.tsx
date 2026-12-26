'use client'
import { podeVerComeceAqui, mostraGuiaComeceAqui } from '@/lib/acessoComeceAqui'
import { bloqueadoSemPlano, menuAbertoSemPlano } from '@/lib/acessoSemPlano'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { assinarChat, estadoChat, iniciarChat } from '@/lib/chatSuporte'
import { createClient } from '@/lib/supabase-browser'
import { statusAnuncios, ANUNCIOS_MENU_VISIVEL_PARA_TODOS } from '@/lib/acessoAnuncios'
import { podeVerSazonais } from '@/lib/acessoSazonais'
import FotoPerfilModal from './FotoPerfilModal'
import GuiaComeceAqui from '@/components/GuiaComeceAqui'
import styles from './Sidebar.module.css'

export default function Sidebar({ profile, user }: { profile: any, user: any }) {
  const pathname = usePathname()
  // Mensagens do Suporte (Junior) que o aluno ainda nao viu: bolinha vermelha no menu, como no WhatsApp
  const naoLidasSuporte = useSyncExternalStore(assinarChat, function() { return estadoChat().naoLidas }, function() { return 0 })
  useEffect(function() { iniciarChat() }, [])
  const router = useRouter()
  // Carrega a tela antes do clique (ao passar o mouse ou encostar o dedo no item): o menu abre bem mais rapido.
  // Nao e automatico para todos os itens de uma vez, para nao gastar a internet do aluno a toa.
  const jaAntecipou = useRef<Record<string, boolean>>({})
  function antecipar(href: string) {
    if (jaAntecipou.current[href]) return
    jaAntecipou.current[href] = true
    try { router.prefetch(href) } catch (e) { /* so ajuda na velocidade */ }
  }
  const supabase = createClient()
  const plan = profile?.plans
  const isAdmin = profile?.is_admin
  const videosUsed = profile?.credits_videos_used || 0
  const videosExtra = profile?.credits_videos_extra || 0
  const ebooksUsed = profile?.credits_ebooks_used || 0
  // So conta os creditos do plano quando a assinatura esta ativa (antes mostrava creditos de plano cancelado e o gerador pedia plano)
  const planoAtivoMenu = profile?.subscription_status === 'active' || profile?.subscription_status === 'trialing'
  const videosLimit = planoAtivoMenu && plan?.is_unlimited ? 999 : ((planoAtivoMenu ? (plan?.credits_videos || 0) : 0) + videosExtra)
  const ebooksLimit = planoAtivoMenu && plan?.is_unlimited ? 999 : ((planoAtivoMenu ? (plan?.credits_ebooks || 0) : 0) + (profile?.credits_ebooks_extra || 0))
  const creditPct = plan?.is_unlimited ? 50 : (videosLimit ? Math.round((videosUsed / videosLimit) * 100) : 0)
  const [mobileOpen, setMobileOpen] = useState(false)
  // Menu "Notificacoes" (agrupa os envios). Abre/fecha com a setinha.
  const NOTIF_ITENS = [
    { href: '/dashboard/admin/notificacoes', icon: 'ti-bell-ringing', label: 'Envio de notificação' },
    { href: '/dashboard/admin/emails', icon: 'ti-mail', label: 'Envio de e-mail' },
    { href: '/dashboard/admin/sms', icon: 'ti-message', label: 'Envio de SMS' },
  ]
  const noGrupoNotif = NOTIF_ITENS.some(function(i) { return pathname === i.href || (pathname || '').indexOf(i.href + '/') === 0 })
  const [notifAberto, setNotifAberto] = useState(false)
  useEffect(function() { if (noGrupoNotif) setNotifAberto(true) }, [noGrupoNotif])
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  // Bolinha de notificacao do menu "Indique e ganhe": some depois da primeira visita
  const [indiqueSeen, setIndiqueSeen] = useState(true)

  useEffect(function() {
    try {
      setIndiqueSeen(localStorage.getItem('mcpia_indique_seen') === '1')
    } catch (e) {}
  }, [])

  useEffect(function() {
    if (pathname === '/dashboard/indique') {
      setIndiqueSeen(true)
      try { localStorage.setItem('mcpia_indique_seen', '1') } catch (e) {}
    }
  }, [pathname])

  useEffect(function() {
    try {
      const saved = localStorage.getItem('mcpia_theme')
      if (saved === 'dark' || saved === 'light') {
        setTheme(saved)
        document.documentElement.setAttribute('data-theme', saved)
      }
    } catch (e) {}
  }, [])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try {
      localStorage.setItem('mcpia_theme', next)
      document.documentElement.setAttribute('data-theme', next)
    } catch (e) {}
  }

  // Foto de perfil: o aluno toca no circulo, escolhe uma imagem e ela e reduzida (256x256) antes de enviar
  const [fotoUrl, setFotoUrl] = useState<string>(profile?.avatar_url || '')
  const [fotoBusy, setFotoBusy] = useState(false)
  const [fotoErro, setFotoErro] = useState('')
  const fotoInput = useRef<HTMLInputElement>(null)

  const [fotoArquivo, setFotoArquivo] = useState<File | null>(null)

  // Saudacao do cartao do topo do menu (calculada no navegador, no horario de quem esta usando)
  const [saudacao, setSaudacao] = useState('Olá')
  useEffect(function() {
    const h = new Date().getHours()
    setSaudacao(h >= 18 ? 'Boa noite' : h >= 12 ? 'Boa tarde' : 'Bom dia')
  }, [])
  const nomeCurto = ((profile?.full_name || '').split(' ')[0] || '').toLowerCase()
  const ehMulher = nomeCurto.length > 3 && ['a', 'e', 'i', 'y'].some(function(end) { return nomeCurto.endsWith(end) })

  function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    setFotoErro('')
    if (!file.type.startsWith('image/')) { setFotoErro('Escolha uma imagem.'); return }
    setFotoArquivo(file)
  }

  async function salvarFoto(blob: Blob) {
    if (!user?.id) return
    setFotoBusy(true); setFotoErro('')
    try {
      const caminho = user.id + '/foto.jpg'
      const up = await supabase.storage.from('avatars').upload(caminho, blob, { contentType: 'image/jpeg', upsert: true })
      if (up.error) throw up.error
      const pub = supabase.storage.from('avatars').getPublicUrl(caminho).data.publicUrl + '?v=' + Date.now()
      const upd = await supabase.from('profiles').update({ avatar_url: pub }).eq('id', user.id)
      if (upd.error) throw upd.error
      setFotoUrl(pub)
      setFotoArquivo(null)
      try { window.dispatchEvent(new CustomEvent('mcpia-foto-atualizada', { detail: pub })) } catch (e) {}
    } catch (err: any) {
      console.error('[foto de perfil]', err)
      setFotoErro('Não consegui salvar a foto. Tente de novo.')
      setFotoArquivo(null)
    }
    setFotoBusy(false)
  }

  // O botao da foto na barra de cima abre o mesmo seletor
  useEffect(function() {
    function abrir() { if (fotoInput.current) fotoInput.current.click() }
    window.addEventListener('mcpia-trocar-foto', abrir)
    return function() { window.removeEventListener('mcpia-trocar-foto', abrir) }
  }, [])

  async function logout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  // Nos primeiros 7 dias depois do cadastro: Site fica "Em atualizacao" e Planos fica oculto (admin sempre ve)
  const HIDDEN_DAYS = 7
  const HIDDEN_NEW_USER = ['/dashboard/planos']
  const createdAt = profile?.created_at ? new Date(profile.created_at).getTime() : 0
  // Menus ocultos para todos (inclusive admin). Para voltar, remova o item daqui.
  const HIDDEN_FOR_ALL = ['/dashboard/indique']
  // Menus ocultos para todos, menos o admin (em teste). Gerenciador de Anuncios liberado para os alunos.
  const HIDDEN_NON_ADMIN: string[] = []
  // Menus escondidos SO para o Breno (admin), por ordem dele, ate ele pedir para voltar. Para voltar: deixe a lista vazia []. Os alunos nao sao afetados.
  const HIDDEN_ADMIN_ONLY: string[] = []
  const isNewUser = !isAdmin && createdAt > 0 && (Date.now() - createdAt) < HIDDEN_DAYS * 24 * 60 * 60 * 1000
  // Nos 7 primeiros dias, quem ainda nao tem plano nao ve nada sobre planos/creditos
  const hasActivePlan = profile?.subscription_status === 'active' || profile?.subscription_status === 'trialing'
  // Admin (Breno) apresentando a plataforma ao vivo na Black (24/11/2026): esconde Planos e Creditos na conta dele. Volta ao normal sozinho as 23h30.
  const ESCONDER_PLANOS_ADMIN = Date.now() < Date.parse('2026-11-25T02:30:00Z') // volta sozinho as 23h30 (Brasilia) de 24/11
  const novoSemPlano = isNewUser && !hasActivePlan
  const hidePlans = (isNewUser && !hasActivePlan) || (!!isAdmin && ESCONDER_PLANOS_ADMIN)

  // Gerenciador de Anuncios: liberado para quem tem plano; sem plano so aparece depois de 7 dias (e pede para assinar); admin e conta do revisor da Meta sempre abrem
  const statusAnu = statusAnuncios(!!isAdmin, profile?.email || user?.email, profile?.created_at, profile?.subscription_status, plan?.name)
  const verAnuncios = ANUNCIOS_MENU_VISIVEL_PARA_TODOS || statusAnu !== 'oculto'
  // Menu visivel para todos. Plano ativo abre; sem plano (7+ dias) abre e mostra o aviso para assinar; nos 7 primeiros dias sem plano o clique nao faz nada
  const anunciosSemClique = statusAnu === 'oculto'
  // Produtos Sazonais: oculto para todos por enquanto (so o admin). Regras de liberacao em lib/acessoSazonais.ts
  const verSazonais = podeVerSazonais(!!isAdmin, profile?.created_at, profile?.subscription_status, plan?.name)

  const firstName = (profile?.full_name || '').split(' ')[0] || 'Usuario'
  const videosRestantes = Math.max(0, videosLimit - videosUsed)

  const semPlano7 = bloqueadoSemPlano(profile)
  // Cadeado no menu Vendendo no Automatico enquanto o aluno nao concluir o Passo 1 e o Passo 2 (estado guardado pela tela da trava)
  const [passosPendentes, setPassosPendentes] = useState(false)
  useEffect(function() {
    function ler() { try { const v = JSON.parse(sessionStorage.getItem('jornada_passos_v1') || 'null'); setPassosPendentes(!!v && v.liberado === false) } catch (e) { /* sem storage */ } }
    ler()
    window.addEventListener('jornada-passos', ler)
    // Uma vez por sessao confere no servidor (assim o cadeado aparece mesmo antes de abrir o menu)
    try { if (!sessionStorage.getItem('jornada_passos_v1')) fetch('/api/jornada/passos', { cache: 'no-store' }).then(function(r) { return r.ok ? r.json() : null }).then(function(j) { if (j && typeof j.liberado === 'boolean') { sessionStorage.setItem('jornada_passos_v1', JSON.stringify(j)); ler() } }).catch(function() {}) } catch (e) { /* sem storage */ }
    return function() { window.removeEventListener('jornada-passos', ler) }
  }, [])
  const navItemsBase = [
    // Aula inicial "Entendendo Tudo Agora" (lib/acessoComeceAqui.ts): liberada para todos em 18/12/2026, primeiro menu (ordem do Breno)
    ...(podeVerComeceAqui(!!isAdmin) ? [{ href: '/dashboard/comece-aqui', icon: 'ti-player-play', label: 'Comece aqui', locked: false }] : []),
    { href: '/dashboard', icon: 'ti-home', label: 'Painel do Aluno', locked: false },
    // Suporte: atendimento da equipe pelo WhatsApp (horario + botao). O chat com o Junior fica so no icone roxo do cantinho; a tela /dashboard/chat continua existindo, so oculta do menu.
    { href: '/dashboard/suporte', icon: 'ti-brand-whatsapp', label: 'Suporte', locked: false },
    // Menu por passos (pedido do Breno em 05/12/2026): Passo 1, 2, 3 e Seu produto
    { href: '/dashboard/plataformas', icon: 'ti-building-store', label: 'Plataformas', locked: false, secao: 'Passo 1 · Plataformas e produtos' },
    { href: '/dashboard/produtos', icon: 'ti-flame', label: 'Produtos em Alta', locked: false, secao: 'Passo 1 · Plataformas e produtos' },
    { href: '/dashboard/criativos-manuais', icon: 'ti-video', label: 'Criativos Manuais', locked: false, secao: 'Passo 2 · Crie seus criativos' },
    { href: '/dashboard/biblioteca-criativos', icon: 'ti-bulb', label: 'Biblioteca de Criativos', locked: false, secao: 'Passo 2 · Crie seus criativos' },
    { href: '/dashboard/criativo', icon: 'ti-sparkles', label: 'IA que gera Criativos', locked: novoSemPlano && videosUsed >= 2 + videosExtra, lockStatus: 'Em atualizacao', secao: 'Passo 2 · Crie seus criativos' },
    { href: '/dashboard/vendas', icon: 'ti-rocket', label: 'Vendendo no Automatico', locked: false, cadeadoPassos: passosPendentes, secao: 'Passo 3 · Ative e venda' },
    { href: '/dashboard/anuncios', icon: 'ti-cash', label: 'Gerenciando seus anúncios', locked: anunciosSemClique, lockStatus: 'Em atualizacao', lockHint: statusAnu === 'plano', secao: 'Passo 3 · Ative e venda' },
    { href: '/dashboard/ebook', icon: 'ti-book-2', label: 'IA que gera Ebook', locked: false, secao: 'Venda o seu próprio produto' },
    { href: '/dashboard/paginas', icon: 'ti-layout', label: 'IA que gera Site', locked: novoSemPlano, lockStatus: 'Em atualizacao', secao: 'Venda o seu próprio produto' },
    { href: '/dashboard/criativo', icon: 'ti-sparkles', label: 'IA que gera Criativos', locked: novoSemPlano && videosUsed >= 2 + videosExtra, lockStatus: 'Em atualizacao', secao: 'Venda o seu próprio produto' },
    { href: '/dashboard/estrutura-express', icon: 'ti-bolt', label: 'Estrutura Express', locked: false, secao: 'Venda o seu próprio produto' },
    { href: '/dashboard/aulas', icon: 'ti-device-tv', label: 'Aulas ao Vivo', locked: false, secao: '-' },
    { href: '/dashboard/planos', icon: 'ti-credit-card', label: 'Planos', locked: false, secao: '-' },
    ...((isAdmin || profile?.is_support) ? [{ href: '/dashboard/atendimento', icon: 'ti-brand-whatsapp', label: 'Atendimento WhatsApp', locked: false, badge: 'NOVO', tone: 'green' }] : []),
    ...(isAdmin ? [{ href: '/dashboard/admin', icon: 'ti-shield', label: 'Admin', locked: false }] : []),
    ...(isAdmin ? [{ href: '/dashboard/admin/conversas', icon: 'ti-message-2', label: 'Conversas (Junior)', locked: false }] : []),
    ...(isAdmin ? [{ href: '/dashboard/admin/ranking', icon: 'ti-trophy', label: 'Ranking (conferência)', locked: false }] : []),
  ]
  // Sem plano depois dos 7 dias: menus fechados mostram o cadeado e levam para Planos
  const navItems = semPlano7 ? navItemsBase.map(function(it: any) {
    if (menuAbertoSemPlano(it.href)) return it
    return { ...it, href: '/dashboard/planos', locked: false, lockHint: true, fechado: true }
  }) : navItemsBase

  return (
    <>
      {/* Guia "Clique aqui": leva quem ainda nao abriu o Comece aqui para a aula principal */}
      <GuiaComeceAqui
        ativo={!!user && podeVerComeceAqui(!!isAdmin) && mostraGuiaComeceAqui(!!isAdmin, profile?.created_at) && pathname !== '/dashboard/comece-aqui'}
        onAbrirMenu={function() { setMobileOpen(true) }}
        onIr={function() { setMobileOpen(false); router.push('/dashboard/comece-aqui') }}
      />
      {pathname !== '/dashboard/chat' && <button className={styles.mobileToggle} data-guia="menu" onClick={function() { setMobileOpen(!mobileOpen) }} aria-label="Menu">
        <i className={mobileOpen ? 'ti ti-x' : 'ti ti-menu-2'} />
        {!mobileOpen && naoLidasSuporte > 0 && <span style={{ position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999, background: '#ef4444', color: '#fff', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 2px #fff', boxSizing: 'border-box' }}>{naoLidasSuporte}</span>}
      </button>}

      {mobileOpen && <div className={styles.overlay} onClick={function() { setMobileOpen(false) }} />}

      <aside className={styles.sidebar + (mobileOpen ? ' ' + styles.mobileVisible : '')}>

        {/* Logo */}
        <div className={styles.logo}>
          <img src="/logo.png" alt="Cristao Prospero" className={styles.logoIcon} style={{ width: '100%', maxWidth: 90, height: 'auto', display: 'block', marginBottom: 4, borderRadius: 8 }} />
          <div className={styles.logoTop}>Plataforma do</div>
          <div className={styles.logoBottom}>Cristão Próspero</div>
          <div className={styles.logoUser}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <button type="button" onClick={function() { if (fotoInput.current) fotoInput.current.click() }} title="Trocar foto de perfil" aria-label="Trocar foto de perfil"
                style={{ position: 'relative', border: 0, padding: 0, background: 'none', cursor: 'pointer', flexShrink: 0, width: 44, height: 44, borderRadius: '50%', overflow: 'visible' }}>
                {fotoUrl ? (
                  <img src={fotoUrl} alt="Foto de perfil" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
                ) : (
                  <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'linear-gradient(135deg, #f97316, #ea580c)', color: '#fff', fontWeight: 800, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{(firstName || user?.email || '?').charAt(0).toUpperCase()}</div>
                )}
                <span style={{ position: 'absolute', right: -3, bottom: -3, width: 20, height: 20, borderRadius: '50%', background: '#7c5cfc', border: '2px solid var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,.25)' }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                </span>
              </button>
              <div style={{ minWidth: 0, lineHeight: 1.25 }}>
                <div style={{ fontSize: 11.5, color: 'var(--muted2)', whiteSpace: 'nowrap' }}>{saudacao} {ehMulher ? '👩' : '👋'}</div>
                <div className={styles.logoUserName} title={profile?.full_name || ''} style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>{(profile?.full_name || '').trim() || firstName}</div>
              </div>
            </div>
            {(profile?.email || user?.email) && <div className={styles.logoUserEmail} title={profile?.email || user?.email}>{profile?.email || user?.email}</div>}
            <div className={styles.logoUserCredits} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {!hidePlans && <span>{planoAtivoMenu && plan?.is_unlimited ? '∞' : videosRestantes} Créditos</span>}
              <button
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
                style={{
                  width: 20, height: 20, borderRadius: '50%', border: '1px solid var(--border2)',
                  background: 'var(--surface2)', color: 'var(--muted2)', display: 'inline-flex',
                  alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 11,
                  flexShrink: 0, padding: 0, lineHeight: 1,
                }}
              >
                <i className={'ti ' + (theme === 'dark' ? 'ti-sun' : 'ti-moon')} />
              </button>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className={styles.nav}>
          {navItems.filter(function(item) { return HIDDEN_FOR_ALL.indexOf(item.href) === -1 && !(item.href === '/dashboard/anuncios' && !verAnuncios) && !(item.href === '/dashboard/sazonais' && !verSazonais) &&!(!isAdmin && HIDDEN_NON_ADMIN.indexOf(item.href) !== -1) && !(hidePlans && HIDDEN_NEW_USER.indexOf(item.href) !== -1) && !(isAdmin && HIDDEN_ADMIN_ONLY.indexOf(item.href) !== -1) }).reduce(function(acc: any[], item: any) {
            // Titulo da secao (Passo 1, 2, 3, Seu produto) antes do primeiro item de cada uma
            const sec = item.secao || ''
            const ant = acc.length ? (acc[acc.length - 1].secao || '') : ''
            if (sec && sec !== ant) acc.push({ cabecalho: sec, secao: sec, label: 'sec:' + sec })
            acc.push(item)
            return acc
          }, []).map(function(item: any) {
            if (item.cabecalho) return item.cabecalho === '-'
              ? <div key={item.label} style={{ height: 1, background: 'var(--border)', margin: '10px 10px' }} />
              : <div key={item.label} style={{ fontSize: 10.5, color: 'var(--muted2)', fontWeight: 500, margin: '22px 12px 4px', lineHeight: 1.3 }}>{item.cabecalho}</div>
            if (item.locked) {
              const status = (item as any).lockStatus || 'Em breve'
              return (
                <div key={item.label + (item.secao || "")} className={styles.navItemLocked} title={item.label + ' — ' + status}>
                  <i className={'ti ' + item.icon} />
                  <span>{item.label}</span>
                  <span className={styles.lockBadge}><i className="ti ti-lock" /> {status}</span>
                </div>
              )
            }
            if ((item as any).semClique) {
              return (
                <div key={item.label + (item.secao || "")} className={styles.navItem} style={{ cursor: 'default' }}>
                  <i className={'ti ' + item.icon} />
                  {item.label}
                </div>
              )
            }
            if ((item as any).highlight) {
              return (
                <Link
                  key={item.label + (item.secao || "")}
                  href={item.href}
                  prefetch={false} onMouseEnter={function() { antecipar(item.href) }} onTouchStart={function() { antecipar(item.href) }}
                  onClick={function() { setMobileOpen(false) }}
                  className={styles.navItem + ' ' + styles.navItemPromo + (pathname === item.href && !(item as any).fechado ? ' ' + styles.active : '')}
                  title="Indique a plataforma e ganhe R$ 60 no Pix"
                >
                  <span className={styles.promoIconWrap}>
                    <i className={'ti ' + item.icon} />
                    {!indiqueSeen && <span className={styles.notifDot} aria-label="Novidade" />}
                  </span>
                  <span className={styles.promoText}>{item.label}</span>
                  <span className={styles.promoPill}>R$ 60</span>
                </Link>
              )
            }
            return (
              <Link
                key={item.label + (item.secao || "")}
                href={item.href}
                prefetch={false} onMouseEnter={function() { antecipar(item.href) }} onTouchStart={function() { antecipar(item.href) }}
                onClick={function() { setMobileOpen(false) }}
                data-guia={item.href === '/dashboard/comece-aqui' ? 'comece' : undefined}
                className={styles.navItem + (pathname === item.href && !(item as any).fechado ? ' ' + styles.active : '')}
                style={(item as any).badge ? ((item as any).tone === 'whatsapp' ? { background: 'linear-gradient(135deg,#25d366,#128c7e)', color: '#fff', fontWeight: 700, boxShadow: '0 4px 14px rgba(37,211,102,0.35)' } : (item as any).tone === 'green' ? { background: 'linear-gradient(135deg,#22c55e,#16a34a)', color: '#fff', fontWeight: 700, boxShadow: '0 4px 14px rgba(22,163,74,0.35)' } : (item as any).tone === 'blue' ? { background: 'linear-gradient(135deg,#3b82f6,#2563eb)', color: '#fff', fontWeight: 700, boxShadow: '0 4px 14px rgba(37,99,235,0.35)' } : { background: 'linear-gradient(135deg,#f59e0b,#f97316)', color: '#fff', fontWeight: 700, boxShadow: '0 4px 14px rgba(249,115,22,0.35)' }) : undefined}
              >
                <i className={'ti ' + item.icon} />
                {item.label}
                {(item as any).cadeadoPassos && <i className="ti ti-lock" title="Conclua o Passo 1 e o Passo 2" style={{ marginLeft: 'auto', width: 'auto', fontSize: 14, opacity: 0.6 }} />}
                {(item as any).lockHint && <i className="ti ti-lock" title="Exige plano" style={{ marginLeft: 'auto', width: 'auto', fontSize: 14, opacity: 0.6 }} />}
                {item.href === '/dashboard/chat' && naoLidasSuporte > 0 && <span aria-label={naoLidasSuporte + ' mensagem(ns) nao lida(s)'} style={{ marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px', borderRadius: 999, background: '#ef4444', color: '#fff', fontSize: 11.5, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 2px #fff', boxSizing: 'border-box' }}>{naoLidasSuporte > 99 ? '99+' : naoLidasSuporte}</span>}
                {(item as any).badge && !(item.href === '/dashboard/chat' && naoLidasSuporte > 0) && <span style={{ marginLeft: (item as any).lockHint ? 6 : 'auto', background: '#fff', color: (item as any).tone === 'whatsapp' ? '#128c7e' : (item as any).tone === 'green' ? '#15803d' : (item as any).tone === 'blue' ? '#1d4ed8' : '#ea580c', fontSize: 9.5, fontWeight: 800, letterSpacing: 0.4, borderRadius: 999, padding: '2px 7px' }}>{(item as any).badge}</span>}
              </Link>
            )
          })}

          {isAdmin && (
            <div>
              <button
                type="button"
                onClick={function() { setNotifAberto(!notifAberto) }}
                aria-expanded={notifAberto}
                className={styles.navItem + (noGrupoNotif && !notifAberto ? ' ' + styles.active : '')}
                style={{ width: '100%', background: 'transparent', border: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit' }}
              >
                <i className="ti ti-bell" />
                Notificações
                <i className={'ti ' + (notifAberto ? 'ti-chevron-up' : 'ti-chevron-down')} style={{ marginLeft: 'auto', width: 'auto', fontSize: 15 }} />
              </button>
              {notifAberto && (
                <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 14, paddingLeft: 8, borderLeft: '1px solid var(--border2)' }}>
                  {NOTIF_ITENS.map(function(i) {
                    return (
                      <Link key={i.href} href={i.href} prefetch={false} onClick={function() { setMobileOpen(false) }} className={styles.navItem + (pathname === i.href ? ' ' + styles.active : '')} style={{ fontSize: 13.5 }}>
                        <i className={'ti ' + i.icon} />
                        {i.label}
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Bottom */}
        <div className={styles.bottom}>
          <div className={styles.userRow}>
            <input ref={fotoInput} type="file" accept="image/*" onChange={escolherFoto} style={{ display: 'none' }} />
            {fotoArquivo && <FotoPerfilModal arquivo={fotoArquivo} salvando={fotoBusy} onCancelar={function() { if (!fotoBusy) setFotoArquivo(null) }} onSalvar={salvarFoto} />}
            <button type="button" onClick={function() { if (fotoInput.current) fotoInput.current.click() }} title="Trocar foto de perfil" aria-label="Trocar foto de perfil"
              style={{ position: 'relative', border: 0, padding: 0, background: 'none', cursor: 'pointer', flexShrink: 0, width: 32, height: 32 }}>
              {fotoUrl ? (
                <img src={fotoUrl} alt="Foto de perfil" style={{ width: 32, height: 32, borderRadius: 10, objectFit: 'cover', display: 'block', opacity: fotoBusy ? 0.5 : 1 }} />
              ) : (
                <div className={styles.userAvatar} style={{ opacity: fotoBusy ? 0.5 : 1 }}>{user?.email?.[0].toUpperCase()}</div>
              )}
              <span style={{ position: 'absolute', right: -4, bottom: -4, width: 15, height: 15, borderRadius: '50%', background: 'var(--surface)', border: '1px solid var(--border2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, lineHeight: 1 }}>{fotoBusy ? '…' : '📷'}</span>
            </button>
            <div className={styles.userInfo}>
              <div className={styles.userName}>{profile?.full_name || 'Usuario'}</div>
              {fotoErro && <div style={{ fontSize: 10.5, color: '#dc2626', lineHeight: 1.2 }}>{fotoErro}</div>}
              {!hidePlans && <div className={styles.userPlan}>{plan?.name || 'Starter'}</div>}
              {!hidePlans && <div className={styles.userCredits}>{planoAtivoMenu && plan?.is_unlimited ? '∞' : videosRestantes} Créditos</div>}
            </div>
            <button className={styles.logoutBtn} onClick={logout} title="Sair">
              <i className="ti ti-logout" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
