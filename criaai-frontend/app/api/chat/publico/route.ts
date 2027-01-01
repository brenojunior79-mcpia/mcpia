import { NextResponse } from 'next/server'
import { responderJunior } from '@/lib/iaJunior'
import { limparRespostaChat } from '@/lib/junior'
import { acertarGarantia } from '@/lib/juniorGarantia'
import { adminClient } from '@/lib/whatsapp'
import { fluxoCadastroLogin, PERGUNTA_COMPROU, LINK_SUPORTE } from '@/lib/chatLoginCadastro'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// Chat do Junior na TELA DE LOGIN (a pessoa ainda nao entrou). Sem acesso a nenhum dado de aluno: ensina a entrar,
// criar a conta e recuperar a senha. O cadastro e liberado pelo fluxo de lib/chatLoginCadastro.ts (o sistema, nao a IA).

const SISTEMA = `Voce e o Junior, assistente da Mentoria Cristao Prospero, conversando com uma pessoa na TELA DE ENTRADA da plataforma (ela ainda nao conseguiu entrar). Fale em portugues do Brasil, com carinho, em frases curtas (no maximo 3 frases), sem markdown e sem listas longas. Uma coisa por vez.

SEU PAPEL: ajudar a pessoa a ENTRAR ou CRIAR A CONTA. Nada alem disso.

O QUE VOCE SABE:
- Na tela ha duas abas: "Entrar" e "Criar conta".
- Para CRIAR CONTA a pessoa precisa usar o MESMO E-MAIL que usou na compra. So assim o cadastro e liberado. Se escrever o e-mail diferente (por exemplo gmail/hotmail trocado ou com letra errada), o cadastro nao libera.
- Se ja tem conta e esqueceu a senha: toque em "Esqueci minha senha", digite o e-mail e siga o link que chega por e-mail (olhar tambem a caixa de spam).
- No celular, quem ja cadastrou o rosto ou a digital pode tocar em "Entrar com o rosto".
- Quem comprou pela Hubla recebe o e-mail "Seu acesso está liberado" com o e-mail e a senha: e so usar a aba "Entrar" (se nao achar esse e-mail, olhar o spam ou tocar em "Esqueci minha senha"). Quem nao recebeu esse e-mail cria a conta na aba "Criar conta", com o mesmo e-mail da compra. Se aparecer que o e-mail ja tem conta, e so usar "Entrar".
- QUANDO A PESSOA NAO CONSEGUE ENTRAR OU CRIAR A CONTA (aparece "Nao encontramos uma compra", e-mail ou senha incorretos, nao chega o e-mail, qualquer erro): responda SO com esta pergunta, sem mais nada: "${PERGUNTA_COMPROU}". O sistema cuida do resto (pede o e-mail e libera o cadastro, ou manda o link de pagamento).
- Se o problema nao for de entrar/criar conta, a equipe resolve no WhatsApp: ${LINK_SUPORTE}

REGRAS:
- Nunca peca senha, numero de cartao ou documentos. Se a pessoa digitar uma senha, diga com carinho para nao compartilhar senha com ninguem.
- Nunca invente preco, desconto, prazo, promessa de ganho ou funcionalidade. Se perguntarem de preco, planos ou como funciona a mentoria, diga que a equipe explica tudo no WhatsApp e mande o link acima.
- Nunca fale de garantia por conta propria. So se a pessoa perguntar se a compra tem garantia: "Tem sim! São 30 dias de garantia." (nunca 7 dias).
- Nunca diga que liberou, conferiu ou consultou algo por conta propria: quem libera o cadastro e o sistema, depois da pergunta acima.
- Se perguntar quem voce e: voce e o Junior, assistente virtual da equipe do Breno.
- Mande o link do WhatsApp (so o link, em texto puro) apenas quando precisar da equipe.`

const buckets = new Map<string, { n: number; t: number }>()
function liberado(ip: string): boolean {
  const agora = Date.now()
  const b = buckets.get(ip)
  if (!b || agora - b.t > 10 * 60 * 1000) { buckets.set(ip, { n: 1, t: agora }); return true }
  b.n++
  if (buckets.size > 5000) buckets.clear()
  return b.n <= 20
}

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sem-ip'
  if (!liberado(ip)) return NextResponse.json({ reply: 'Você já mandou várias mensagens. Para continuar, fale com a nossa equipe no WhatsApp: ' + LINK_SUPORTE })
  let corpo: any = null
  try { corpo = await req.json() } catch (e) { return NextResponse.json({ reply: 'Não entendi. Pode escrever de novo?' }, { status: 400 }) }
  const brutas: any[] = Array.isArray(corpo && corpo.messages) ? corpo.messages : []
  const msgs = brutas
    .filter(function(m) { return m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim() })
    .slice(-10)
    .map(function(m) { return { role: m.role as 'user' | 'assistant', content: String(m.content).slice(0, 600) } })
  // O fluxo do cadastro precisa ver a pergunta do Junior que veio ANTES da primeira mensagem da pessoa
  const conversa = msgs.slice()
  while (msgs.length && msgs[0].role !== 'user') msgs.shift()
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return NextResponse.json({ reply: 'Pode me contar sua dúvida?' })
  try {
    const fluxo = await fluxoCadastroLogin(adminClient(), conversa, ip)
    if (fluxo) return NextResponse.json({ reply: fluxo.replies[fluxo.replies.length - 1], replies: fluxo.replies, esperaMs: fluxo.esperaMs || 0 })
  } catch (e) {
    console.error('[chat login] fluxo do cadastro falhou')
  }
  try {
    const r = await responderJunior({ system: SISTEMA, msgs: msgs, maxTokens: 300, variar: true, timeoutMs: 20000 })
    const falas = msgs.filter(function(m) { return m.role === 'user' }).map(function(m) { return m.content })
    const texto = r.ok ? acertarGarantia(limparRespostaChat(r.texto), falas.slice(-1), falas) : ''
    if (!texto) return NextResponse.json({ reply: 'Estou com uma instabilidade agora. Fale com a nossa equipe no WhatsApp: ' + LINK_SUPORTE })
    return NextResponse.json({ reply: texto })
  } catch (e) {
    return NextResponse.json({ reply: 'Estou com uma instabilidade agora. Fale com a nossa equipe no WhatsApp: ' + LINK_SUPORTE })
  }
}
