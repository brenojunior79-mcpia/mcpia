import { NextRequest, NextResponse } from 'next/server'
import { usuarioCriativo, msgBloqueioCriativo } from '@/lib/criativoAuth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Baixa o arquivo de um video do Vecteezy pelo nosso servidor (o download usa a cota do plano, por isso so acontece
// quando a pessoa monta o criativo) e entrega para o editor do navegador.
const BASE = (process.env.VECTEEZY_API_BASE || 'https://api.vecteezy.com').replace(/\/$/, '')
//
// Para nao estourar a memoria do servidor com video pesado, o navegador pede so o endereco (?modo=link&id=...)
// e baixa o arquivo direto do Vecteezy. Se o navegador nao conseguir (bloqueio do site), usa ?link=... e o
// servidor repassa o arquivo daquele endereco, sem gastar outro download da cota.
function enderecoPermitido(link: string): URL | null {
  try {
    const alvo = new URL(link)
    if (alvo.protocol !== 'https:') return null
    if (!/(^|\.)vecteezy\.com$|(^|\.)amazonaws\.com$|(^|\.)cloudfront\.net$/.test(alvo.hostname)) return null
    return alvo
  } catch (e) { return null }
}

async function repassar(alvo: URL, id: string) {
  const f = await fetch(alvo.toString())
  if (!f.ok || !f.body) return NextResponse.json({ error: 'Nao foi possivel baixar o video.' }, { status: 502 })
  console.log('[vecteezy/arquivo] repasse id=' + id + ' tipo=' + (f.headers.get('content-type') || '?') + ' mb=' + (Number(f.headers.get('content-length') || 0) / 1048576).toFixed(1))
  return new NextResponse(f.body as any, { status: 200, headers: { 'Content-Type': f.headers.get('content-type') || 'video/mp4', 'Cache-Control': 'private, max-age=3600' } })
}

export async function GET(req: NextRequest) {
  const u = await usuarioCriativo()
  if (!u) return NextResponse.json({ error: await msgBloqueioCriativo() }, { status: 403 })
  const chave = process.env.VECTEEZY_API_KEY
  const conta = process.env.VECTEEZY_ACCOUNT_ID
  if (!chave || !conta) return NextResponse.json({ error: 'A chave do Vecteezy ainda nao foi configurada.' }, { status: 503 })
  const linkPronto = String(req.nextUrl.searchParams.get('link') || '')
  if (linkPronto) {
    const alvo = enderecoPermitido(linkPronto)
    if (!alvo) return NextResponse.json({ error: 'Endereco nao permitido.' }, { status: 400 })
    try { return await repassar(alvo, '-') } catch (e) { return NextResponse.json({ error: 'Nao foi possivel baixar o video.' }, { status: 502 }) }
  }
  const soLink = req.nextUrl.searchParams.get('modo') === 'link'
  const id = String(req.nextUrl.searchParams.get('id') || '').replace(/\D/g, '')
  if (!id) return NextResponse.json({ error: 'Video invalido.' }, { status: 400 })

  // Diagnostico (so admin): ?debug=1&id=123 mostra como o Vecteezy responde ao pedido de download (conta 1 download da cota)
  if (u.admin && req.nextUrl.searchParams.get('debug')) {
    try {
      const extra = String(req.nextUrl.searchParams.get('extra') || '').replace(/[^a-zA-Z0-9_=&.\-]/g, '').slice(0, 120)
      const dr = await fetch(BASE + '/v2/' + encodeURIComponent(conta) + '/resources/' + id + '/download' + (extra ? '?' + extra : ''), { headers: { Authorization: 'Bearer ' + chave, Accept: 'application/json' }, redirect: 'manual' })
      const tipo = dr.headers.get('content-type') || ''
      const corpo = /video\//.test(tipo) ? '(arquivo de video)' : (await dr.text()).slice(0, 3000)
      return NextResponse.json({ status: dr.status, tipo, local: dr.headers.get('location') || '', corpo })
    } catch (e: any) { return NextResponse.json({ erro: String(e?.message || e) }) }
  }

  try {
    const cab = { Authorization: 'Bearer ' + chave, Accept: 'application/json' }
    const r = await fetch(BASE + '/v2/' + encodeURIComponent(conta) + '/resources/' + id + '/download', { headers: cab })
    if (!r.ok) return NextResponse.json({ error: 'O Vecteezy não liberou o download deste vídeo (' + r.status + ').' }, { status: 502 })
    const tipo = r.headers.get('content-type') || ''
    if (/video\//.test(tipo) && r.body) {
      return new NextResponse(r.body as any, { status: 200, headers: { 'Content-Type': tipo, 'Cache-Control': 'private, max-age=3600' } })
    }
    const j: any = await r.json()
    const link = j.url || j.download_url || j.link || (j.data && (j.data.url || j.data.download_url)) || (j.resource && j.resource.download_url)
    if (!link) return NextResponse.json({ error: 'O Vecteezy não devolveu o endereço do vídeo.' }, { status: 502 })
    const alvo = enderecoPermitido(String(link))
    if (!alvo) return NextResponse.json({ error: 'Endereco nao permitido.' }, { status: 400 })
    if (soLink) return NextResponse.json({ url: alvo.toString() }, { headers: { 'Cache-Control': 'no-store' } })
    return await repassar(alvo, id)
  } catch (e) {
    return NextResponse.json({ error: 'Nao foi possivel baixar o video.' }, { status: 502 })
  }
}
