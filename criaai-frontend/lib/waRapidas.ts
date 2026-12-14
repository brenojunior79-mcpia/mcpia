// Mensagens rapidas do Atendimento: cada botao e uma lista de itens enviados em ordem
// (texto, audio, imagem, video, documento e pausa), como o bloco "Varias mensagens" dos fluxos.
// Fica guardado na coluna wa_respostas_rapidas.arquivos (jsonb). Botoes antigos (so texto e/ou video) continuam valendo.
import { classificar } from '@/lib/waMedia'

export type TipoArquivo = 'imagem' | 'video' | 'audio' | 'documento'
export type ItemRapida =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'pausa'; s: number }
  | { tipo: TipoArquivo; path: string; mime: string; nome: string }

export const MAX_ITENS_RAPIDA = 15
export const MAX_PAUSA_S = 120

function tipoDoMime(mime: string): TipoArquivo | null {
  const c = classificar(mime)
  if ('erro' in c) return null
  return c.kind === 'image' ? 'imagem' : c.kind === 'video' ? 'video' : c.kind === 'audio' ? 'audio' : 'documento'
}

export function ehArquivo(it: ItemRapida): it is { tipo: TipoArquivo; path: string; mime: string; nome: string } {
  return it.tipo !== 'texto' && it.tipo !== 'pausa'
}

// Le a lista de itens de uma linha da tabela (formato novo, formato de ontem so com arquivos, ou o antigo com video_path)
export function itensDaLinha(x: any): ItemRapida[] {
  const lista: any[] = Array.isArray(x?.arquivos) ? x.arquivos.filter(Boolean) : []
  const novo = lista.length > 0 && lista.every(function(a) { return typeof a.tipo === 'string' })
  if (novo) {
    const out: ItemRapida[] = []
    for (const a of lista) {
      if (a.tipo === 'texto' && typeof a.texto === 'string') out.push({ tipo: 'texto', texto: a.texto })
      else if (a.tipo === 'pausa') out.push({ tipo: 'pausa', s: Math.min(MAX_PAUSA_S, Math.max(1, Number(a.s) || 1)) })
      else if (typeof a.path === 'string') {
        const t = tipoDoMime(String(a.mime || ''))
        if (t) out.push({ tipo: t, path: a.path, mime: String(a.mime), nome: String(a.nome || 'arquivo') })
      }
    }
    return out
  }
  // Antigo: o texto do botao vem primeiro, depois os arquivos
  const out: ItemRapida[] = []
  const texto = String(x?.texto || '').trim()
  if (texto) out.push({ tipo: 'texto', texto })
  const arqs: any[] = lista.length ? lista : (x?.video_path ? [{ path: x.video_path, mime: x.video_mime || 'video/mp4', nome: x.video_nome || 'video.mp4' }] : [])
  for (const a of arqs) {
    if (!a || typeof a.path !== 'string') continue
    const t = tipoDoMime(String(a.mime || ''))
    if (t) out.push({ tipo: t, path: a.path, mime: String(a.mime), nome: String(a.nome || 'arquivo') })
  }
  return out
}

// O que a tela recebe (sem o caminho do arquivo)
export function resumoItens(l: ItemRapida[]) {
  return l.map(function(it) {
    if (it.tipo === 'texto') return { tipo: 'texto', texto: it.texto }
    if (it.tipo === 'pausa') return { tipo: 'pausa', s: it.s }
    return { tipo: it.tipo, nome: it.nome }
  })
}

// Monta a lista final a partir do que a tela mandou: texto, pausa, arquivo que ja estava ({ antigo: posicao }) ou arquivo novo ({ novo })
export function montarItens(entrada: any, atuais: ItemRapida[], canal: string): ItemRapida[] | string {
  if (!Array.isArray(entrada)) return 'Lista invalida.'
  if (entrada.length > MAX_ITENS_RAPIDA) return 'Cada botão aceita até ' + MAX_ITENS_RAPIDA + ' itens.'
  const out: ItemRapida[] = []
  for (const it of entrada) {
    if (it && it.tipo === 'texto') {
      const t = String(it.texto ?? '').replace(/\r\n/g, '\n').trim().slice(0, 3000)
      if (t) out.push({ tipo: 'texto', texto: t })
    } else if (it && it.tipo === 'pausa') {
      out.push({ tipo: 'pausa', s: Math.min(MAX_PAUSA_S, Math.max(1, Math.round(Number(it.s) || 1))) })
    } else if (it && typeof it.antigo === 'number') {
      const a = atuais[it.antigo]
      if (!a || !ehArquivo(a)) return 'Um dos arquivos não existe mais. Abra o botão de novo.'
      out.push(a)
    } else if (it && it.novo && typeof it.novo.path === 'string') {
      const path = String(it.novo.path)
      if (path.indexOf('rapidas/' + canal + '/') !== 0 || path.indexOf('..') >= 0) return 'Arquivo inválido. Envie de novo.'
      const c = classificar(String(it.novo.mime || ''))
      if ('erro' in c) return c.erro
      const t = tipoDoMime(c.mime) as TipoArquivo
      out.push({ tipo: t, path, mime: c.mime, nome: String(it.novo.nome || 'arquivo').slice(0, 120) })
    } else return 'Item inválido.'
  }
  // Pausa sozinha no fim ou no comeco nao faz sentido, mas nao atrapalha: so precisa ter algo para enviar
  if (!out.some(function(x) { return x.tipo !== 'pausa' })) return 'Coloque pelo menos um texto, áudio, imagem, vídeo ou documento.'
  return out
}

// Colunas gravadas: a lista, o primeiro texto (legenda do video "App" que o Junior manda) e o primeiro video
export function colunasDosItens(l: ItemRapida[]): any {
  const t = l.find(function(a) { return a.tipo === 'texto' }) as { texto: string } | undefined
  const v = l.find(function(a) { return a.tipo === 'video' }) as { path: string; mime: string; nome: string } | undefined
  return { arquivos: l, texto: t ? t.texto : '', video_path: v ? v.path : null, video_mime: v ? v.mime : null, video_nome: v ? v.nome : null }
}

export function caminhos(l: ItemRapida[]): string[] {
  return l.filter(ehArquivo).map(function(a) { return (a as any).path as string })
}
