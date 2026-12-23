// Converte qualquer audio (mp3, webm, m4a, ogg...) para o formato de mensagem de voz do WhatsApp:
// OGG com Opus, 1 canal, 48 kHz. So com esse formato e com voice: true o audio chega como
// "gravado na hora" (bolinha com a foto e o microfone), e nao como arquivo de musica.
// Roda no servidor com o ffmpeg do pacote ffmpeg-static. Devolve null se nao conseguir (ai vai como antes).
import { spawn } from 'child_process'
import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'

export function caminhoFfmpeg(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const p = require('ffmpeg-static') as string | null
    return p || null
  } catch (e) { return null }
}

export async function paraMensagemDeVoz(entrada: Uint8Array): Promise<Uint8Array | null> {
  const ff = caminhoFfmpeg()
  if (!ff) { console.log('[voz] sem ffmpeg'); return null }
  try { await fs.access(ff) } catch (e) { console.log('[voz] ffmpeg nao instalado'); return null }
  const base = path.join(os.tmpdir(), 'voz-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8))
  const arqIn = base + '.in'
  const arqOut = base + '.ogg'
  try {
    await fs.writeFile(arqIn, entrada)
    const ok = await new Promise<boolean>(function(resolve) {
      const p = spawn(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-i', arqIn, '-vn', '-map_metadata', '-1',
        '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-b:a', '32k', '-application', 'voip', '-f', 'ogg', arqOut])
      const t = setTimeout(function() { try { p.kill('SIGKILL') } catch (e) {} resolve(false) }, 40000)
      p.on('error', function() { clearTimeout(t); resolve(false) })
      p.on('close', function(code) { clearTimeout(t); resolve(code === 0) })
    })
    if (!ok) { console.log('[voz] ffmpeg falhou'); return null }
    const out = await fs.readFile(arqOut)
    console.log('[voz] convertido')
    return out.length > 0 ? new Uint8Array(out) : null
  } catch (e) {
    console.log('[voz] erro na conversao')
    return null
  } finally {
    fs.unlink(arqIn).catch(function() {})
    fs.unlink(arqOut).catch(function() {})
  }
}
