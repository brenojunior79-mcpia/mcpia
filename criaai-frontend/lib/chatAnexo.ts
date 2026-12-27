// Arquivos que a equipe manda para o aluno no chat do site (Conversas com o Junior, botao do clipe).
// O arquivo fica na pasta privada "chat-prints", em <admin>/aluno-<aluno>/<hora>-<nome>, e o caminho vai em chat_messages.image_path.
// O aluno so recebe o link do que esta na pasta "aluno-" dele (app/api/chat/anexos).
export const LIMITE_ANEXO_MB = 50 // limite da pasta no Supabase
export type TipoAnexo = 'foto' | 'video' | 'arquivo'

// O que a pasta aceita com o tipo original. Todo o resto (planilha, zip, pagina html...) vai como arquivo comum, que o navegador so baixa.
const ACEITOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
const FIM: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/3gpp': '3gp', 'application/pdf': 'pdf' }

export function tipoAnexo(caminho: string): TipoAnexo {
  if (/\.(png|jpe?g|webp|gif)$/i.test(caminho)) return 'foto'
  if (/\.(mp4|mov|webm|m4v|3gp)$/i.test(caminho)) return 'video'
  return 'arquivo'
}

// Nome sem acento nem simbolo, sempre com o final certo (o Windows salva foto como .jfif, e o print colado as vezes vem sem final)
function nomeLimpo(file: { name: string; type: string }): string {
  let n = String(file.name || 'arquivo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/\.{2,}/g, '.').slice(-80)
  const fim = FIM[file.type]
  if (fim && !new RegExp('\\.(' + (fim === 'jpg' ? 'jpe?g' : fim === 'mp4' ? 'mp4|m4v' : fim) + ')$', 'i').test(n)) n += '.' + fim
  return n
}
export function caminhoAnexo(adminId: string, alunoId: string, file: { name: string; type: string }): string {
  return adminId + '/aluno-' + alunoId + '/' + Date.now() + '-' + nomeLimpo(file)
}
// O caminho e de um arquivo que a equipe mandou para este aluno?
export function anexoDoAluno(caminho: string, alunoId: string): boolean {
  const p = String(caminho || '').split('/')
  return p.length === 3 && !!p[0] && !!alunoId && p[1] === 'aluno-' + alunoId && !!p[2] && caminho.indexOf('..') < 0
}
export function corpoAnexo(file: File): Blob {
  if (ACEITOS.indexOf(file.type) >= 0) return file
  return new Blob([file], { type: /\.m4v$/i.test(file.name) ? 'video/mp4' : 'application/octet-stream' })
}

// Texto guardado na mensagem: a legenda ou, sem legenda, um nome simples (aparece na lista de conversas)
export function textoAnexo(caminho: string, nome: string, legenda: string): string {
  const t = tipoAnexo(caminho)
  if (t === 'arquivo') return '📎 ' + nome.replace(/\s+/g, ' ').trim() + (legenda ? '\n' + legenda : '')
  return legenda || (t === 'foto' ? '📷 Foto' : '🎥 Vídeo')
}
// O caminho de volta: o que mostrar como legenda e como nome do arquivo
export function legendaAnexo(caminho: string, texto: string): string {
  const t = String(texto || '').trim()
  if (tipoAnexo(caminho) === 'arquivo') return t.indexOf('📎 ') === 0 ? t.split('\n').slice(1).join('\n').trim() : t
  return t === '📷 Foto' || t === '🎥 Vídeo' ? '' : t
}
export function nomeAnexo(caminho: string, texto?: string): string {
  const t = String(texto || '').trim()
  if (t.indexOf('📎 ') === 0) return t.split('\n')[0].slice(2).trim()
  return (caminho.split('/').pop() || 'arquivo').replace(/^\d+-/, '')
}
