// Quem acabou de comprar e escreve antes de o fluxo da compra falar (pedido do Breno, 25/12/2026, caso Eneas).
// O fluxo "Aprovada" espera 15 minutos, manda "Esta ai?" e so depois manda as boas-vindas e passa para o Junior. Quem escrevia nesse
// meio-tempo ficava sem resposta. Agora:
// - pergunta, problema, e-mail ou audio: a boas-vindas do Breno sai na hora e o Junior responde o que a pessoa escreveu. O "Esta ai?" e o resto
//   dos textos do fluxo nao saem (o Junior sabe o que eles diziam);
// - so um cumprimento: as boas-vindas saem na hora, completas, sem o "Esta ai?";
// - so "Sim", "Ok", "Obrigado", "Ja paguei" ou o comprovante: continua esperando o fluxo, como antes.
// Aqui ficam so as contas (sem banco); quem usa e lib/waSeq.ts e lib/waIA.ts.
import { ehEnvio, type PassoSeq } from '@/lib/waSeqTipos'
import { ehNaoMostra } from '@/lib/waNaoMostra'

export type FalaAposCompra = 'duvida' | 'saudacao' | 'simples'
// O que o Junior precisa saber quando assume depois das boas-vindas adiantadas
export type AposCompra = { desde: string; naoSairam: string[] }

// Tempo para a pessoa terminar de escrever antes de a boas-vindas sair (muita gente manda 3 ou 4 mensagens seguidas)
export const ESPERA_JUNTAR_MS = 30 * 1000

const CUMPRIMENTO = ['oi', 'oie', 'ola', 'opa', 'bom', 'boa', 'dia', 'tarde', 'noite', 'madrugada', 'paz', 'apaz', 'salve', 'breno', 'junior']
const CONFIRMA = ['sim', 'ss', 'sss', 's', 'ok', 'okay', 'okey', 'certo', 'ta', 'isso', 'claro', 'beleza', 'blz', 'blza', 'show', 'top', 'joia', 'perfeito', 'otimo', 'combinado',
  'obrigado', 'obrigada', 'obg', 'brigado', 'brigada', 'valeu', 'vlw', 'gratidao', 'amem', 'gloria', 'aleluia', 'feito', 'pago', 'paguei', 'comprei', 'pronto', 'finalizei',
  'finalizado', 'conclui', 'concluido', 'efetuei', 'realizei', 'realizado', 'fiz', 'consegui', 'confirmado', 'aprovado', 'aprovada', 'enviei', 'mandei', 'comprovante', 'entendi', 'estou', 'to']
const NEUTRAS = ['a', 'o', 'as', 'os', 'e', 'de', 'do', 'da', 'no', 'na', 'em', 'com', 'pelo', 'pela', 'um', 'uma', 'ja', 'eu', 'aqui', 'ai', 'agora', 'acabei', 'fazer', 'pagar', 'comprar',
  'pix', 'cartao', 'pagamento', 'compra', 'inscricao', 'mentoria', 'curso', 'acesso', 'deu', 'dei', 'foi', 'esta', 'segue', 'tudo', 'muito', 'mto', 'bem', 'senhor', 'jesus', 'deus', 'nome', 'te', 'abencoe',
  'irmao', 'irma', 'amigo', 'pastor', 'chefe', 'chef', 'viu', 'sucesso', 'gente', 'pessoal', 'meu', 'minha', 'voce', 'vc', 'sou']

function limpar(s: string): string {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

// O que a pessoa mandou enquanto o fluxo da compra ainda esperava. Na duvida e 'duvida': melhor responder do que deixar esperando.
// texto = o que ela escreveu (na foto, a legenda; o nome do arquivo de um documento nao conta)
export function falaAposCompra(tipo: string, texto: string): FalaAposCompra {
  if (tipo === 'audio' || tipo === 'video') return 'duvida'
  if (ehNaoMostra(texto)) return 'simples' // o WhatsApp nao mostra essa mensagem (lib/waNaoMostra.ts)
  let t = limpar(texto).trim()
  if (tipo !== 'text' && !t) return 'simples' // comprovante, foto sem texto, figurinha
  // "Bom dia, tudo bem?" e cumprimento, nao pergunta
  t = t.replace(/(?<!\b(?:deu|foi|ta|esta|estou|com) )\b(?:tudo (?:bem|bom|certo|joia|na paz)|como (?:vai|vc esta|voce esta|esta|vao))(?:\s+(?:com (?:voce|vc)|voce|vc|o senhor|irmao|breno))?\s*\?*/g, ' bom ')
  if (/\?|@/.test(t) || /\be agora\b/.test(t)) return 'duvida'
  const palavras = t.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean)
  if (palavras.length === 0) return 'simples' // so emoji ou ponto
  const conhecida = function(p: string) { return CUMPRIMENTO.indexOf(p) >= 0 || CONFIRMA.indexOf(p) >= 0 || NEUTRAS.indexOf(p) >= 0 }
  if (palavras.length > 14 || !palavras.every(conhecida)) return 'duvida'
  if (palavras.some(function(p) { return CONFIRMA.indexOf(p) >= 0 })) return 'simples'
  return palavras.some(function(p) { return CUMPRIMENTO.indexOf(p) >= 0 }) ? 'saudacao' : 'simples'
}

// Para qual passo o fluxo pula quando a pessoa ja escreveu: a primeira mensagem de verdade (as esperas, o modelo "Esta ai?" e a espera da
// resposta so servem para quem ainda nao falou). null = nao da para adiantar (o fluxo ja mandou algo ou nao passa para o Junior).
export function passoDaAbertura(passos: PassoSeq[], stepIndex: number): number | null {
  const i0 = Math.max(0, Number(stepIndex) || 0)
  if (passos.slice(0, i0).some(ehEnvio)) return null
  for (let i = i0; i < passos.length; i++) {
    if (passos[i].tipo === 'ia') return i
    if (ehEnvio(passos[i]) && passos[i].tipo !== 'modelo') return passos.slice(i).some(function(s) { return s.tipo === 'ia' }) ? i : null
  }
  return null
}

// Fluxo adiantado por uma duvida: depois da primeira mensagem (a boas-vindas) vai direto para o Junior. Devolve o passo em que o fluxo deve continuar.
export function passoDepoisDaAbertura(passos: PassoSeq[], idx: number, data: any): number {
  if (!data || !data.adiantado_em || data.duvida !== true || idx <= Number(data.abertura)) return idx
  for (let i = idx; i < passos.length; i++) if (passos[i].tipo === 'ia') return i
  return idx
}

// Mensagem que o proprio fluxo mandou depois de ser adiantado (a boas-vindas): nao conta como resposta ao que a pessoa escreveu
export function ehDoFluxoAdiantado(m: any, desde: string): boolean {
  return m.direction === 'out' && m.type !== 'system' && !m.sent_by && new Date(m.created_at).getTime() >= new Date(desde).getTime()
}

// O Junior le a conversa com a boas-vindas ANTES do que a pessoa escreveu e ficou sem resposta (na ordem real a boas-vindas veio por ultimo,
// e ele acharia que ja foi respondido). linhas: da mais antiga para a mais nova.
export function boasVindasAntes(linhas: any[], desde: string): any[] {
  const doFluxo = linhas.filter(function(m) { return ehDoFluxoAdiantado(m, desde) })
  if (doFluxo.length === 0) return linhas
  const resto = linhas.filter(function(m) { return doFluxo.indexOf(m) < 0 })
  let pos = 0
  for (let i = resto.length - 1; i >= 0; i--) if (resto[i].direction === 'out' && resto[i].type !== 'system') { pos = i + 1; break }
  return resto.slice(0, pos).concat(doFluxo, resto.slice(pos))
}

export function regraAposCompra(p: AposCompra): string {
  const textos = p.naoSairam.map(function(t) { return t.trim() }).filter(Boolean)
  return '# A PESSOA ACABOU DE COMPRAR A MENTORIA\nEla pagou agora ha pouco e a mensagem de boas-vindas acabou de sair. NAO de boas-vindas nem parabens de novo, NAO venda nada, NAO mande link de pagamento e NAO peca comprovante. Responda o que ela escreveu (se foram varias mensagens, responda todas juntas) e diga o proximo passo. O primeiro passo de quem acabou de comprar e ENTRAR na plataforma: para isso siga a regra de "Conta identificada", acima. Se ela so pediu ajuda ou disse que comprou, sem uma pergunta clara, NAO pergunte qual e a duvida: ajude a entrar.'
    + (textos.length ? '\nEstes textos iam sair agora e NAO sairam, porque ela escreveu antes. Se a informacao ajudar na resposta, diga com as suas palavras, sem copiar:\n' + textos.map(function(t) { return '"' + t.replace(/\s+/g, ' ').slice(0, 500) + '"' }).join('\n') : '')
}

// "Me conta qual e a sua duvida", "Como posso te ajudar?": resposta vazia para quem acabou de comprar e pediu ajuda (o modelo faz isso as vezes)
export function soPerguntaADuvida(texto: string): boolean {
  const t = limpar(texto).trim()
  return t.length > 0 && t.length <= 110 && /(?:qual (?:e )?a? ?(?:sua )?duvida|(?:em que|no que|como) (?:eu )?posso (?:te )?ajudar|como (?:eu )?te ajudo|o que voce precisa)/.test(t)
}
