import { NextRequest, NextResponse } from 'next/server'
import { usuarioCriativo, msgBloqueioCriativo } from '@/lib/criativoAuth'
import { temposDaNarracao } from '@/lib/legendaTempos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 180

// Recebe o audio da narracao e devolve cada palavra com o tempo em que e falada (para as legendas)
export async function POST(req: NextRequest) {
  const u = await usuarioCriativo()
  if (!u) return NextResponse.json({ error: await msgBloqueioCriativo() }, { status: 403 })
  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: 'OpenAI nao configurada.' }, { status: 500 })

  let fd: FormData
  try { fd = await req.formData() } catch (e) { return NextResponse.json({ error: 'Audio nao recebido.' }, { status: 400 }) }
  const arq = fd.get('audio')
  if (!arq || typeof arq === 'string') return NextResponse.json({ error: 'Audio nao recebido.' }, { status: 400 })
  if (arq.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'O audio e grande demais (limite 4 MB).' }, { status: 413 })
  // Texto da narracao (quando a pessoa gerou a voz aqui). Serve de base para a legenda sair COMPLETA.
  const textoNarracao = String(fd.get('dica') || '').slice(0, 3500)

  try {
    const r = await temposDaNarracao(Buffer.from(await arq.arrayBuffer()), textoNarracao)
    if (!r) return NextResponse.json({ error: 'Nao foi possivel criar as legendas agora. Tente de novo.' }, { status: 502 })
    if (!r.palavras.length) return NextResponse.json({ error: 'Nao foi possivel identificar a fala no audio.' }, { status: 422 })
    return NextResponse.json({ palavras: r.palavras, duracao: r.duracao || null })
  } catch (e: any) {
    console.error('[criativo/legendas]', e?.message || e)
    return NextResponse.json({ error: 'Nao foi possivel criar as legendas agora. Tente de novo.' }, { status: 502 })
  }
}
