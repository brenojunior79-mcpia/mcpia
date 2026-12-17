import { NextRequest, NextResponse } from 'next/server'
import { adminClient, escopoDoUsuario, requireAdmin, requireStaff } from '@/lib/whatsapp'
import { caminhos, colunasDosItens, ehArquivo, itensDaLinha, montarItens, resumoItens, type ItemRapida } from '@/lib/waRapidas'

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

// Admin: duplica um botao logo abaixo dele (pedido do Breno, 17/12/2026).
// Os arquivos sao copiados para caminhos novos: apagar ou editar um dos dois nao quebra o outro.
async function duplicar(id: string) {
  if (!id) return NextResponse.json({ error: 'Mensagem invalida.' }, { status: 400 })
  const admin = adminClient()
  const orig = await admin.from('wa_respostas_rapidas').select(COLUNAS).eq('id', id).maybeSingle()
  if (!orig.data) return NextResponse.json({ error: 'Mensagem nao encontrada.' }, { status: 404 })
  const o: any = orig.data
  const canal = String(o.canal)
  const itens = itensDaLinha(o)
  const novos: ItemRapida[] = []
  const copiados: string[] = []
  for (const it of itens) {
    if (!ehArquivo(it)) { novos.push(it); continue }
    const ext = (String(it.path).split('.').pop() || 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'bin'
    const destino = 'rapidas/' + canal + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext
    const c = await admin.storage.from('wa-media').copy(it.path, destino)
    if (c.error) {
      if (copiados.length) await admin.storage.from('wa-media').remove(copiados).catch(function() {})
      return NextResponse.json({ error: 'Nao consegui copiar o arquivo "' + it.nome + '".' }, { status: 500 })
    }
    copiados.push(destino)
    novos.push({ ...it, path: destino })
  }
  // Abre espaco logo abaixo do original
  const ordem = Number(o.ordem) || 0
  const depois = await admin.from('wa_respostas_rapidas').select('id, ordem').eq('canal', canal).gt('ordem', ordem).order('ordem', { ascending: false })
  for (const x of (depois.data || []) as any[]) await admin.from('wa_respostas_rapidas').update({ ordem: (Number(x.ordem) || 0) + 1 }).eq('id', x.id)
  const titulo = (String(o.titulo || '').slice(0, 32).trim() + ' (cópia)').slice(0, 40)
  const r = await admin.from('wa_respostas_rapidas').insert({ canal, titulo, ordem: ordem + 1, ...colunasDosItens(novos) }).select('id').single()
  if (r.error) {
    if (copiados.length) await admin.storage.from('wa-media').remove(copiados).catch(function() {})
    return NextResponse.json({ error: 'Nao foi possivel duplicar.' }, { status: 500 })
  }
  return NextResponse.json({ ok: true, id: (r.data as any).id })
}

// Admin: cria (ou duplica, com acao: 'duplicar')
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'So o administrador pode adicionar.' }, { status: 403 })
  let b: any = {}
  try { b = await req.json() } catch (e) {}
  if (b?.acao === 'duplicar') return duplicar(String(b?.id || ''))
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
