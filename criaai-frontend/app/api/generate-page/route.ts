import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { renderSalesPage, safeAccent, safePixel, safeUrl, Section } from '@/lib/sales-page'
import { gerarImagemOpenAI } from '@/lib/openaiImage'
import { MODELO_FORTE, limites } from '@/lib/modelosIA'

export const maxDuration = 180

function slugify(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60)
}

function clean(v: any, max: number): string {
  return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max)
}

function cleanList(v: any, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(v)) return []
  return v.map(function(x) { return clean(x, maxLen) }).filter(Boolean).slice(0, maxItems)
}

const COPY_RULES = `Você é um copywriter brasileiro de resposta direta, claro e humano. Escreva em português do Brasil, falando direto com o público ("você").
REGRAS OBRIGATÓRIAS:
- NÃO invente fatos: nada de números de clientes, resultados, prêmios, estudos, nomes de pessoas, depoimentos, prazos de oferta ou quantidade de vagas.
- NÃO prometa ganho garantido, cura ou resultado certo. Use linguagem de possibilidade ("pode", "te ajuda a").
- NÃO use urgência ou escassez falsa.
- Use o que o vendedor informou. Se faltar informação, escreva de forma honesta e genérica, sem inventar detalhes.
- Frases curtas. Use **negrito** (dois asteriscos) em 1 a 3 trechos-chave dos textos longos.
- Nunca use travessão (—). Uma ideia por frase. Fale de resultado, não de especificação.
- Retorne APENAS JSON válido, sem comentários.`

async function generateCopy(f: any): Promise<any> {
  const user =
    'DADOS DO PRODUTO\n' +
    'Nome: ' + f.productName + '\n' +
    'O que é / como funciona: ' + (f.description || 'não informado') + '\n' +
    'Público-alvo: ' + f.audience + '\n' +
    'Preço: R$ ' + f.price + (f.period ? ' (' + f.period + ')' : '') + '\n' +
    'Dores do público (informadas pelo vendedor): ' + (f.pains.length ? f.pains.join(' | ') : 'não informadas, deduza as dores mais prováveis do público') + '\n' +
    'Conteúdo / o que a pessoa recebe: ' + f.benefits.join(' | ') + '\n' +
    'Passos de uso informados: ' + (f.howto.length ? f.howto.join(' | ') : 'não informados, deduza 3 ou 4 passos simples') + '\n' +
    'Bônus: ' + (f.bonus.length ? f.bonus.join(' | ') : 'nenhum') + '\n' +
    'Garantia: ' + f.guaranteeDays + ' dias\n' +
    (f.customPrompt ? 'INSTRUÇÕES EXTRAS DO VENDEDOR (siga com prioridade): ' + f.customPrompt + '\n' : '') +
    '\nRetorne este JSON (estrutura Página PRO):\n' +
    '{"topBar":"faixa de urgência honesta em MAIÚSCULAS, máx 7 palavras, sem prazo inventado (ex: ACESSO IMEDIATO NO SEU E-MAIL)",' +
    '"tag":"selo discreto acima do título, máx 5 palavras",' +
    '"headline":"promessa do RESULTADO FINAL que o público deseja, máx 14 palavras. Coloque entre **asteriscos** de 2 a 4 palavras do ganho principal",' +
    '"subheadline":"máx 28 palavras: como o produto entrega isso, de forma simples",' +
    '"cta":"botão em 1ª pessoa, máx 5 palavras (ex: Quero o meu agora)",' +
    '"valueStrip":["4 destaques curtíssimos, 2 a 4 palavras cada (ex: Acesso imediato)"],' +
    '"problemTitle":"título da dor no molde: [Ação] não precisa ser um sofrimento. Máx 12 palavras",' +
    '"problemChips":["6 dores concretas do público, 2 a 4 palavras cada"],' +
    '"problemClosing":"1 frase: quem consegue usa um caminho simples e pronto",' +
    '"mechEyebrow":"olho curto em MAIÚSCULAS, máx 4 palavras",' +
    '"mechTitle":"nome do método/caminho do produto, máx 10 palavras",' +
    '"mechText":"1 ou 2 frases: por que esse caminho funciona",' +
    '"mechSteps":[{"title":"passo curto","text":"1 frase"}],' +
    '"contentsTitle":"título do que a pessoa recebe, máx 8 palavras",' +
    '"contents":[{"title":"GANHO em frase curta e firme","text":"1 frase de detalhe que sustenta"}],' +
    '"forWhoTitle":"Este material é para você que…",' +
    '"forWho":[{"title":"situação do público, curta","text":"o que muda para ela"}],' +
    '"bonus":[{"title":"nome","text":"1 frase do valor"}],' +
    '"offerTitle":"máx 9 palavras",' +
    '"offerStack":["nome curto de cada item liberado hoje: o produto principal e cada bônus"],' +
    '"offerNote":"frase curta de segurança no pagamento",' +
    '"guaranteeTitle":"máx 7 palavras",' +
    '"guaranteeText":"2 frases, tom tranquilizador",' +
    '"faq":[{"question":"","answer":""}],' +
    '"closingEyebrow":"máx 4 palavras em MAIÚSCULAS",' +
    '"closingTitle":"fecho emocional: a decisão é dela, máx 12 palavras, com **destaque**",' +
    '"closingText":"1 ou 2 frases sem preço"}\n' +
    'Regras do JSON: "contents" com exatamente ' + f.benefits.length + ' itens (reescreva cada conteúdo informado, na mesma ordem). ' +
    '"mechSteps" com 4 itens. "forWho" com 4 ou 5 itens. "bonus" com exatamente ' + f.bonus.length + ' itens (vazio se nenhum). ' +
    '"faq" com 5 ou 6 itens sobre compra, acesso e uso. Sem travessão (—) em nenhum texto. Frases curtas e afirmativas, verbo na frente.'

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.PAGE_COPY_MODEL || MODELO_FORTE,
      messages: [{ role: 'system', content: COPY_RULES }, { role: 'user', content: user }],
      ...limites(4000), response_format: { type: 'json_object' },
    }),
    signal: AbortSignal.timeout(120000),
  }).catch(function() { throw new Error('A IA demorou demais. Tente de novo.') })
  const data: any = res.ok ? await res.json().catch(function() { return {} }) : {}
  const raw = data.choices?.[0]?.message?.content
  if (!raw) throw new Error('A IA não respondeu. Tente de novo.')
  let copy: any
  try { copy = JSON.parse(raw) } catch (e) { throw new Error('A IA respondeu com erro. Tente de novo.') }
  if (!copy.headline) throw new Error('A IA não conseguiu montar o título. Tente de novo.')
  return copy
}

async function generateImage(f: any): Promise<string | null> {
  try {
    const img = await gerarImagemOpenAI({
      prompt: 'Professional product mockup for "' + f.productName + '" targeting ' + (f.audience || 'general audience') + '. Clean modern design, premium feel, no text or words, vibrant colors, studio lighting.',
      size: '1024x1024', quality: 'medium',
    })
    const b64: string | null = img.b64
    if (b64) return b64
    const url: string | null = img.url
    if (url) {
      const imgRes = await fetch(url)
      return Buffer.from(await imgRes.arrayBuffer()).toString('base64')
    }
    return null
  } catch (e) {
    console.error('[generate-page] erro na imagem:', e)
    return null
  }
}

// Guarda a imagem no Storage (link curto, pagina leve). Se falhar, usa a imagem embutida.
async function storeImage(b64: string, userId: string, slug: string): Promise<string> {
  try {
    const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
    const path = userId + '/' + slug + '.png'
    const up = await admin.storage.from('page-images').upload(path, Buffer.from(b64, 'base64'), { contentType: 'image/png', cacheControl: '31536000', upsert: true })
    if (!up.error) return admin.storage.from('page-images').getPublicUrl(path).data.publicUrl
  } catch (e) {
    console.error('[generate-page] erro ao guardar imagem:', e)
  }
  return 'data:image/png;base64,' + b64
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { get(name: string) { return cookieStore.get(name)?.value }, set() {}, remove() {} } }
    )

    const user = (await supabase.auth.getUser()).data.user
    if (!user) return NextResponse.json({ error: 'Nao autorizado' }, { status: 401 })

    const profileResult = await supabase
      .from('profiles')
      .select('credits_sites_used, credits_sites_extra, subscription_status, is_admin, plans(credits_sites, is_unlimited)')
      .eq('id', user.id)
      .single()

    const profile = profileResult.data
    if (!profile) return NextResponse.json({ error: 'Perfil nao encontrado' }, { status: 404 })

    const isAdmin = (profile as any)?.is_admin === true
    const used = profile?.credits_sites_used || 0

    if (!isAdmin) {
      const status = profile.subscription_status
      if (status !== 'active' && status !== 'trialing') {
        return NextResponse.json({ error: 'Assine um plano para usar este recurso.', requiresPlan: true }, { status: 403 })
      }
      const plan = (profile as any)?.plans
      const extra = (profile as any)?.credits_sites_extra || 0
      const limit = (plan?.credits_sites || 0) + extra
      if (!plan?.is_unlimited && used >= limit) return NextResponse.json({ error: 'Sem creditos de site disponiveis' }, { status: 403 })
    }

    const body = await req.json()
    const productName = clean(body.productName, 120)
    if (!productName) return NextResponse.json({ error: 'Nome do produto e obrigatorio' }, { status: 400 })

    const guaranteeText = clean(body.guarantee, 200)
    const daysMatch = guaranteeText.match(/(\d{1,3})\s*dias?/i)
    const f = {
      productName,
      description: clean(body.description, 600),
      audience: clean(body.audience, 200),
      price: clean(body.price, 20).replace(/^R\$\s*/i, ''),
      oldPrice: clean(body.oldPrice, 20).replace(/^R\$\s*/i, ''),
      period: clean(body.period, 60) || 'pagamento único',
      pains: cleanList(body.pains, 5, 200),
      benefits: cleanList(body.benefits, 7, 160),
      howto: cleanList(body.howto, 5, 160),
      bonus: cleanList(String(body.bonus || '').split('\n'), 4, 160),
      guaranteeDays: daysMatch ? daysMatch[1] : '7',
      checkoutUrl: safeUrl(body.checkoutUrl),
      theme: body.theme === 'dark' ? 'dark' : 'light',
      accent: safeAccent(body.accent),
      pixelId: safePixel(body.pixelId),
      mediaType: ['ai', 'image', 'video', 'none'].indexOf(body.mediaType) > -1 ? body.mediaType : 'ai',
      mediaUrl: clean(body.mediaUrl, 500),
      customPrompt: clean(body.customPrompt, 800),
      testimonials: (Array.isArray(body.testimonials) ? body.testimonials : [])
        .map(function(t: any) { return { name: clean(t && t.name, 60), role: clean(t && t.role, 80), text: clean(t && t.text, 400) } })
        .filter(function(t: any) { return t.text && t.name }).slice(0, 6),
    }
    if (f.benefits.length < 2) return NextResponse.json({ error: 'Informe pelo menos 2 itens de conteudo.' }, { status: 400 })
    if (f.mediaType === 'video' && !/^https?:\/\//i.test(f.mediaUrl)) return NextResponse.json({ error: 'Cole o link do video (YouTube ou Vimeo).' }, { status: 400 })

    const [copy, imageB64] = await Promise.all([
      generateCopy(f),
      f.mediaType === 'ai' ? Promise.race([generateImage(f), new Promise<null>(function(ok) { setTimeout(function() { ok(null) }, 100000) })]) : Promise.resolve(null),
    ])

    const slug = slugify(productName) + '-' + Date.now().toString(36)

    let mediaImage = ''
    if (f.mediaType === 'ai' && imageB64) mediaImage = await storeImage(imageB64, user.id, slug)
    if (f.mediaType === 'image') mediaImage = f.mediaUrl

    const contents = f.benefits.map(function(b, i) {
      const c = (copy.contents || [])[i]
      return { title: clean(c && c.title, 120) || b, text: clean(c && c.text, 220) }
    })
    const bonusItems = f.bonus.map(function(b, i) {
      const c = (copy.bonus || [])[i]
      return { title: clean(c && c.title, 120) || b, text: clean(c && c.text, 240), image: '' }
    })
    const ctaText = clean(copy.cta, 40) || 'Quero garantir o meu'

    const tirarTraco = function(t: string) { return t.replace(/\s*[—–]\s*/g, ', ') }
    const lista = function(v: any, n: number, m: number) { return cleanList(v, n, m).map(tirarTraco) }
    const pares = function(v: any, n: number) { return (Array.isArray(v) ? v : []).slice(0, n).map(function(x: any) { return { title: tirarTraco(clean(x && x.title, 120)), text: tirarTraco(clean(x && x.text, 240)) } }).filter(function(x: any) { return x.title }) }
    const stack = lista(copy.offerStack, 8, 100).map(function(n) { return { name: n, value: '' } })

    // Estrutura Página PRO (v1): heroi > destaques > problema > mecanismo > recebe > para quem > bonus > depoimentos > oferta > garantia > perguntas > fecho
    const sections: Section[] = [
      { id: 'headline', type: 'headline', visible: true, data: { topBar: tirarTraco(clean(copy.topBar, 70)).toUpperCase(), tag: tirarTraco(clean(copy.tag, 40)) || f.audience.slice(0, 40), title: tirarTraco(clean(copy.headline, 160)), subtitle: tirarTraco(clean(copy.subheadline, 260)), btnText: ctaText, btnUrl: f.checkoutUrl, note: 'Acesso imediato após o pagamento' } },
      { id: 'media', type: 'media', visible: f.mediaType !== 'none' && (f.mediaType === 'video' || !!mediaImage), data: { mode: f.mediaType === 'video' ? 'video' : (mediaImage ? 'image' : 'none'), image: mediaImage, videoUrl: f.mediaType === 'video' ? f.mediaUrl : '', caption: '' } },
      { id: 'valueStrip', type: 'valueStrip', visible: true, data: { items: lista(copy.valueStrip, 4, 40) } },
      { id: 'problem', type: 'problem', visible: true, data: { title: tirarTraco(clean(copy.problemTitle, 140)), items: lista(copy.problemChips, 6, 50).length ? lista(copy.problemChips, 6, 50) : f.pains.slice(0, 6), closing: tirarTraco(clean(copy.problemClosing, 220)) } },
      { id: 'mechanism', type: 'mechanism', visible: true, data: { eyebrow: tirarTraco(clean(copy.mechEyebrow, 40)), title: tirarTraco(clean(copy.mechTitle, 140)), text: tirarTraco(clean(copy.mechText, 320)), steps: pares(copy.mechSteps, 4) } },
      { id: 'contents', type: 'contents', visible: true, data: { eyebrow: 'O QUE VOCÊ RECEBE', painsTitle: '', pains: [], title: tirarTraco(clean(copy.contentsTitle, 100)) || 'Tudo o que você recebe', items: contents.map(function(c) { return { title: tirarTraco(c.title), text: tirarTraco(c.text) } }) } },
      { id: 'forWho', type: 'forWho', visible: true, data: { title: tirarTraco(clean(copy.forWhoTitle, 100)) || 'Este material é para você que…', items: pares(copy.forWho, 5) } },
      { id: 'bonus', type: 'bonus', visible: bonusItems.length > 0, data: { title: 'E você ainda leva estes bônus', items: bonusItems.length ? bonusItems.map(function(b) { return { ...b, value: '' } }) : [{ title: '', text: '', image: '', value: '' }] } },
      { id: 'testimonials', type: 'testimonials', visible: f.testimonials.length > 0, data: { title: 'Quem já está usando conta.', items: f.testimonials.length ? f.testimonials.map(function(t: any) { return { ...t, stars: 5 } }) : [{ name: '', role: '', text: '', stars: 5 }] } },
      { id: 'offer', type: 'offer', visible: true, data: { title: tirarTraco(clean(copy.offerTitle, 100)) || 'Tudo o que será liberado para você hoje', price: f.price, oldPrice: f.oldPrice, period: f.period, stack: stack, items: stack.map(function(x) { return x.name }), btnText: ctaText, btnUrl: f.checkoutUrl, note: tirarTraco(clean(copy.offerNote, 80)) || 'Pagamento seguro' } },
      { id: 'guarantee', type: 'guarantee', visible: true, data: { title: tirarTraco(clean(copy.guaranteeTitle, 80)) || ('Garantia de ' + f.guaranteeDays + ' dias'), days: f.guaranteeDays, text: tirarTraco(clean(copy.guaranteeText, 400)) } },
      { id: 'faq', type: 'faq', visible: true, data: { title: 'Perguntas frequentes', items: (copy.faq || []).slice(0, 6).map(function(q: any) { return { question: tirarTraco(clean(q && q.question, 160)), answer: tirarTraco(clean(q && q.answer, 400)) } }).filter(function(q: any) { return q.question }) } },
      { id: 'cta', type: 'cta', visible: true, data: { eyebrow: tirarTraco(clean(copy.closingEyebrow, 40)), title: tirarTraco(clean(copy.closingTitle, 160)) || 'A decisão é sua.', subtitle: tirarTraco(clean(copy.closingText, 260)), btnText: ctaText, btnUrl: '#oferta', note: '' } },
    ]

    const html = renderSalesPage(sections, { theme: f.theme as 'light' | 'dark', accent: f.accent, pixelId: f.pixelId, title: productName })

    const ins = await supabase.from('sales_pages').insert({
      user_id: user.id, slug, html, sections,
      product_name: productName,
      theme: f.theme, active: true,
      form_data: { audience: f.audience, description: f.description, benefits: f.benefits, pains: f.pains, bonus: f.bonus, guarantee: guaranteeText, checkoutUrl: f.checkoutUrl, price: f.price, accent: f.accent, pixelId: f.pixelId, mediaType: f.mediaType },
    })
    if (ins.error) throw ins.error

    if (!isAdmin) {
      await supabase.from('profiles').update({ credits_sites_used: used + 1 }).eq('id', user.id)
    }

    return NextResponse.json({ slug, url: (process.env.NEXT_PUBLIC_APP_URL || 'https://mcpia.site') + '/p/' + slug })
  } catch (err: any) {
    console.error('generate-page error:', err)
    const m = String(err && err.message || '')
    return NextResponse.json({ error: m.indexOf('Tente de novo') > -1 ? m : 'Não foi possível criar o site agora. Tente de novo em alguns minutos.' }, { status: 500 })
  }
}
