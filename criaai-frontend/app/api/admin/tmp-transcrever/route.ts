import { NextRequest, NextResponse } from 'next/server'
import { adminClient } from '@/lib/whatsapp'

// ROTA TEMPORARIA (apagar depois): baixa um video do Vimeo, transcreve o audio (Whisper) e guarda o resultado em wa_settings.
// Protegida por um token guardado em wa_settings (chave tmp_transcrever_token).
export const dynamic = 'force-dynamic'
export const maxDuration = 120

export async function GET(req: NextRequest) {
  const admin = adminClient()
  const id = (req.nextUrl.searchParams.get('id') || '').replace(/\D/g, '')
  const token = req.nextUrl.searchParams.get('token') || ''
  const t = await admin.from('wa_settings').select('value').eq('key', 'tmp_transcrever_token').maybeSingle()
  const esperado = t.data ? String((t.data as any).value && (t.data as any).value.t || '') : ''
  if (!esperado || token !== esperado) return NextResponse.json({ erro: 'nao autorizado' }, { status: 401 })
  if (!id) return NextResponse.json({ erro: 'sem id' }, { status: 400 })
  const passos: string[] = []
  try {
    const cfgR = await fetch('https://player.vimeo.com/video/' + id + '/config', { headers: { Referer: 'https://www.mcpia.site/', 'User-Agent': 'Mozilla/5.0' } })
    passos.push('config ' + cfgR.status)
    if (!cfgR.ok) return NextResponse.json({ erro: 'config falhou', passos })
    const cfg: any = await cfgR.json()
    const prog: any[] = (cfg && cfg.request && cfg.request.files && cfg.request.files.progressive) || []
    const meta = { titulo: cfg.video && cfg.video.title, duracao: cfg.video && cfg.video.duration, largura: cfg.video && cfg.video.width, altura: cfg.video && cfg.video.height, thumb: cfg.video && cfg.video.thumbs && (cfg.video.thumbs.base || cfg.video.thumbs['640']) }
    passos.push('progressive ' + prog.length)
    if (!prog.length) return NextResponse.json({ erro: 'sem mp4 progressivo', meta, passos, temHls: !!(cfg.request && cfg.request.files && cfg.request.files.hls) })
    prog.sort(function(a, b) { return (a.height || 0) - (b.height || 0) })
    let arq: ArrayBuffer | null = null
    for (const p of prog) {
      const r = await fetch(p.url)
      if (!r.ok) { passos.push('download ' + (p.height || '?') + ' ' + r.status); continue }
      const buf = await r.arrayBuffer()
      passos.push('baixou ' + (p.height || '?') + 'p ' + buf.byteLength + 'B')
      if (buf.byteLength <= 24 * 1024 * 1024) { arq = buf; break }
    }
    if (!arq) return NextResponse.json({ erro: 'video grande demais', meta, passos })
    const fd = new FormData()
    fd.append('file', new Blob([arq], { type: 'video/mp4' }), 'v.mp4')
    fd.append('model', 'whisper-1')
    fd.append('language', 'pt')
    fd.append('response_format', 'verbose_json')
    const w = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY }, body: fd })
    passos.push('whisper ' + w.status)
    const j: any = await w.json().catch(function() { return {} })
    if (!w.ok) return NextResponse.json({ erro: 'whisper falhou', detalhe: j && j.error && j.error.message, meta, passos })
    const segs = (j.segments || []).map(function(s: any) { return { ini: Math.round(s.start * 10) / 10, fim: Math.round(s.end * 10) / 10, texto: String(s.text || '').trim() } })
    const valor = { id, meta, texto: j.text, duracao_audio: j.duration, segmentos: segs }
    await admin.from('wa_settings').upsert({ key: 'tmp_transcricao_' + id, value: valor, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    return NextResponse.json({ ok: true, passos, meta, chars: String(j.text || '').length })
  } catch (e: any) {
    return NextResponse.json({ erro: String(e && e.message || e), passos })
  }
}
