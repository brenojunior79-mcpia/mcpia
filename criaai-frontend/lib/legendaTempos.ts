// Descobre em que momento cada palavra da narracao e falada (legendas dos criativos).
// 23/12/2026: so o whisper-1 devolvia o tempo das palavras e a OpenAI desliga ele em 26/02/2027. Agora o tempo sai da onda do audio:
// 1) acha as pausas e divide a fala em trechos de ate uns 2 segundos; 2) transcreve cada trecho; 3) espalha as palavras do trecho
// so onde ha voz. Nos testes ficou a cerca de 0,1 segundo do whisper-1 nas vozes geradas aqui.
import { spawn } from 'child_process'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import { alinharPalavras, type PalavraTempo } from '@/lib/criativoAlinhar'
import { transcrever } from '@/lib/transcricao'
import { caminhoFfmpeg } from '@/lib/waVoz'

const TAXA = 16000 // amostras por segundo
const QUADRO = 160 // 10 ms: tudo aqui e contado em quadros de 10 ms
const TRECHO_MAX = 200 // 2 s
const TRECHO_MIN = 80 // 0,8 s: menor que isso junta com o vizinho
const PAUSA = 15 // 0,15 s sem voz separa dois trechos
const AO_MESMO_TEMPO = 10

type Trecho = { ini: number; fim: number }

// Qualquer formato de audio -> som puro (1 canal, 16 kHz)
async function somPuro(audio: Buffer): Promise<Buffer | null> {
  const ff = caminhoFfmpeg()
  if (!ff) return null
  const base = path.join(os.tmpdir(), 'legenda-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8))
  try {
    await fs.writeFile(base + '.in', audio)
    const ok = await new Promise<boolean>(function(resolve) {
      const p = spawn(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-i', base + '.in', '-vn', '-ac', '1', '-ar', String(TAXA), '-f', 's16le', base + '.pcm'])
      const t = setTimeout(function() { try { p.kill('SIGKILL') } catch (e) {} resolve(false) }, 40000)
      p.on('error', function() { clearTimeout(t); resolve(false) })
      p.on('close', function(code) { clearTimeout(t); resolve(code === 0) })
    })
    return ok ? await fs.readFile(base + '.pcm') : null
  } catch (e) {
    return null
  } finally {
    fs.unlink(base + '.in').catch(function() {})
    fs.unlink(base + '.pcm').catch(function() {})
  }
}

function paraWav(pcm: Buffer): Blob {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(TAXA, 24); h.writeUInt32LE(TAXA * 2, 28)
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  return new Blob([h as any, pcm as any], { type: 'audio/wav' })
}

// Volume de cada quadro e se ha voz nele (o limite se ajusta ao proprio audio)
function ondeHaVoz(pcm: Buffer): { volume: number[]; voz: boolean[] } {
  const volume: number[] = []
  for (let i = 0; (i + 1) * QUADRO * 2 <= pcm.length; i++) {
    let soma = 0
    for (let j = 0; j < QUADRO; j++) { const v = pcm.readInt16LE((i * QUADRO + j) * 2) / 32768; soma += v * v }
    volume.push(10 * Math.log10(soma / QUADRO + 1e-10))
  }
  const ordem = volume.slice().sort(function(a, b) { return a - b })
  const baixo = ordem[Math.floor(ordem.length * 0.1)] || -100
  const alto = ordem[Math.floor(ordem.length * 0.9)] || -100
  const limite = alto - Math.min(28, Math.max(10, 0.6 * (alto - baixo)))
  return { volume, voz: volume.map(function(v) { return v > limite && v > -70 }) }
}

function dividirNasPausas(volume: number[], voz: boolean[]): Trecho[] {
  const falas: Trecho[] = []
  let ini = -1, ultimo = -1
  voz.forEach(function(v, i) {
    if (!v) return
    if (ini < 0) ini = i
    else if (i - ultimo > PAUSA) { falas.push({ ini, fim: ultimo + 1 }); ini = i }
    ultimo = i
  })
  if (ini >= 0) falas.push({ ini, fim: ultimo + 1 })
  // Fala longa sem pausa: corta no ponto mais baixo perto do meio (quase sempre entre duas palavras)
  const cortar = function(t: Trecho): Trecho[] {
    const tam = t.fim - t.ini
    if (tam <= TRECHO_MAX) return [t]
    let corte = t.ini + Math.floor(tam / 2), menor = Infinity
    for (let i = t.ini + Math.floor(tam * 0.3); i < t.ini + Math.floor(tam * 0.7); i++) {
      const v = volume[i - 2] + volume[i - 1] + volume[i] + volume[i + 1] + volume[i + 2]
      if (v < menor) { menor = v; corte = i }
    }
    return cortar({ ini: t.ini, fim: corte }).concat(cortar({ ini: corte, fim: t.fim }))
  }
  const lista: Trecho[] = []
  falas.flatMap(cortar).forEach(function(t) {
    const ant = lista[lista.length - 1]
    const curto = !!ant && (t.fim - t.ini < TRECHO_MIN || ant.fim - ant.ini < TRECHO_MIN)
    if (ant && curto && t.fim - ant.ini <= TRECHO_MAX + 100) ant.fim = t.fim
    else lista.push(t)
  })
  return lista
}

// Espalha as palavras do trecho em proporcao ao tamanho de cada uma, contando so os quadros com voz
function espalharNaVoz(palavras: string[], t: Trecho, voz: boolean[]): PalavraTempo[] {
  const quadros: number[] = []
  for (let i = t.ini; i < t.fim; i++) if (voz[i]) quadros.push(i)
  if (!palavras.length || !quadros.length) return []
  const n = quadros.length
  const pesos = palavras.map(function(p) { return p.replace(/[^\p{L}\p{N}]/gu, '').length + 2 })
  const total = pesos.reduce(function(a, b) { return a + b }, 0)
  let antes = 0
  return palavras.map(function(p, i) {
    const a = quadros[Math.min(n - 1, Math.floor(antes / total * n))]
    antes += pesos[i]
    const b = quadros[Math.min(n - 1, Math.max(0, Math.ceil(antes / total * n) - 1))]
    return { word: p, start: a / 100, end: (b + 1) / 100 }
  })
}

// Ajuste fino: a legenda nao pode aparecer antes da fala
function esperarAVoz(palavras: PalavraTempo[], voz: boolean[], duracao: number) {
  palavras.forEach(function(p, i) {
    const teto = i < palavras.length - 1 ? palavras[i + 1].start : duracao
    let q = Math.round(p.start * 100)
    // Palavra no meio de uma pausa: espera a voz voltar
    if (!voz[q] && !voz[q + 1]) while (q < voz.length && !voz[q]) q++
    // Primeira palavra depois de virgula ou ponto, com uma pausa entre ela e a seguinte: a fala dela vem depois da pausa
    if (i > 0 && /[.,!?;:]["')]*$/.test(palavras[i - 1].word) && !/[.,!?;:]["')]*$/.test(p.word)) {
      let mudo = 0
      for (let k = q; k < Math.min(voz.length, Math.round(teto * 100)); k++) {
        if (!voz[k]) mudo++
        else { if (mudo > PAUSA) q = k; mudo = 0 }
      }
    }
    if (q / 100 <= p.start) return
    p.start = Math.min(q / 100, teto)
    p.end = Math.max(p.end, p.start + 0.05)
  })
}

// "texto" = narracao escrita pela pessoa (vazio quando ela enviou o proprio audio). Devolve null se nao conseguir ler o audio.
export async function temposDaNarracao(audio: Buffer, texto: string): Promise<{ palavras: PalavraTempo[]; duracao: number } | null> {
  const pcm = await somPuro(audio)
  if (!pcm || pcm.length < TAXA) return null
  const duracao = pcm.length / 2 / TAXA
  const { volume, voz } = ondeHaVoz(pcm)
  const lista = dividirNasPausas(volume, voz)
  if (!lista.length) return { palavras: [], duracao }

  const silencio = Buffer.alloc(TAXA * 2 * 0.2)
  const textos: string[] = new Array(lista.length).fill('')
  let proximo = 0, falhas = 0
  const trabalhar = async function() {
    while (proximo < lista.length) {
      const i = proximo++
      const de = Math.max(0, lista[i].ini - 8) * QUADRO * 2, ate = Math.min(pcm.length, (lista[i].fim + 8) * QUADRO * 2)
      const wav = paraWav(Buffer.concat([silencio, pcm.subarray(de, ate), silencio]))
      let r = await transcrever(wav, 20000)
      if (r.erro) r = await transcrever(wav, 20000)
      if (r.erro) { falhas++; console.error('[legendas] trecho nao transcrito:', r.erro) }
      textos[i] = r.texto
    }
  }
  const [inteiro] = await Promise.all([
    texto.trim() ? Promise.resolve({ texto: texto.trim(), erro: '' }) : transcrever(paraWav(pcm), 60000),
    ...Array.from({ length: Math.min(AO_MESMO_TEMPO, lista.length) }, trabalhar),
  ])
  if (falhas > lista.length / 3) return null

  const medidas = lista.flatMap(function(t, i) {
    return espalharNaVoz(textos[i].split(/\s+/).filter(function(p) { return /[\p{L}\p{N}]/u.test(p) }), t, voz)
  })
  const palavras = alinharPalavras(inteiro.texto || textos.join(' '), medidas, duracao, lista[lista.length - 1].fim / 100)
  esperarAVoz(palavras, voz, duracao)
  return { palavras, duracao }
}
