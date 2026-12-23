// Transforma audio em texto (chat do site, WhatsApp e legendas dos criativos).
// 23/12/2026: gpt-transcribe no lugar do whisper-1, que a OpenAI desliga em 26/02/2027.
// O modelo novo recusa o audio se o nome do arquivo nao bater com o formato de verdade (o antigo aceitava),
// entao o formato e lido no comeco do proprio arquivo, e nao no tipo que o aparelho informou.
import { MODELO_TRANSCRICAO } from '@/lib/modelosIA'

const TIPOS: Record<string, string> = { ogg: 'audio/ogg', webm: 'audio/webm', mp4: 'audio/mp4', wav: 'audio/wav', flac: 'audio/flac', mp3: 'audio/mpeg' }

export async function formatoDoAudio(audio: Blob): Promise<string> {
  const b = new Uint8Array(await audio.slice(0, 12).arrayBuffer())
  const letras = String.fromCharCode.apply(null, Array.from(b))
  if (letras.slice(0, 4) === 'OggS') return 'ogg'
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm'
  if (letras.slice(4, 8) === 'ftyp') return 'mp4'
  if (letras.slice(0, 4) === 'RIFF') return 'wav'
  if (letras.slice(0, 4) === 'fLaC') return 'flac'
  if (letras.slice(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'mp3'
  const tipo = String(audio.type || '').toLowerCase()
  return tipo.indexOf('mp4') >= 0 || tipo.indexOf('m4a') >= 0 ? 'mp4' : tipo.indexOf('webm') >= 0 ? 'webm' : tipo.indexOf('ogg') >= 0 ? 'ogg' : tipo.indexOf('wav') >= 0 ? 'wav' : 'mp3'
}

// Audio muito longo (mais de uns 8 minutos) enviado de uma vez perde trechos do meio. Os que chegam assim sao MP3 (audio encaminhado),
// e MP3 pode ser cortado em qualquer ponto: vai em partes de cerca de 1 minuto (na qualidade do
// WhatsApp), todas ao mesmo tempo. Com partes de 5 minutos ainda faltava o comeco de um audio de 15 minutos (teste de 23/12/2026).
const MP3_LONGO = 1.5 * 1024 * 1024
const PARTE = 200 * 1024
const MAX_PARTES = 24

async function enviar(audio: Blob, ext: string, limiteMs: number): Promise<{ texto: string; erro: string }> {
  try {
    const fd = new FormData()
    // slice so troca o tipo, sem copiar o audio na memoria
    fd.append('file', audio.slice(0, audio.size, TIPOS[ext]), 'audio.' + ext)
    fd.append('model', MODELO_TRANSCRICAO)
    fd.append('languages[]', 'pt')
    const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY }, body: fd, signal: AbortSignal.timeout(limiteMs) })
    const j: any = await r.json().catch(function() { return null })
    if (!r.ok) return { texto: '', erro: r.status + ' ' + String(j?.error?.message || '').slice(0, 200) }
    return { texto: String(j?.text || '').trim(), erro: '' }
  } catch (e: any) {
    return { texto: '', erro: String(e?.name || 'erro') }
  }
}

// Devolve o texto ('' quando nao ha fala). Em erro, "erro" traz o motivo tecnico (nunca o conteudo do audio).
export async function transcrever(audio: Blob, limiteMs: number): Promise<{ texto: string; erro: string }> {
  const ext = await formatoDoAudio(audio)
  if (ext !== 'mp3' || audio.size <= MP3_LONGO) return enviar(audio, ext, limiteMs)
  const n = Math.min(MAX_PARTES, Math.ceil(audio.size / PARTE)), passo = Math.ceil(audio.size / n)
  const partes = await Promise.all(Array.from({ length: n }, function(_, k) { return enviar(audio.slice(k * passo, Math.min(audio.size, (k + 1) * passo)), ext, limiteMs) }))
  const falhou = partes.find(function(p) { return p.erro })
  // Uma parte que falhou deixaria um buraco no meio: tenta o audio inteiro
  if (falhou) return enviar(audio, ext, limiteMs)
  return { texto: partes.map(function(p) { return p.texto }).filter(Boolean).join(' '), erro: '' }
}
