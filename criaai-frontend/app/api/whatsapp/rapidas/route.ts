import { NextRequest, NextResponse } from 'next/server'
import { adminClient, escopoDoUsuario, requireAdmin, requireStaff } from '@/lib/whatsapp'
import { caminhos, colunasDosItens, itensDaLinha, montarItens, resumoItens } from '@/lib/waRapidas'

export const dynamic = 'force-dynamic'

function canalDe(v: any): 'suporte' | 'recuperacao' | '' { return v === 'suporte' || v === 'recuperacao' ? v : '' }
function limpa(v: any, max: number): string { return String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max) }
const COLUNAS = 'id, canal, titulo, texto, ordem, video_path, video_mime, video_nome, arquivos'

// Lista as mensagens rapidas de um canal (toda a equipe pode usar)
export async function GET(req: NextRequest) {
  const staffId = await requireStaff()
  if (!staffId) return NextResponse.json({ error: 'Sem permissao.' }, { status: 403 })
  const canal = canalDe(req.nextUrl.searchParams.get('canal'))
  if (!canal) return NextResponse.json({ error: 'Canal invalido.' }, { status: 400 })
  // Atendente de so um chat nao ve as mensagens do outro
  const escopo = await escopoDoUsuario(staffId)
  if (escopo !== 'todos' && escopo !== canal) return NextResponse.json({ error: 'Sem permissao.' }, { status: 403 })
  const r = await adminClient().from('wa_respostas_rapidas').select(COLUNAS).eq('canal', canal).order('ordem', { ascending: true }).order('created_at', { ascending: true })
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel carregar.' }, { status: 500 })
  // O caminho do arquivo nao sai do servidor: a tela recebe a lista de itens com o tipo e o nome
  const lista = (r.data || []).map(function(x: any) {
    const itens = itensDaLinha(x)
    const arqs = itens.filter(function(i) { return i.tipo !== 'texto' && i.tipo !== 'pausa' })
    const textos = itens.filter(function(i) { return i.tipo === 'texto' }) as { texto: string }[]
    return { id: x.id, canal: x.canal, titulo: x.titulo, texto: textos.map(function(t) { return t.texto }).join('\n\n'), ordem: x.ordem, tem_video: arqs.length > 0, video_nome: arqs.length ? (arqs[0] as any).nome : null, itens: resumoItens(itens) }
  })
  return NextResponse.json({ rapidas: lista })
}

// Admin: cria
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So o administrador pode adicionar.' }, { status: 403 })
  let b: any = {}
  try { b = await req.json() } catch (e) {}
  const canal = canalDe(b?.canal)
  const titulo = limpa(b?.titulo, 40)
  if (!canal) return NextResponse.json({ error: 'Canal invalido.' }, { status: 400 })
  if (!titulo) return NextResponse.json({ error: 'Dê um título curto para o botão.' }, { status: 400 })
  const itens = montarItens(b?.itens, [], canal)
  if (typeof itens === 'string') return NextResponse.json({ error: itens }, { status: 400 })
  const admin = adminClient()
  const ult = await admin.from('wa_respostas_rapidas').select('ordem').eq('canal', canal).order('ordem', { ascending: false }).limit(1).maybeSingle()
  const ordem = ((ult.data as any)?.ordem || 0) + 1
  const r = await admin.from('wa_respostas_rapidas').insert({ canal, titulo, ordem, ...colunasDosItens(itens) }).select('id').single()
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel salvar.' }, { status: 500 })
  return NextResponse.json({ ok: true, id: (r.data as any).id })
}

// Admin: edita (titulo e a lista de itens)
export async function PATCH(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So o administrador pode editar.' }, { status: 403 })
  let b: any = {}
  try { b = await req.json() } catch (e) {}
  const id = String(b?.id || '')
  const titulo = limpa(b?.titulo, 40)
  if (!id) return NextResponse.json({ error: 'Mensagem invalida.' }, { status: 400 })
  if (!titulo) return NextResponse.json({ error: 'Preencha o título.' }, { status: 400 })
  const admin = adminClient()
  const atual = await admin.from('wa_respostas_rapidas').select(COLUNAS).eq('id', id).maybeSingle()
  if (!atual.data) return NextResponse.json({ error: 'Mensagem nao encontrada.' }, { status: 404 })
  const canal = String((atual.data as any).canal)
  const antes = itensDaLinha(atual.data)
  const itens = montarItens(b?.itens, antes, canal)
  if (typeof itens === 'string') return NextResponse.json({ error: itens }, { status: 400 })
  const r = await admin.from('wa_respostas_rapidas').update({ titulo, ...colunasDosItens(itens) }).eq('id', id)
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel salvar.' }, { status: 500 })
  // Arquivos que sairam do botao: apaga do armazenamento
  const ficam = caminhos(itens)
  const sairam = caminhos(antes).filter(function(x) { return ficam.indexOf(x) < 0 })
  if (sairam.length) await admin.storage.from('wa-media').remove(sairam).catch(function() {})
  return NextResponse.json({ ok: true })
}

// Admin: apaga
export async function DELETE(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So o administrador pode apagar.' }, { status: 403 })
  const id = String(req.nextUrl.searchParams.get('id') || '')
  if (!id) return NextResponse.json({ error: 'Mensagem invalida.' }, { status: 400 })
  const admin = adminClient()
  const antes = await admin.from('wa_respostas_rapidas').select(COLUNAS).eq('id', id).maybeSingle()
  const r = await admin.from('wa_respostas_rapidas').delete().eq('id', id)
  if (r.error) return NextResponse.json({ error: 'Nao foi possivel apagar.' }, { status: 500 })
  const todos = caminhos(itensDaLinha(antes.data))
  if (todos.length) await admin.storage.from('wa-media').remove(todos).catch(function() {})
  return NextResponse.json({ ok: true })
}
