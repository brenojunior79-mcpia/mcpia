// LEITURA PELO SENTIDO (27/12/2026, caso Elica): quem gerou o Pix escreveu "eu imaginei ter o valor na conta, mas nao tinha" e o Junior so se
// despediu, porque o desconto de R$ 197 dependia de uma lista de frases (lib/juniorDesconto.ts) e essa nao estava nela. Ja tinha acontecido
// com o Josiel e o Eneas. Agora, quando a lista nao reconhece a frase, uma IA le a conversa e diz se falta dinheiro AGORA.
// So e usada para quem pode receber o desconto e ainda nao recebeu a oferta. Se ela falhar ou demorar, vale a lista, como antes.
import { MODELO_TEXTO, limites } from '@/lib/modelosIA'
import { conversaParaLeitura, type LeituraDesconto } from '@/lib/juniorDesconto'

export const INSTRUCAO_LEITURA = `Voce le conversas de WhatsApp de pessoas que comecaram a comprar uma mentoria de R$ 297 (geraram um Pix ou tiveram o cartao recusado) e ainda nao pagaram.
Diga o que a pessoa esta dizendo AGORA, ou seja, nas mensagens marcadas como AGORA. O que vem antes serve so para entender o assunto.
Elas escrevem com erros, e o corretor ou o audio troca palavras (ex.: "internar o dinheiro" = "inteirar o dinheiro"; "saudo" = "saldo"). Entenda pelo sentido, nao pelas palavras.

Responda so um JSON: {"momento": "falta_dinheiro"} ou {"momento": "quer_pagar"} ou {"momento": "outro"}

falta_dinheiro: o que impede a compra agora e o dinheiro. Ela nao tem, nao tinha ou gastou o dinheiro, o saldo ou o limite; achou que tinha e nao tinha; precisa juntar, inteirar ou esperar receber; esta sem trabalho ou apertada; ganha pouco e nao sobra; ou so pode pagar um valor menor. Vale mesmo que ela diga que quer muito e que vai comprar depois, quando tiver o dinheiro, e mesmo que faca outra pergunta junto. "Hoje eu nao tenho", "so vou ter amanha", "so posso dia 15" e "estou esperando entrar o dinheiro" (mesmo que complete com "ate amanha faco") tambem contam: ela nao tem agora.
SE ELA DISSER QUANTO TEM, FACA A CONTA: a mentoria custa R$ 297. Quem tem R$ 297 ou mais (ex.: "so estou com 430 na conta") TEM o valor: nunca e falta_dinheiro, mesmo que diga que esta com medo de pagar ou que o dinheiro vai fazer falta depois (responda outro). Quem tem menos que R$ 297 (ex.: "so tenho 80 reais") nao tem o valor: e falta_dinheiro.

quer_pagar: ela quer continuar a compra ou pagar o valor normal: pede o link, a chave ou como paga, diz que vai pagar agora, hoje ou em um dia marcado, SEM dizer que falta dinheiro ("ate amanha eu faco", "mais tarde eu pago", "dia 8 me manda o link"). Se antes faltava e agora ela diz que conseguiu o dinheiro, tambem e quer_pagar.

outro: qualquer outra coisa. Exemplos: cumprimento, agradecimento, "ok"; acha caro, acha o valor alto ou pede desconto, promocao ou valor menor, SEM dizer que nao tem o dinheiro; tem medo de gastar ou diz so que o valor vai fazer falta; "agora nao da", "nao vai dar" ou "fica pra proxima", sem dizer que e por dinheiro; duvida sobre a mentoria ou sobre a forma de pagamento (parcelar, boleto, nao ter cartao); o Pix venceu, deu erro ou o cartao nao passou, sem ela dizer que falta dinheiro ou limite; "nao consegui pagar", "nao estou conseguindo fazer o pagamento" ou "nao deu certo", sem dizer o motivo (pode ser erro na pagina); falta de tempo, doenca, viagem, computador; medo de golpe; vai pensar, orar ou falar com alguem; ja pagou ou ja e aluna; dinheiro de outro assunto (quer ganhar dinheiro, investir em anuncio, perdeu dinheiro em outro curso, quer o dinheiro de volta); pedido de contato, Instagram ou grupo.

Mensagem curta ("nao", "sim", "pode ser", "ok"): so e falta_dinheiro se ela esta respondendo a uma pergunta NOSSA que fala de dinheiro ou de valor (ex.: NOS: "Faltou o valor?" PESSOA: "Sim"). Senao, e outro.
Na duvida entre falta_dinheiro e outra opcao, responda a outra opcao.`

export async function lerMomentoDoDesconto(linhasAsc: any[], timeoutMs: number = 9000): Promise<LeituraDesconto | ''> {
  const texto = conversaParaLeitura(linhasAsc)
  if (!texto || !process.env.OPENAI_API_KEY) return ''
  for (let vez = 0; vez < 2; vez++) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODELO_TEXTO, ...limites(60), response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: INSTRUCAO_LEITURA }, { role: 'user', content: texto }],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      })
      const j: any = await resp.json().catch(function() { return null })
      if (!resp.ok) { console.error('[desconto-leitura] ' + resp.status + ' ' + String(j?.error?.code || j?.error?.type || '')); continue }
      const m = String(j?.choices?.[0]?.message?.content || '').match(/falta_dinheiro|quer_pagar|outro/)
      if (m) return m[0] as LeituraDesconto
    } catch (e: any) { console.error('[desconto-leitura] falhou:', String(e?.name || 'erro').slice(0, 60)) }
  }
  return ''
}
