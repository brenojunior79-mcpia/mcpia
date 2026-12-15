// Baixa um video da galeria (Vecteezy) no navegador do aluno.
// Primeiro pega so o endereco do arquivo e baixa direto do Vecteezy (assim o video pesado nao passa pelo nosso
// servidor, que ficava sem memoria). Se o navegador for bloqueado, o servidor repassa o mesmo endereco (sem gastar
// outro download da cota). Videos que o Vecteezy entrega na hora ja chegam prontos na primeira resposta.
function ehDemora(e: any): boolean {
  return !!e && (e.name === 'TimeoutError' || e.name === 'AbortError')
}

export async function baixarVideoVecteezy(id: string, limiteMs?: number): Promise<Blob> {
  const espera = function() { return limiteMs ? AbortSignal.timeout(limiteMs) : undefined }
  const r = await fetch('/api/criativo/videos/arquivo?modo=link&id=' + encodeURIComponent(id), { signal: espera() })
  if (!r.ok) throw new Error('falhou')
  if (/video\//.test(r.headers.get('content-type') || '')) return await r.blob()
  const j: any = await r.json().catch(function() { return {} })
  const url = String(j && j.url || '')
  if (!url) throw new Error('falhou')
  try {
    const d = await fetch(url, { signal: espera() })
    if (d.ok) return await d.blob()
  } catch (e) {
    if (ehDemora(e)) throw e
  }
  const p = await fetch('/api/criativo/videos/arquivo?link=' + encodeURIComponent(url), { signal: espera() })
  if (!p.ok) throw new Error('falhou')
  return await p.blob()
}
