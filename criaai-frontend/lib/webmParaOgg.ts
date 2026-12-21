// Transforma o audio gravado pelo navegador (WebM com Opus, o padrao do Chrome/Edge) em OGG com Opus,
// sem recodificar: so troca a "embalagem". O WhatsApp so mostra como audio "gravado na hora"
// (mensagem de voz, com a bolinha do microfone) quando recebe OGG/Opus com voice: true.
// Devolve null quando nao consegue (ex.: o navegador gravou em outro formato); ai a tela usa o MP3 de antes.

const ID_SEGMENT = 0x18538067
const ID_CLUSTER = 0x1f43b675
const ID_TRACKS = 0x1654ae6b
const ID_TRACK_ENTRY = 0xae
const ID_AUDIO = 0xe1
const ID_BLOCK_GROUP = 0xa0
const ID_CODEC_ID = 0x86
const ID_CODEC_PRIVATE = 0x63a2
const ID_CHANNELS = 0x9f
const ID_SIMPLE_BLOCK = 0xa3
const ID_BLOCK = 0xa1
const MESTRES = [ID_SEGMENT, ID_CLUSTER, ID_TRACKS, ID_TRACK_ENTRY, ID_AUDIO, ID_BLOCK_GROUP]

function lerId(b: Uint8Array, p: number): { v: number; n: number } | null {
  const x = b[p]
  if (x === undefined) return null
  let n = 1
  while (n <= 4 && !(x & (0x80 >> (n - 1)))) n++
  if (n > 4 || p + n > b.length) return null
  let v = 0
  for (let i = 0; i < n; i++) v = v * 256 + b[p + i]
  return { v, n }
}

function lerTamanho(b: Uint8Array, p: number): { v: number; n: number; desconhecido: boolean } | null {
  const x = b[p]
  if (x === undefined) return null
  let n = 1
  while (n <= 8 && !(x & (0x80 >> (n - 1)))) n++
  if (n > 8 || p + n > b.length) return null
  let v = x & (0xff >> n)
  let tudoUm = v === (0xff >> n)
  for (let i = 1; i < n; i++) { v = v * 256 + b[p + i]; if (b[p + i] !== 0xff) tudoUm = false }
  return { v, n, desconhecido: tudoUm }
}

// Quantas amostras (a 48 kHz) tem um pacote Opus, lendo o primeiro byte dele
function amostrasOpus(pac: Uint8Array): number {
  if (pac.length < 1) return 0
  const toc = pac[0]
  const cfg = toc >> 3
  let porQuadro: number
  if (cfg < 12) porQuadro = [480, 960, 1920, 2880][cfg & 3]
  else if (cfg < 16) porQuadro = [480, 960][cfg & 1]
  else porQuadro = [120, 240, 480, 960][cfg & 3]
  const c = toc & 3
  const quadros = c === 0 ? 1 : c === 3 ? (pac.length > 1 ? pac[1] & 0x3f : 0) : 2
  return porQuadro * quadros
}

let TABELA_CRC: Uint32Array | null = null
function crcOgg(d: Uint8Array): number {
  if (!TABELA_CRC) {
    TABELA_CRC = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let r = i << 24
      for (let j = 0; j < 8; j++) r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1)
      TABELA_CRC[i] = r >>> 0
    }
  }
  let crc = 0
  for (let i = 0; i < d.length; i++) crc = ((crc << 8) ^ TABELA_CRC[((crc >>> 24) ^ d[i]) & 0xff]) >>> 0
  return crc >>> 0
}

function paginaOgg(pacote: Uint8Array, tipo: number, granulo: number, serial: number, seq: number): Uint8Array {
  const segs: number[] = []
  let resto = pacote.length
  while (resto >= 255) { segs.push(255); resto -= 255 }
  segs.push(resto)
  const pag = new Uint8Array(27 + segs.length + pacote.length)
  const dv = new DataView(pag.buffer)
  pag.set([0x4f, 0x67, 0x67, 0x53], 0) // OggS
  pag[4] = 0
  pag[5] = tipo
  dv.setUint32(6, granulo % 0x100000000, true)
  dv.setUint32(10, Math.floor(granulo / 0x100000000), true)
  dv.setUint32(14, serial, true)
  dv.setUint32(18, seq, true)
  pag[26] = segs.length
  pag.set(segs, 27)
  pag.set(pacote, 27 + segs.length)
  dv.setUint32(22, crcOgg(pag), true)
  return pag
}

export function webmOpusParaOgg(webm: Uint8Array): Uint8Array | null {
  let codec = ''
  let cabecalho: Uint8Array | null = null
  let canais = 1
  const pacotes: Uint8Array[] = []

  let p = 0
  while (p < webm.length) {
    const id = lerId(webm, p)
    if (!id) break
    const tam = lerTamanho(webm, p + id.n)
    if (!tam) break
    const ini = p + id.n + tam.n
    if (MESTRES.indexOf(id.v) >= 0) { p = ini; continue } // entra no bloco
    if (tam.desconhecido) return null
    const fim = ini + tam.v
    if (fim > webm.length) break
    if (id.v === ID_CODEC_ID) codec = new TextDecoder().decode(webm.subarray(ini, fim))
    else if (id.v === ID_CODEC_PRIVATE) cabecalho = webm.slice(ini, fim)
    else if (id.v === ID_CHANNELS) { let v = 0; for (let i = ini; i < fim; i++) v = v * 256 + webm[i]; canais = v || 1 }
    else if (id.v === ID_SIMPLE_BLOCK || id.v === ID_BLOCK) {
      const trilha = lerTamanho(webm, ini)
      if (!trilha) return null
      const flags = webm[ini + trilha.n + 2]
      if (flags & 0x06) return null // varios quadros juntos: o Chrome nao faz isso; deixa o MP3
      const dados = webm.slice(ini + trilha.n + 3, fim)
      if (dados.length > 0) pacotes.push(dados)
    }
    p = fim
  }

  if (codec && codec !== 'A_OPUS') return null
  if (pacotes.length === 0) return null
  return montarOgg(pacotes, cabecalho, canais, 0)
}

function cabecalhoOpus(canais: number, preSkip: number): Uint8Array {
  const c = new Uint8Array(19)
  c.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64], 0)
  const dv = new DataView(c.buffer)
  c[8] = 1
  c[9] = canais
  dv.setUint16(10, preSkip, true)
  dv.setUint32(12, 48000, true)
  dv.setUint16(16, 0, true)
  c[18] = 0
  return c
}

function montarOgg(pacotes: Uint8Array[], cab: Uint8Array | null, canais: number, preSkip: number): Uint8Array {
  // Cabecalho do Opus: vem pronto no WebM do Chrome; se faltar, monta um basico
  let cabecalho = cab
  if (!cabecalho || cabecalho.length < 19 || String.fromCharCode.apply(null, Array.from(cabecalho.subarray(0, 8))) !== 'OpusHead') cabecalho = cabecalhoOpus(canais, preSkip)
  const vendor = new TextEncoder().encode('mcpia')
  const tags = new Uint8Array(8 + 4 + vendor.length + 4)
  tags.set(new TextEncoder().encode('OpusTags'), 0)
  new DataView(tags.buffer).setUint32(8, vendor.length, true)
  tags.set(vendor, 12)
  new DataView(tags.buffer).setUint32(12 + vendor.length, 0, true)

  const serial = (Math.random() * 0xffffffff) >>> 0
  const paginas: Uint8Array[] = []
  let seq = 0
  paginas.push(paginaOgg(cabecalho, 0x02, 0, serial, seq++))
  paginas.push(paginaOgg(tags, 0x00, 0, serial, seq++))
  let granulo = 0
  for (let i = 0; i < pacotes.length; i++) {
    granulo += amostrasOpus(pacotes[i])
    paginas.push(paginaOgg(pacotes[i], i === pacotes.length - 1 ? 0x04 : 0x00, granulo, serial, seq++))
  }
  let total = 0
  for (const pg of paginas) total += pg.length
  const out = new Uint8Array(total)
  let o = 0
  for (const pg of paginas) { out.set(pg, o); o += pg.length }
  return out
}

// Quando o navegador grava em outro formato (ex.: Safari grava em MP4), codifica o audio em Opus
// com o proprio navegador (WebCodecs). Devolve null se o navegador nao tiver essa funcao.
async function codificarOpus(blob: Blob): Promise<Uint8Array | null> {
  const AE: any = (globalThis as any).AudioEncoder
  const AD: any = (globalThis as any).AudioData
  if (!AE || !AD) return null
  const cfg = { codec: 'opus', sampleRate: 48000, numberOfChannels: 1, bitrate: 32000 }
  try { const s = await AE.isConfigSupported(cfg); if (!s || !s.supported) return null } catch (e) { return null }
  const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext
  const ctx = new Ctx({ sampleRate: 48000 })
  let buf: AudioBuffer
  try { buf = await ctx.decodeAudioData(await blob.arrayBuffer()) } finally { try { await ctx.close() } catch (e) {} }
  const n = buf.length
  const mono = new Float32Array(n)
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels }
  const pacotes: Uint8Array[] = []
  let cab: Uint8Array | null = null
  let erro: any = null
  const enc = new AE({
    output: function(chunk: any, meta: any) {
      const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); pacotes.push(b)
      const desc = meta && meta.decoderConfig && meta.decoderConfig.description
      if (desc && !cab) cab = new Uint8Array(desc instanceof ArrayBuffer ? desc : desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength))
    },
    error: function(e: any) { erro = e },
  })
  enc.configure(cfg)
  for (let i = 0; i < n; i += 960) {
    const parte = mono.slice(i, Math.min(n, i + 960))
    const ad = new AD({ format: 'f32', sampleRate: 48000, numberOfFrames: parte.length, numberOfChannels: 1, timestamp: Math.round(i / 48 * 1000), data: parte })
    enc.encode(ad); ad.close()
  }
  await enc.flush(); enc.close()
  if (erro || pacotes.length === 0) return null
  return montarOgg(pacotes, cab, 1, 312)
}

// Audio gravado no painel -> OGG/Opus (mensagem de voz). null = nao deu; a tela manda MP3 como antes.
export async function gravacaoParaOgg(blob: Blob, mime: string): Promise<Uint8Array | null> {
  if (mime === 'audio/webm') {
    try {
      const o = webmOpusParaOgg(new Uint8Array(await blob.arrayBuffer()))
      // byte 37 = numero de canais no cabecalho; mensagem de voz deve ser 1 canal (se vier 2, codifica em 1)
      if (o && o[37] === 1) return o
      if (o) { const c = await codificarOpus(blob).catch(function() { return null }); return c || o }
    } catch (e) {}
  }
  try { return await codificarOpus(blob) } catch (e) { return null }
}
