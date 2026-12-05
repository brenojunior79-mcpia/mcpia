import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { createClient as createAdminClient } from '@supabase/supabase-js'

export const maxDuration = 300
const GAMMA_API_URL = 'https://public-api.gamma.app/v1.0/generations'
const GAMMA_API_KEY = process.env.GAMMA_API_KEY!

const POLL_INTERVAL_MS = 5000
const POLL_TIMEOUT_MS = 300000

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function getGammaLanguage(language: string): string {
  const map: Record<string, string> = {
    'pt-BR': 'pt-br',
    'en-US': 'en',
    'es-ES': 'es',
  }
  return map[language] ?? 'pt-br'
}

async function startGammaGeneration(prompt: string, title: string, targetAudience: string, tone: string, language: string, themeId?: string): Promise<string> {
  const body: any = {
    inputText: prompt,
    textMode: 'generate',
    format: 'document',
    exportAs: 'pdf',
    title: title,
    textOptions: {
      language: getGammaLanguage(language),
      tone: tone || 'professional',
      audience: String(targetAudience || 'general audience').slice(0, 480),
    },
  }
  if (themeId) body.themeId = themeId

  const res = await fetch(GAMMA_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-KEY': GAMMA_API_KEY },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error('Gamma API error: ' + res.status + ' ' + errText)
  }

  const data = await res.json()
  const generationId: string = data.generationId
  if (!generationId) throw new Error('Gamma nao retornou generationId: ' + JSON.stringify(data))
  return generationId
}

async function pollGammaUntilDone(generationId: string): Promise<{ exportUrl: string; gammaUrl: string }> {
  const statusUrl = GAMMA_API_URL + '/' + generationId
  const deadline = Date.now() + POLL_TIMEOUT_MS

  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS)
    const res = await fetch(statusUrl, { headers: { 'X-API-KEY': GAMMA_API_KEY } })
    if (!res.ok) throw new Error('Gamma polling error: ' + res.status)
    const data = await res.json()
    const status: string = data.status ?? ''
    if (status === 'completed') {
      const exportUrl: string = data.exportUrl ?? ''
      const gammaUrl: string = data.gammaUrl ?? ''
      if (!exportUrl) throw new Error('Gamma completou sem exportUrl')
      return { exportUrl, gammaUrl }
    }
    if (status === 'failed' || status === 'error') throw new Error('Gamma geracao falhou')
  }
  throw new Error('Timeout: Gamma demorou mais de 5 minutos.')
}

function buildGammaPrompt(title: string, topic: string, details?: string, chapters?: string[]): string {
  const lines = ['Ebook: "' + title + '"', 'Tema: ' + topic + '.']
  if (details) lines.push('Detalhes adicionais: ' + details)
  if (chapters && chapters.length > 0) {
    lines.push('Capitulos:')
    chapters.forEach(function(ch, i) { lines.push((i + 1) + '. ' + ch) })
  } else {
    lines.push('Estrutura: Introducao, 4 a 6 capitulos aprofundados, Conclusao.')
  }
  return lines.join('\n')
}

// Copia o PDF do Gamma para a plataforma (o link do Gamma e temporario).
// Se der qualquer problema, devolve o link original para o aluno nao perder o ebook.
async function storePdf(exportUrl: string, userId: string, generationId: string): Promise<{ url: string; stored: boolean }> {
  try {
    const res = await fetch(exportUrl)
    if (!res.ok) throw new Error('download ' + res.status)
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < 1000 || buf.length > 50 * 1024 * 1024) throw new Error('tamanho invalido ' + buf.length)
    const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
    const safeId = generationId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || String(Date.now())
    const path = userId + '/' + safeId + '.pdf'
    const up = await admin.storage.from('ebooks').upload(path, buf, { contentType: 'application/pdf', cacheControl: '31536000', upsert: true })
    if (up.error) throw up.error
    return { url: admin.storage.from('ebooks').getPublicUrl(path).data.publicUrl, stored: true }
  } catch (e) {
    console.error('[generate-ebook] nao foi possivel guardar o PDF na plataforma:', e)
    return { url: exportUrl, stored: false }
  }
}

// Quantos ebooks quem ainda nao tem plano pode gerar de graca
const FREE_EBOOKS = 1

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { get(name: string) { return cookieStore.get(name)?.value }, set() {}, remove() {} } }
    )

    const authResult = await supabase.auth.getUser()
    const user = authResult.data.user
    if (!user) return NextResponse.json({ error: 'Nao autenticado.' }, { status: 401 })

    const profileResult = await supabase
      .from('profiles')
      .select('credits_ebooks_used, credits_ebooks_extra, subscription_status, plan_id, is_admin, plans(name, credits_ebooks)')
      .eq('id', user.id)
      .single()

    const profile = profileResult.data
    if (!profile) return NextResponse.json({ error: 'Perfil nao encontrado.' }, { status: 404 })

    const isAdmin = (profile as any).is_admin === true
    let creditsUsed = 0
    let creditLimit = Infinity

    if (!isAdmin) {
      const status = profile.subscription_status
      const hasPlan = status === 'active' || status === 'trialing'
      creditsUsed = profile.credits_ebooks_used ?? 0

      if (hasPlan) {
        const plan = (profile as any).plans
        creditLimit = (plan?.credits_ebooks ?? 0) + (profile.credits_ebooks_extra ?? 0)

        if (creditsUsed >= creditLimit) {
          return NextResponse.json({
            error: 'Limite de creditos atingido.',
            details: 'Voce usou ' + creditsUsed + ' de ' + creditLimit + ' ebooks disponiveis.',
            upgradeRequired: true,
          }, { status: 402 })
        }
      } else {
        // Sem plano: o primeiro ebook e gratuito. A partir do segundo, precisa assinar.
        creditLimit = FREE_EBOOKS
        if (creditsUsed >= FREE_EBOOKS) {
          return NextResponse.json({
            error: 'Seu ebook gratuito ja foi usado. Assine um plano para gerar mais.',
            requiresPlan: true,
          }, { status: 403 })
        }
      }
    }

    const body = await req.json()
    const title: string = body.title ?? ''
    const topic: string = body.topic ?? ''
    const details: string = body.details ?? ''
    const targetAudience: string = body.targetAudience ?? ''
    const tone: string = body.tone ?? ''
    const chapters: string[] = body.chapters ?? []
    const language: string = body.language ?? 'pt-BR'
    const themeId: string = body.themeId ?? ''

    if (!title || !topic) return NextResponse.json({ error: 'Campos obrigatorios: title, topic.' }, { status: 400 })

    const prompt = buildGammaPrompt(title, topic, details, chapters)
    const generationId = await startGammaGeneration(prompt, title, targetAudience, tone, language, themeId || undefined)
    const result = await pollGammaUntilDone(generationId)

    const saved = await storePdf(result.exportUrl, user.id, generationId)

    if (!isAdmin) {
      await supabase.from('profiles').update({ credits_ebooks_used: creditsUsed + 1 }).eq('id', user.id)
    }
    await supabase.from('ebooks').insert({
      user_id: user.id,
      title: title,
      topic: topic,
      gamma_generation_id: generationId,
      pdf_url: saved.url,
      status: 'completed',
    })

    return NextResponse.json({
      success: true,
      pdfUrl: saved.url,
      savedOnPlatform: saved.stored,
      gammaUrl: result.gammaUrl,
      generationId: generationId,
      creditsRemaining: creditLimit - (creditsUsed + 1),
    })
  } catch (err: any) {
    console.error('[generate-ebook]', err)
    return NextResponse.json({ error: err.message ?? 'Erro interno ao gerar ebook.' }, { status: 500 })
  }
}
