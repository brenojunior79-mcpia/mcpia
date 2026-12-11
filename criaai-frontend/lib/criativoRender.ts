// Montagem do criativo no navegador do aluno (ffmpeg.wasm):
// junta os videos, a narracao, a musica de fundo e queima as legendas no MP4 final.
import { FFmpeg } from '@ffmpeg/ffmpeg'

export type Palavra = { word: string; start: number; end: number }
export type Formato = '9:16' | '1:1' | '16:9'
export type EstiloLegenda = 'amarelo' | 'branco'

export const DIMENSOES: Record<Formato, { w: number; h: number }> = {
  '9:16': { w: 720, h: 1280 },
  '1:1': { w: 720, h: 720 },
  '16:9': { w: 1280, h: 720 },
}

export type OpcoesRender = {
  clipes: Blob[]
  narracao: Blob
  duracaoNarracao: number // segundos
  musica?: Blob | null
  volumeMusica: number // 0 a 1
  palavras: Palavra[] | null // null = sem legenda
  mockup?: Blob | null // imagem do produto (mockup) que aparece no final, na chamada para comprar
  avatar?: { imagens: { nome: string; dados: Uint8Array }[]; lista: string } | null // avatar no canto (UGC)
  estiloLegenda: EstiloLegenda
  onProgresso: (fracao: number, etapa: string) => void
}

// Regra do criativo: cada video fica pelo menos 4 segundos na tela, com transicao entre eles
export const SEGUNDOS_MIN_POR_VIDEO = 4
export const DURACAO_TRANSICAO = 0.6
const TRANSICOES = ['slideleft', 'circleopen', 'smoothleft', 'zoomin', 'wipeleft', 'slideup', 'fade', 'radial', 'smoothup', 'dissolve']
export function videosQueCabem(duracaoNarracao: number, quantos: number): number {
  const total = Math.max(3, duracaoNarracao + 0.5)
  return Math.max(1, Math.min(quantos, Math.floor(total / SEGUNDOS_MIN_POR_VIDEO)))
}

let ffmpegPronto: FFmpeg | null = null

// Nao deixa uma etapa travar para sempre (o aluno ficava parado em 93%)
export function comLimite<T>(p: Promise<T>, ms: number, aoEstourar?: () => void, mensagem?: string): Promise<T> {
  return new Promise<T>(function(ok, falha) {
    const t = setTimeout(function() { aoEstourar && aoEstourar(); falha(new Error(mensagem || 'O seu computador demorou demais nesta etapa. Feche as outras abas e programas abertos e tente de novo.')) }, ms)
    p.then(function(v) { clearTimeout(t); ok(v) }, function(e) { clearTimeout(t); falha(e) })
  })
}

const MSG_EDITOR_LENTO = 'O editor de vídeo demorou demais para abrir. Isso acontece com internet lenta ou computador mais antigo. Feche as outras abas e programas abertos e tente de novo (de preferência no Wi-Fi).'

// Baixa o arquivo do editor (32 MB) mostrando a porcentagem. Antes o download entrava no limite de 60 s e,
// com internet lenta, o aluno via "Demorou demais" sem saber o motivo (caso Sidney, 11/12/2026).
let wasmBaixado: string | null = null
async function baixarEditor(onEtapa?: (t: string) => void): Promise<string> {
  if (wasmBaixado) return wasmBaixado
  const ctrl = new AbortController()
  let ultimo = Date.now()
  // So desiste se o download ficar 90 s parado (internet lenta mas andando continua)
  const vigia = setInterval(function() { if (Date.now() - ultimo > 90000) ctrl.abort() }, 5000)
  try {
    const r = await fetch('/ffmpeg/ffmpeg-core.wasm', { signal: ctrl.signal })
    if (!r.ok || !r.body) throw new Error('falha')
    // A Vercel manda o arquivo compactado e sem o tamanho: usa o tamanho conhecido (public/ffmpeg/ffmpeg-core.wasm)
    const total = r.headers.get('content-encoding') ? 32232419 : Number(r.headers.get('content-length') || 32232419)
    const leitor = r.body.getReader()
    const partes: Uint8Array[] = []
    let recebido = 0
    for (;;) {
      const { done, value } = await leitor.read()
      if (done) break
      if (value) { partes.push(value); recebido += value.length; ultimo = Date.now() }
      if (onEtapa) onEtapa('Baixando o editor de vídeo (só na primeira vez)' + (total ? ': ' + Math.min(99, Math.round(recebido * 100 / total)) + '%' : '...'))
    }
    wasmBaixado = URL.createObjectURL(new Blob(partes as any, { type: 'application/wasm' }))
    return wasmBaixado
  } catch (e) {
    throw new Error('A internet está lenta e o editor de vídeo não terminou de baixar. Tente de novo com uma internet mais rápida (de preferência Wi-Fi).')
  } finally { clearInterval(vigia) }
}

export async function carregarEditor(onEtapa?: (t: string) => void): Promise<FFmpeg> {
  if (ffmpegPronto) return ffmpegPronto
  onEtapa && onEtapa('Carregando o editor (so na primeira vez)...')
  const wasmURL = await baixarEditor(onEtapa)
  onEtapa && onEtapa('Abrindo o editor de vídeo...')
  const ff = new FFmpeg()
  // Arquivo ja baixado: abrir leva poucos segundos. Em computador fraco damos ate 2 minutos.
  await comLimite(ff.load({ coreURL: '/ffmpeg/ffmpeg-core.js', wasmURL: wasmURL }), 120000, function() { try { ff.terminate() } catch (e) {} }, MSG_EDITOR_LENTO)
  ffmpegPronto = ff
  return ff
}

function tempoAss(s: number) {
  const t = Math.max(0, s)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const sec = t - h * 3600 - m * 60
  const cs = Math.min(99, Math.round((sec - Math.floor(sec)) * 100))
  return h + ':' + String(m).padStart(2, '0') + ':' + String(Math.floor(sec)).padStart(2, '0') + '.' + String(cs).padStart(2, '0')
}

function limpaPalavra(w: string) {
  return w.replace(/[{}\\]/g, '').replace(/\s+/g, ' ').trim()
}

// Agrupa as palavras em blocos curtos (ate 3 palavras, quebra em pontuacao ou pausa longa)
export function agruparPalavras(palavras: Palavra[]): Palavra[][] {
  const grupos: Palavra[][] = []
  let atual: Palavra[] = []
  palavras.forEach(function(p, i) {
    const w = limpaPalavra(p.word)
    if (!w) return
    atual.push({ word: w, start: p.start, end: p.end })
    const prox = palavras[i + 1]
    const fimFrase = /[.!?,;:]$/.test(w)
    const pausa = prox ? prox.start - p.end > 0.6 : true
    if (atual.length >= 3 || fimFrase || pausa) { grupos.push(atual); atual = [] }
  })
  if (atual.length) grupos.push(atual)
  return grupos
}

export function gerarAss(palavras: Palavra[], w: number, h: number, estilo: EstiloLegenda, comAvatar = false): string {
  const tam = Math.round(w * (w > h ? 0.05 : 0.075))
  // com avatar no canto, a legenda sobe um pouco para nao ficar por cima dele
  const margemV = Math.round(h * (w > h ? 0.1 : comAvatar ? 0.3 : 0.2))
  const destaque = estilo === 'amarelo' ? '&H0000FFFF&' : '&H00FFFFFF&' // BGR: amarelo = 00FFFF
  const normal = '&H00FFFFFF&'
  const linhas: string[] = []
  linhas.push('[Script Info]', 'ScriptType: v4.00+', 'PlayResX: ' + w, 'PlayResY: ' + h, 'WrapStyle: 2', '')
  linhas.push('[V4+ Styles]')
  linhas.push('Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding')
  linhas.push('Style: Default,Montserrat ExtraBold,' + tam + ',&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,' + Math.max(4, Math.round(tam / 9)) + ',0,2,40,40,' + margemV + ',1')
  linhas.push('', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text')
  const grupos = agruparPalavras(palavras)
  grupos.forEach(function(g, gi) {
    const inicioProx = gi < grupos.length - 1 ? grupos[gi + 1][0].start : Infinity
    g.forEach(function(p, i) {
      const ini = p.start
      const fim = i < g.length - 1 ? g[i + 1].start : Math.min(Math.max(p.end, p.start + 0.2) + 0.12, inicioProx)
      const texto = g.map(function(q, j) {
        const t = q.word.toUpperCase()
        return j === i ? '{\\c' + destaque + '}' + t + '{\\c' + normal + '}' : t
      }).join(' ')
      linhas.push('Dialogue: 0,' + tempoAss(ini) + ',' + tempoAss(fim) + ',Default,,0,0,0,,' + texto)
    })
  })
  return linhas.join('\n') + '\n'
}

export function duracaoDoAudio(blob: Blob): Promise<number> {
  return new Promise(function(resolve, reject) {
    const url = URL.createObjectURL(blob)
    const a = new Audio()
    a.preload = 'metadata'
    a.onloadedmetadata = function() { const d = a.duration; URL.revokeObjectURL(url); isFinite(d) && d > 0 ? resolve(d) : reject(new Error('duracao invalida')) }
    a.onerror = function() { URL.revokeObjectURL(url); reject(new Error('audio invalido')) }
    a.src = url
    setTimeout(function() { reject(new Error('Não consegui ler o áudio. Tente outro arquivo.')) }, 15000)
  })
}

async function bytes(b: Blob): Promise<Uint8Array> {
  return new Uint8Array(await b.arrayBuffer())
}

export async function montarCriativo(ff: FFmpeg, o: OpcoesRender): Promise<Blob> {
  const { w, h } = DIMENSOES['9:16'] // so Reels
  if (!o.clipes.length) throw new Error('Escolha pelo menos um video.')
  const total = Math.max(3, o.duracaoNarracao + 0.5)
  // Cada video com no minimo 4 s: se tiver video demais para o tamanho da narracao, os ultimos ficam de fora
  const n = videosQueCabem(o.duracaoNarracao, o.clipes.length)
  const seg = total / n
  const d = n > 1 ? Math.min(DURACAO_TRANSICAO, seg / 3) : 0
  const arquivos: string[] = []
  const grava = async function(nome: string, dados: Uint8Array | string) { await comLimite(ff.writeFile(nome, dados as any), 45000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null }); arquivos.push(nome) }

  let ultimoSinal = Date.now()
  const aoLog = function(e: { message: string }) {
    ultimoSinal = Date.now()
    const m = /time=(\d+):(\d+):(\d+\.?\d*)/.exec(e.message)
    if (m) {
      const t = parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3])
      o.onProgresso(Math.min(0.99, t / total), 'Montando o video...')
    }
  }
  ff.on('log', aoLog)
  try {
    o.onProgresso(0, 'Preparando arquivos...')
    for (let i = 0; i < n; i++) await grava('c' + i + '.vid', await bytes(o.clipes[i]))
    await grava('narr.aud', await bytes(o.narracao))
    const temMusica = !!o.musica
    if (o.musica) await grava('musica.aud', await bytes(o.musica))

    const comLegenda = !!(o.palavras && o.palavras.length)
    if (comLegenda) {
      try { await ff.createDir('/fonts') } catch (e) {}
      const fonte = new Uint8Array(await (await fetch('/fonts/Montserrat-ExtraBold.ttf')).arrayBuffer())
      await comLimite(ff.writeFile('/fonts/Montserrat-ExtraBold.ttf', fonte), 30000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null }); arquivos.push('/fonts/Montserrat-ExtraBold.ttf')
      await grava('legenda.ass', gerarAss(o.palavras as Palavra[], w, h, o.estiloLegenda, !!o.avatar))
    }

    const temAvatar = !!(o.avatar && o.avatar.imagens.length)
    if (o.avatar && temAvatar) {
      for (const im of o.avatar.imagens) await grava(im.nome, im.dados)
      await grava('avatar.txt', o.avatar.lista)
    }

    const args: string[] = []
    // Cada video (menos o ultimo) fica um pouquinho mais longo para caber a transicao
    for (let i = 0; i < n; i++) args.push('-stream_loop', '-1', '-t', (seg + (i < n - 1 ? d : 0)).toFixed(3), '-i', 'c' + i + '.vid')
    args.push('-i', 'narr.aud')
    if (temMusica) args.push('-stream_loop', '-1', '-i', 'musica.aud')
    if (temAvatar) args.push('-f', 'concat', '-safe', '0', '-i', 'avatar.txt')
    const temMockup = !!o.mockup
    const iMock = n + 1 + (temMusica ? 1 : 0) + (temAvatar ? 1 : 0)
    if (o.mockup) { await grava('mockup.img', await bytes(o.mockup)); args.push('-loop', '1', '-t', total.toFixed(3), '-i', 'mockup.img') }

    const f: string[] = []
    for (let i = 0; i < n; i++) {
      f.push('[' + i + ':v]scale=' + w + ':' + h + ':force_original_aspect_ratio=increase,crop=' + w + ':' + h + ',setsar=1,fps=30,format=yuv420p[v' + i + ']')
    }
    // Transicoes entre os videos (cada troca usa um efeito diferente)
    if (n === 1) f.push('[v0]null[vx]')
    else {
      let ant = 'v0'
      for (let i = 1; i < n; i++) {
        const sai = i === n - 1 ? 'vx' : 'x' + i
        f.push('[' + ant + '][v' + i + ']xfade=transition=' + TRANSICOES[(i - 1) % TRANSICOES.length] + ':duration=' + d.toFixed(3) + ':offset=' + (i * seg).toFixed(3) + '[' + sai + ']')
        ant = sai
      }
    }
    // Mockup do produto no final (chamada para comprar): entra com um fade nos ultimos segundos
    if (temMockup) {
      const durMock = Math.min(4, Math.max(2, total * 0.3))
      const iniMock = Math.max(0, total - durMock)
      f.push('[' + iMock + ':v]format=rgba,scale=' + Math.round(w * 0.72) + ':-1,fade=t=in:st=' + iniMock.toFixed(2) + ':d=0.5:alpha=1[mk]')
      f.push('[vx][mk]overlay=(W-w)/2:(H-h)/2-' + Math.round(h * 0.06) + ':enable=gte(t\\,' +iniMock.toFixed(2) + '):format=auto[vc]')
    } else f.push('[vx]null[vc]')
    const iAv = n + 1 + (temMusica ? 1 : 0)
    const tamAv = 230
    f.push(comLegenda ? '[vc]subtitles=legenda.ass:fontsdir=/fonts[vs]' : '[vc]null[vs]')
    if (temAvatar) {
      f.push('[' + iAv + ':v]format=rgba,scale=' + tamAv + ':' + tamAv + ',fps=30[av]')
      f.push('[vs][av]overlay=W-w-34:H-h-120:format=auto[vout]')
    } else {
      f.push('[vs]null[vout]')
    }

    const iN = n
    const fade = 'afade=t=out:st=' + Math.max(0, total - 1.5).toFixed(2) + ':d=1.5'
    if (temMusica) {
      const vm = Math.min(1, Math.max(0, o.volumeMusica))
      f.push('[' + iN + ':a]aresample=44100,apad,volume=2[na]')
      f.push('[' + (iN + 1) + ':a]aresample=44100,volume=' + (2 * vm).toFixed(3) + '[ma]')
      f.push('[na][ma]amix=inputs=2:duration=first:dropout_transition=0,' + fade + '[aout]')
    } else {
      f.push('[' + iN + ':a]aresample=44100,apad,' + fade + '[aout]')
    }

    args.push('-filter_complex', f.join(';'), '-map', '[vout]', '-map', '[aout]',
      '-t', total.toFixed(3), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '27', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-y', 'saida.mp4')

    o.onProgresso(0.02, 'Montando o video...')
    // Computador mais fraco monta mais devagar: so desiste se a montagem ficar 3 minutos sem avancar (antes eram 4 minutos no total
    // para um video curto, e o aluno com computador antigo via "Demorou demais" no meio). Limite maximo: 40 minutos.
    ultimoSinal = Date.now()
    let execFim = function() {}
    const parou = new Promise<never>(function(_ok, falha) {
      const inicio = Date.now()
      const vigia = setInterval(function() {
        const agora = Date.now()
        if (agora - ultimoSinal > 180000 || agora - inicio > 2400000) {
          clearInterval(vigia)
          try { ff.terminate() } catch (e) {}
          ffmpegPronto = null
          falha(new Error('Seu computador demorou demais para montar o vídeo. Feche as outras abas e programas abertos e tente de novo. Se continuar, escolha menos vídeos ou desligue as legendas.'))
        }
      }, 5000)
      execFim = function() { clearInterval(vigia) }
    })
    const code = await Promise.race([ff.exec(args), parou]).finally(function() { execFim() })
    if (code !== 0) throw new Error('O editor nao conseguiu montar o video (codigo ' + code + ').')
    const out = (await comLimite(ff.readFile('saida.mp4'), 30000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null })) as Uint8Array
    arquivos.push('saida.mp4')
    o.onProgresso(1, 'Pronto!')
    return new Blob([out as any], { type: 'video/mp4' })
  } finally {
    ff.off('log', aoLog)
    for (const a of arquivos) { try { await comLimite(ff.deleteFile(a), 2000) } catch (e) {} }
  }
}

// Reduz o audio (mono, 48 kbps) para caber no envio das legendas (limite de 4 MB)
export async function compactarAudio(ff: FFmpeg, blob: Blob): Promise<Blob> {
  await comLimite(ff.writeFile('in.aud', new Uint8Array(await blob.arrayBuffer())), 20000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null })
  try {
    const code = await comLimite(ff.exec(['-i', 'in.aud', '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', '-y', 'out.mp3']), 60000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null })
    if (code !== 0) throw new Error('Nao foi possivel preparar o audio.')
    const out = (await comLimite(ff.readFile('out.mp3'), 20000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null })) as Uint8Array
    return new Blob([out as any], { type: 'audio/mpeg' })
  } finally {
    try { await comLimite(ff.deleteFile('in.aud'), 2000) } catch (e) {}
    try { await comLimite(ff.deleteFile('out.mp3'), 2000) } catch (e) {}
  }
}

// Muda a velocidade da voz sem mudar o tom (de 1.0 a 2.0)
export async function acelerarAudio(ff: FFmpeg, blob: Blob, velocidade: number): Promise<Blob> {
  const v = Math.min(2, Math.max(0.5, velocidade))
  if (Math.abs(v - 1) < 0.001) return blob
  await comLimite(ff.writeFile('vel_in.aud', new Uint8Array(await blob.arrayBuffer())), 15000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null })
  try {
    const code = await comLimite(ff.exec(['-i', 'vel_in.aud', '-vn', '-filter:a', 'atempo=' + v.toFixed(3), '-ar', '44100', '-b:a', '128k', '-y', 'vel_out.mp3']), 40000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null })
    if (code !== 0) throw new Error('Nao foi possivel mudar a velocidade do audio.')
    const out = (await comLimite(ff.readFile('vel_out.mp3'), 20000, function() { try { ff.terminate() } catch (e) {} ffmpegPronto = null })) as Uint8Array
    return new Blob([out as any], { type: 'audio/mpeg' })
  } finally {
    try { await comLimite(ff.deleteFile('vel_in.aud'), 2000) } catch (e) {}
    try { await comLimite(ff.deleteFile('vel_out.mp3'), 2000) } catch (e) {}
  }
}
