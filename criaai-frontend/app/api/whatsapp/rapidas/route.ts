import { NextRequest, NextResponse } from 'next/server'
import { adminClient, escopoDoUsuario, requireAdmin, requireStaff } from '@/lib/whatsapp'

export const dynamic = 'force-dynamic'

function canalDe(v: any): 'suporte' | 'recuperacao' | '' { return v === 'suporte' || v === 'recuperacao' ? v : '' }
function limpa(v: any, max: number): string { return String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max) }

type Arq = { path: string; mime: string; nome: string }
const MAX_ARQUIVOS = 10
// Arquivos do botao (varias imagens e videos). Botao antigo: so o video salvo em video_path
function arquivosDaLinha(x: any): Arq[] {
  if (Array.isArray(x?.arquivos)) return x.arquivos.filter(function(a: any) { return a && typeof a.path === 'string' })
  if (x?.video_path) return [{ path: x.video_path, mime: x.video_mime || 'video/mp4', nome: x.video_nome || 'video.mp4' }]
  return []
}
// Arquivo novo enviado pela tela (imagem JPG/PNG ou video MP4/3GP, so da pasta do canal)
function arqNovo(v: any, canal: string): Arq | null {
  if (!v || typeof v.path !== 'string') return null
  const path = String(v.path)
  if (path.indexOf('rapidas/' + canal + '/') !== 0 || path.indexOf('..') >= 0) return null
  const mime = String(v.mime || '').split(';')[0].trim().toLowerCase()
  if (['video/mp4', 'video/3gpp', 'image/jpeg', 'image/png'].indexOf(mime) < 0) return null
  return { path, mime, nome: limpa(v.nome, 120) || (mime.indexOf('image') === 0 ? 'imagem' : 'video.mp4') }
}
// Monta a lista final: cada item e um arquivo novo ({ novo }) ou um que ja estava no botao ({ antigo: posicao })
function montarLista(itens: any, atuais: Arq[], canal: string): Arq[] | null {
  if (!Array.isArray(itens) || itens.length > MAX_ARQUIVOS) return null
  const out: Arq[] = []
  for (const it of itens) {
    if (it && typeof it.antigo === 'number' && atuais[it.antigo]) out.push(atuais[it.antigo])
    else { const n = arqNovo(it && it.novo, canal); if (!n) return null; out.push(n) }
  }
  return out
}
// Grava a lista e mantem video_path com o primeiro video (o envio automatico do video "App" usa esse campo)
function camposDosArquivos(l: Arq[]): any {
  const v = l.find(function(a) { return a.mime.indexOf('video') === 0 })
  return { arquivos: l, video_path: v ? v.path : null, video_mime: v ? v.mime : null, video_nome: v ? v.nome : null }
}
function resumo(l: Arq[]) { return l.map(function(a) { return { nome: a.nome, tipo: a.mime.indexOf('image') === 0 ? 'imagem' : 'video' } }) }

// Video enviado para o armazenamento pela tela do admin (so vale se estiver na pasta de mensagens rapidas do canal)
function videoDe(v: any, canal: string): { video_path: string; video_mime: string; video_nome: string } | null {
  if (!v || typeof v.path !== 'string') return null
  const path = String(v.path)
  if (path.indexOf('rapidas/' + canal + '/') !== 0 || path.indexOf('..') >= 0) return null
  const mime = String(v.mime || '').split(';')[0].trim().toLowerCase()
  if (mime !== 'video/mp4' && mime !== 'video/3gpp') return null
  return { video_path: path, video_mime: mime, video_nome: limpa(v.nome, 120) || 'video.mp4' }
}

// Lista as mensagens rapidas de um canal (toda a equipe pode usar)
export async function GET(req: NextRequest) {
  const staffId = await requireStaff()
  if (!staffId) return NextResponse.json({ error: 'Sem permissao.' }, { status: 403 })
  const canal = canalDe(req.nextUrl.searchParams.get('canal'))
  if (!canal) return NextResponse.json({ error: 'Canal invalido.' }, { status: 400 })
  // Atendente de so um chat nao ve as mensagens do outro
  const escopo = await escopoDoUsuario(staffId)
  if (escopo !== 'todos' && escopo !== canal) return NextResponse.json({ error: 'Sem permissao.' }, { status: 403 })
  const r = await adminClient().from('wa_respostas_rapidas').select('id, canal, titulo, texto, ordem, video_path, video_mime, video_nome, arquivos').eq('canal', canal).order('ordem', { ascending: true }).order('created_at', { ascending: true })
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel carregar.' }, { status: 500 })
  // O caminho do arquivo nao sai do servidor: a tela so sabe se tem video e qual o nome
  const lista = (r.data || []).map(function(x: any) { const a = arquivosDaLinha(x); return { id: x.id, canal: x.canal, titulo: x.titulo, texto: x.texto, ordem: x.ordem, tem_video: a.length > 0, video_nome: a.length ? a[0].nome : null, arquivos: resumo(a) } })
  return NextResponse.json({ rapidas: lista })
}

// Admin: cria
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So o administrador pode adicionar.' }, { status: 403 })
  let b: any = {}
  try { b = await req.json() } catch (e) {}
  const canal = canalDe(b?.canal)
  const titulo = limpa(b?.titulo, 40)
  const texto = limpa(b?.texto, 3000)
  if (!canal) return NextResponse.json({ error: 'Canal invalido.' }, { status: 400 })
  const lista: Arq[] | null = b?.arquivos !== undefined ? montarLista(b.arquivos, [], canal) : (b?.video ? (videoDe(b.video, canal) ? [arqNovo(b.video, canal) as Arq] : null) : [])
  if (!lista) return NextResponse.json({ error: 'Arquivo inválido (até ' + MAX_ARQUIVOS + ' imagens ou vídeos). Envie de novo.' }, { status: 400 })
  const video = lista.length > 0
  if (!titulo) return NextResponse.json({ error: 'Dê um título curto para o botão.' }, { status: 400 })
  // Com video, o texto e opcional (vira a legenda do video)
  if (!texto && !video) return NextResponse.json({ error: 'Escreva a mensagem ou escolha um vídeo.' }, { status: 400 })
  const admin = adminClient()
  const ult = await admin.from('wa_respostas_rapidas').select('ordem').eq('canal', canal).order('ordem', { ascending: false }).limit(1).maybeSingle()
  const ordem = ((ult.data as any)?.ordem || 0) + 1
  const r = await admin.from('wa_respostas_rapidas').insert({ canal, titulo, texto, ordem, ...camposDosArquivos(lista) }).select('id, canal, titulo, texto, ordem').single()
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel salvar.' }, { status: 500 })
  return NextResponse.json({ ok: true, rapida: r.data })
}

// Admin: edita (texto, titulo e, se quiser, troca ou tira o video)
export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So o administrador pode editar.' }, { status: 403 })
  let b: any = {}
  try { b = await req.json() } catch (e) {}
  const id = String(b?.id || '')
  const titulo = limpa(b?.titulo, 40)
  const texto = limpa(b?.texto, 3000)
  if (!id) return NextResponse.json({ error: 'Mensagem invalida.' }, { status: 400 })
  const admin = adminClient()
  const atual = await admin.from('wa_respostas_rapidas').select('canal, video_path, video_mime, video_nome, arquivos').eq('id', id).maybeSingle()
  if (!atual.data) return NextResponse.json({ error: 'Mensagem nao encontrada.' }, { status: 404 })
  const canal = String((atual.data as any).canal)
  const atuais = arquivosDaLinha(atual.data)
  let lista: Arq[] | null = atuais
  if (b?.arquivos !== undefined) lista = montarLista(b.arquivos, atuais, canal)
  else if (b?.video) lista = arqNovo(b.video, canal) ? [arqNovo(b.video, canal) as Arq] : null
  else if (b?.removerVideo === true) lista = []
  if (!lista) return NextResponse.json({ error: 'Arquivo inválido (até ' + MAX_ARQUIVOS + ' imagens ou vídeos). Envie de novo.' }, { status: 400 })
  const ficaComVideo = lista.length > 0
  if (!titulo) return NextResponse.json({ error: 'Preencha o título.' }, { status: 400 })
  if (!texto && !ficaComVideo) return NextResponse.json({ error: 'Escreva a mensagem ou escolha um vídeo.' }, { status: 400 })
  const upd: any = { titulo, texto, ...camposDosArquivos(lista) }
  const r = await admin.from('wa_respostas_rapidas').update(upd).eq('id', id)
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel salvar.' }, { status: 500 })
  // Video antigo que saiu: apaga o arquivo
  // Arquivos que sairam do botao: apaga do armazenamento
  const ficam = lista.map(function(a) { return a.path })
  const sairam = atuais.map(function(a) { return a.path }).filter(function(x) { return ficam.indexOf(x) < 0 })
  if (sairam.length) await admin.storage.from('wa-media').remove(sairam).catch(function() {})
  return NextResponse.json({ ok: true })
}

// Admin: apaga
export async function DELETE(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So o administrador pode apagar.' }, { status: 403 })
  const id = String(req.nextUrl.searchParams.get('id') || '')
  if (!id) return NextResponse.json({ error: 'Mensagem invalida.' }, { status: 400 })
  const admin = adminClient()
  const antes = await admin.from('wa_respostas_rapidas').select('video_path, video_mime, video_nome, arquivos').eq('id', id).maybeSingle()
  const r = await admin.from('wa_respostas_rapidas').delete().eq('id', id)
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel apagar.' }, { status: 500 })
  const todos = arquivosDaLinha(antes.data).map(function(a) { return a.path })
  if (todos.length) await admin.storage.from('wa-media').remove(todos).catch(function() {})
  return NextResponse.json({ ok: true })
}
