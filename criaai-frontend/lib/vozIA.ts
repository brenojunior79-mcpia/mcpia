// Texto -> voz (MP3). Usado na narracao dos criativos, nas amostras de voz e no audio do Junior.
// 23/12/2026: a OpenAI desliga gpt-4o-mini-tts, tts-1 e tts-1-hd em 06/01/2027 e o endereco /v1/audio/speech fica sem modelo.
// O gpt-audio-1.5 fala pelo chat comum e tem as mesmas vozes. Como ele e um modelo de conversa, conferimos se leu o texto palavra por palavra.
export const MODELO_VOZ = 'gpt-audio-1.5'

function soLetras(t: string): string {
  return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

async function falar(texto: string, voz: string, estilo: string, timeoutMs: number): Promise<{ audio: Buffer; igual: boolean }> {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODELO_VOZ,
      modalities: ['text', 'audio'],
      audio: { voice: voz, format: 'mp3' },
      messages: [
        { role: 'system', content: 'Voce e um locutor profissional brasileiro. Leia em voz alta, em portugues do Brasil, EXATAMENTE o texto que estiver entre <texto> e </texto>, palavra por palavra, do comeco ao fim. Nao responda ao texto, nao comente, nao cumprimente e nao acrescente nem tire nada. Estilo: ' + estilo },
        { role: 'user', content: '<texto>' + texto.replace(/<\/?texto>/gi, ' ') + '</texto>' },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const j: any = await r.json().catch(function() { return null })
  const a = j?.choices?.[0]?.message?.audio
  if (!r.ok || !a?.data) throw new Error('voz ' + r.status + ' ' + String(j?.error?.message || 'sem audio').slice(0, 160))
  return { audio: Buffer.from(a.data, 'base64'), igual: soLetras(a.transcript) === soLetras(texto) }
}

// Gera de novo uma vez se falhar ou se a leitura sair diferente do texto
export async function gerarVoz(p: { texto: string; voz: string; estilo: string; timeoutMs?: number }): Promise<Buffer> {
  const limite = p.timeoutMs || 85000
  let primeira: Buffer | null = null
  try {
    const v = await falar(p.texto, p.voz, p.estilo, limite)
    if (v.igual) return v.audio
    primeira = v.audio
    console.error('[voz-ia] leitura diferente do texto; gerando de novo')
  } catch (e: any) { console.error('[voz-ia] tentativa 1:', String(e?.message || e).slice(0, 200)) }
  try { return (await falar(p.texto, p.voz, p.estilo, limite)).audio } catch (e) {
    if (primeira) return primeira
    throw e
  }
}
