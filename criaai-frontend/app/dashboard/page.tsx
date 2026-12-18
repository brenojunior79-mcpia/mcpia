'use client'
import RankingCard from '@/components/RankingCard'
import JornadaMapa from '@/components/JornadaMapa'
import ComissoesHoje from '@/components/ComissoesHoje'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-browser'
import Link from 'next/link'

const animations = `
@keyframes spin { from { transform: rotate(0) } to { transform: rotate(360deg) } }
@keyframes fadeUp { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: translateY(0) } }
@keyframes fadeDown { from { opacity: 0; transform: translateY(-16px) } to { opacity: 1; transform: translateY(0) } }
@keyframes float { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-18px) } }
@keyframes pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(124,92,252,0.3) } 50% { box-shadow: 0 0 0 10px rgba(124,92,252,0) } }
.anim-fadeUp { animation: fadeUp 0.5s ease both; }
.anim-fadeUp-1 { animation: fadeUp 0.5s ease both 0.1s; }
.anim-fadeUp-2 { animation: fadeUp 0.5s ease both 0.2s; }
.anim-fadeUp-3 { animation: fadeUp 0.5s ease both 0.3s; }
.anim-fadeUp-4 { animation: fadeUp 0.5s ease both 0.4s; }
.anim-fadeDown { animation: fadeDown 0.5s ease both; }
.card-hover { transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s; }
.card-hover:hover { transform: translateY(-3px); box-shadow: 0 12px 32px rgba(0,0,0,0.3); border-color: rgba(124,92,252,0.3) !important; }
.shortcut-hover { transition: transform 0.2s, box-shadow 0.2s, background 0.2s; }
.shortcut-hover:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.2); }
.result-card { transition: transform 0.25s, box-shadow 0.25s; }
.result-card:hover { transform: translateY(-4px) scale(1.01); box-shadow: 0 16px 36px rgba(0,0,0,0.2); }
.link-btn { transition: transform 0.2s, box-shadow 0.2s; }
.link-btn:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(0,0,0,0.18); }
.news-card { transition: transform 0.25s, box-shadow 0.25s; }
.news-card:hover { transform: translateY(-4px); box-shadow: 0 16px 36px rgba(0,0,0,0.18); }
@keyframes newsBorder { 0% { background-position: 0% 50% } 100% { background-position: 200% 50% } }
@keyframes newsShine { 0% { transform: translateX(-120%) skewX(-18deg) } 60%, 100% { transform: translateX(260%) skewX(-18deg) } }
@keyframes newsFloatA { 0%, 100% { transform: translateY(0) rotate(-5deg) } 50% { transform: translateY(-9px) rotate(-3deg) } }
@keyframes newsFloatB { 0%, 100% { transform: translateY(-6px) rotate(5deg) } 50% { transform: translateY(5px) rotate(3deg) } }
@keyframes newsPop { 0%, 100% { transform: scale(1) } 50% { transform: scale(1.12) } }
@keyframes newsRing { 0% { transform: scale(0.8); opacity: 0.7 } 100% { transform: scale(1.7); opacity: 0 } }
.step-line { position: absolute; top: 28px; left: calc(50% + 28px); width: calc(100% - 56px); height: 2px; background: linear-gradient(90deg, rgba(124,92,252,0.5), rgba(124,92,252,0.1)); }
`



export default function DashboardPage() {
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(function() {
    async function load() {
      // getSession le o login guardado no aparelho (sem ir ao servidor); o painel ja confirmou o login no servidor
      const sessao = await supabase.auth.getSession()
      const user = sessao.data.session ? sessao.data.session.user : null
      if (!user) return

      const profileResult = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .single()

      if (profileResult.data) setProfile(profileResult.data)
      setLoading(false)
    }
    load()
  }, [])

  // A tela abre na hora: os cards (comissoes, jornada, ranking) ja comecam a carregar junto, sem esperar o nome
  const firstName = (profile?.full_name || '').split(' ')[0] || (loading ? '' : 'Bem-vindo')

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', position: 'relative', overflow: 'hidden' }}>
      <style>{animations}</style>

      {/* Background animado */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: '-30%', right: '-10%', width: 500, height: 500, background: 'radial-gradient(circle, rgba(124,92,252,0.08) 0%, transparent 70%)', borderRadius: '50%', animation: 'float 8s ease-in-out infinite' }} />
        <div style={{ position: 'absolute', bottom: '-20%', left: '-10%', width: 400, height: 400, background: 'radial-gradient(circle, rgba(124,92,252,0.05) 0%, transparent 70%)', borderRadius: '50%', animation: 'float 10s ease-in-out infinite reverse' }} />
      </div>

      <div style={{ position: 'relative', zIndex: 1, padding: '32px 28px', maxWidth: 900, margin: '0 auto' }}>

        {/* Header */}
        <div className="anim-fadeDown" style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 26, fontFamily: 'Syne, sans-serif', fontWeight: 800, marginBottom: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ animation: 'pulse 2s ease infinite', display: 'inline-block' }}>👋</span>
            Ola{firstName ? ', ' + firstName : ''}!
          </div>
        </div>

        {/* COMISSOES DE HOJE: vendas que o Facebook registrou hoje (ordem do Breno) */}
        <ComissoesHoje />

        {/* MAPA DA JORNADA: 3 passos com mapa ilustrado */}
        <JornadaMapa />


        {/* RANKING DO MES — top 3 com premios no Pix */}
        <RankingCard />


        {/* Resultados recentes de alunos e os cards de grupos/suporte foram para o Comece aqui (ordem do Breno, 18/12/2026) */}



      </div>
    </div>
  )
}
