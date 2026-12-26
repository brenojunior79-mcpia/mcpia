// Ficha do aluno (ordem do Breno, 15/12/2026): o Junior precisa entender EM QUE PARTE da jornada o aluno esta
// para conduzir ao proximo passo sem confundir e sem pedir print a toa.
// Junta o que o sistema sabe: aulas assistidas (o video conta como assistido com 70% visto e som ligado, lib/vimeoAssistida.ts;
// HOJE so as aulas do ranking sao registradas: Criativos Manuais e Aulas ao Vivo, veja lib/aulasRanking.ts),
// e-books, sites e criativos gerados, Facebook conectado na plataforma e Estrutura Express.
// Sao so fatos. A "etapa provavel" e uma pista: o que a pessoa disser na conversa vale mais.

type Aula = { menu: string; aula: string; ordem: number }

// Videos das telas da plataforma (ids do Vimeo). As aulas da Estrutura Express vem do banco (estrutura_aulas).
const AULAS: Record<string, Aula> = {
  '1141473630': { menu: 'Plataformas', aula: 'video da Cakto (criar a conta)', ordem: 10 },
  '1133465792': { menu: 'Plataformas', aula: 'video da Kiwify (criar a conta)', ordem: 11 },
  '1232189621': { menu: 'Plataformas', aula: 'video da Kaiross', ordem: 12 },
  '1133466432': { menu: 'Criativos Manuais', aula: 'Introducao Criativos', ordem: 30 },
  '1133466048': { menu: 'Criativos Manuais', aula: 'Ideias de criativos', ordem: 31 },
  '1133466650': { menu: 'Criativos Manuais', aula: 'Modelo 01 - Noticias', ordem: 32 },
  '1133466188': { menu: 'Criativos Manuais', aula: 'Modelo 02 - Podcast', ordem: 33 },
  '1133466788': { menu: 'Criativos Manuais', aula: 'Modelo 03 - Produtos e Resultados', ordem: 34 },
  '1133466317': { menu: 'Criativos Manuais', aula: 'Modelo 04 - Imagens que geram impacto', ordem: 35 },
  '1233834722': { menu: 'Vendendo no Automatico', aula: 'aula 1 - Introducao', ordem: 40 },
  '1133546045': { menu: 'Vendendo no Automatico', aula: 'aula 2 - Criando pagina (Pagina do Facebook)', ordem: 41 },
  '1177382733': { menu: 'Vendendo no Automatico', aula: 'aula 3 - Criando conta no gerenciador de anuncios (Portfolio e conta de anuncios)', ordem: 42 },
  '1133467600': { menu: 'Vendendo no Automatico', aula: 'aula 4 - Criando pixel', ordem: 43 },
  '1145980958': { menu: 'Vendendo no Automatico', aula: 'aula 5 - Adicionando Pixel na plataforma (Cakto/Kiwify)', ordem: 44 },
  '1256181454': { menu: 'Vendendo no Automatico', aula: 'aula 6 - A estrutura da campanha (ABO e CBO)', ordem: 45 },
  '1233834672': { menu: 'Vendendo no Automatico', aula: 'aula 7 - Subindo anuncio na pratica (campanha)', ordem: 46 },
  '1155004255': { menu: 'Vendendo no Automatico', aula: 'aula 13 - 5 coisas para evitar bloqueios', ordem: 50 },
  '1155004367': { menu: 'Vendendo no Automatico', aula: 'aula 14 - Solicitando analise (restricao)', ordem: 51 },
  '1133467724': { menu: 'Vendendo no Automatico', aula: 'aula 15 - Entendendo as metricas', ordem: 52 },
  '1133467607': { menu: 'Vendendo no Automatico', aula: 'aula 16 - Colunas de metricas', ordem: 53 },
  '1137788982': { menu: 'IA que gera Ebook / Estrutura Express', aula: 'cadastrar o produto na Kiwify', ordem: 70 },
  '1137784536': { menu: 'IA que gera Site', aula: 'apos gerar o site, criar o video e colocar no site', ordem: 71 },
}

// Ordem do Passo 3 (Vendendo no Automatico) para achar a proxima aula
const ORDEM_VENDAS = ['1233834722', '1133546045', '1177382733', '1133467600', '1145980958', '1256181454', '1233834672']

function dias(iso: any): number {
  const t = iso ? new Date(iso).getTime() : NaN
  return isNaN(t) ? -1 : Math.floor((Date.now() - t) / 86400000)
}
function quando(iso: any): string {
  const d = dias(iso)
  return d < 0 ? '' : d === 0 ? 'hoje' : d === 1 ? 'ontem' : 'ha ' + d + ' dias'
}

export async function fichaDoAluno(db: any, profileId: string, opts?: { temExpress?: boolean | null }): Promise<string> {
  if (!db || !profileId) return ''
  try {
    const temExpress = opts ? opts.temExpress : null
    const [pf, av, ea, eb, sp, cg, fb] = await Promise.all([
      db.from('profiles').select('created_at').eq('id', profileId).maybeSingle(),
      db.from('aulas_assistidas').select('video_id, created_at').eq('user_id', profileId).order('created_at', { ascending: true }).limit(200),
      db.from('estrutura_aulas').select('ordem, titulo, video_id').eq('ativo', true).order('ordem', { ascending: true }),
      db.from('ebooks').select('title, created_at', { count: 'exact' }).eq('user_id', profileId).order('created_at', { ascending: false }).limit(1),
      db.from('sales_pages').select('product_name, created_at', { count: 'exact' }).eq('user_id', profileId).order('created_at', { ascending: false }).limit(1),
      db.from('criativos_gerados').select('created_at', { count: 'exact' }).eq('user_id', profileId).order('created_at', { ascending: false }).limit(1),
      db.from('facebook_connections').select('ad_account_name, ad_account_id, updated_at').eq('user_id', profileId).maybeSingle(),
    ])
    const linhas: string[] = []
    const criada = (pf.data as any)?.created_at
    if (criada) linhas.push('- Conta na plataforma criada ' + quando(criada) + '.')

    // Aulas assistidas
    const vistos: { id: string; em: string }[] = ((av.data || []) as any[]).map(function(r) { return { id: String(r.video_id || ''), em: r.created_at } })
    const idsVistos: Record<string, boolean> = {}
    vistos.forEach(function(v) { idsVistos[v.id] = true })
    const express: { ordem: number; titulo: string; video_id: string }[] = ((ea.data || []) as any[]).map(function(r) { return { ordem: Number(r.ordem) || 0, titulo: String(r.titulo || ''), video_id: String(r.video_id || '') } })
    const porMenu: Record<string, string[]> = {}
    let ultimaAula = ''
    let ultimaEm: any = null
    for (const v of vistos) {
      const a = AULAS[v.id]
      const ex = express.find(function(e) { return e.video_id === v.id })
      const usarExpress = !!ex && (temExpress === true || !a)
      const menu = usarExpress ? 'Estrutura Express' : a ? a.menu : ''
      const nome = usarExpress && ex ? 'aula ' + ex.ordem + ' - ' + ex.titulo : a ? a.aula : ''
      if (!menu || !nome) continue
      ;(porMenu[menu] = porMenu[menu] || []).push(nome)
      ultimaAula = menu + ' > ' + nome
      ultimaEm = v.em
    }
    const menus = Object.keys(porMenu)
    // So as aulas de Criativos Manuais e Aulas ao Vivo sao registradas: de Plataformas, Vendendo no Automatico e Estrutura Express o sistema nao sabe
    if (menus.length) {
      linhas.push('- Aulas registradas como assistidas: ' + menus.map(function(m) { return m + ': ' + porMenu[m].join('; ') }).join(' | ') + '.')
      if (ultimaAula) linhas.push('- Ultima aula registrada: ' + ultimaAula + ' (' + quando(ultimaEm) + ').')
    }
    linhas.push('- (O sistema so registra as aulas de Criativos Manuais e Aulas ao Vivo. Das aulas de Plataformas, Vendendo no Automatico e Estrutura Express ele NAO sabe: descubra pela conversa.)')

    // O que ja gerou na plataforma
    const nEb = Number(eb.count || 0); const nSp = Number(sp.count || 0); const nCg = Number(cg.count || 0)
    const ger: string[] = []
    if (nEb) ger.push(nEb + ' e-book(s) na IA que gera Ebook (ultimo: "' + String((eb.data as any)?.[0]?.title || '').slice(0, 60) + '", ' + quando((eb.data as any)?.[0]?.created_at) + ')')
    if (nSp) ger.push(nSp + ' site(s) na IA que gera Site (ultimo: "' + String((sp.data as any)?.[0]?.product_name || '').slice(0, 60) + '", ' + quando((sp.data as any)?.[0]?.created_at) + ')')
    if (nCg) ger.push(nCg + ' video(s) na IA que gera Criativos (ultimo ' + quando((cg.data as any)?.[0]?.created_at) + ')')
    linhas.push(ger.length ? '- Ja gerou: ' + ger.join('; ') + '.' : '- Ainda nao gerou e-book, site nem criativo com IA na plataforma.')

    // Facebook conectado no menu "Gerenciando seus anuncios"
    const f: any = fb.data
    if (f && (f.ad_account_id || f.ad_account_name)) linhas.push('- Ja conectou o Facebook no menu "Gerenciando seus anuncios" (conta de anuncios: ' + String(f.ad_account_name || f.ad_account_id || '').slice(0, 50) + ').')
    if (temExpress === true) linhas.push('- Tem a Estrutura Express (caminho de produtor).')

    // Pista da etapa (so pista: a conversa manda)
    const viuPlat = idsVistos['1141473630'] || idsVistos['1133465792']
    const viuCriativo = !!porMenu['Criativos Manuais'] || nCg > 0
    const vendasVistas = ORDEM_VENDAS.filter(function(id) { return idsVistos[id] })
    const proxVendas = ORDEM_VENDAS.find(function(id) { return !idsVistos[id] })
    const expVistas = express.filter(function(e) { return idsVistos[e.video_id] })
    const proxExp = express.find(function(e) { return !idsVistos[e.video_id] })
    let pista = ''
    void ultimaAula
    if (f && (f.ad_account_id || f.ad_account_name)) pista = 'ja chegou na parte dos anuncios (Facebook conectado): provavelmente esta com campanha no ar ou quase; foco em campanha e metricas.'
    else if (temExpress === true && expVistas.length > 0 && proxExp) pista = 'produtora na Estrutura Express: ja viu ' + expVistas.length + ' de ' + express.length + ' aulas; a proxima e a aula ' + proxExp.ordem + ' - ' + proxExp.titulo + '.'
    else if (temExpress === true) pista = 'produtora (Estrutura Express). O sistema nao sabe em qual aula da Express ela esta: descubra pela conversa (Hostinger, WordPress, site no ar, produto na Kiwify, checkout no site ou criativos).'
    else if (vendasVistas.length && proxVendas) pista = 'Passo 3 (Vendendo no Automatico): ja viu ' + vendasVistas.length + ' das 7 primeiras aulas; a proxima provavel e ' + AULAS[proxVendas].aula + '.'
    else if (vendasVistas.length && !proxVendas) pista = 'ja viu ate a aula 7 (campanha): fase de campanha no ar e metricas.'
    else if (nEb || nSp) pista = 'quer produto proprio (gerou e-book/site): depois de gerar, o caminho e cadastrar o produto na Kiwify, colocar o checkout no site e depois anuncios.'
    else if (viuCriativo) pista = 'ja passou pelos criativos (Passo 2) ou esta nele. Se ja tem os criativos, o proximo e o Passo 3, menu Vendendo no Automatico.'
    else if (viuPlat) pista = 'Passo 1 visto (contas na Cakto/Kiwify); o proximo e Produtos em Alta > Quero me afiliar, depois juntar os criativos (Passo 2).'
    if (pista) linhas.push('- ETAPA PROVAVEL (pista): ' + pista)
    else linhas.push('- ETAPA: o sistema nao tem pista. Descubra pela conversa (o que ela ja fez e o que esta tentando fazer agora).')

    return '# FICHA DO ALUNO (o sistema conferiu agora)\n' +
      'Use para saber em que parte da jornada a pessoa esta e conduzir ao PROXIMO passo dela, sem voltar ao comeco e sem pedir print a toa. ' +
      'Assistir a aula nao prova que ela fez o passo: se precisar confirmar, faca UMA pergunta curta e especifica (ex.: "Voce ja criou o Pixel?"), nunca "em qual tela voce esta?" de cara. ' +
      'O que ela disser na conversa vale mais que a ficha. Nao leia a ficha para a pessoa nem diga "vi no sistema" sem necessidade.\n' +
      linhas.join('\n')
  } catch (e) {
    console.error('[ficha] erro ao montar a ficha do aluno')
    return ''
  }
}
