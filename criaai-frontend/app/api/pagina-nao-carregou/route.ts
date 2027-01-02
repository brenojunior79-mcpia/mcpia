import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// A tela de entrar (e a de criar senha nova) avisa aqui quando nao "ligou" no aparelho do aluno (components/AvisoNaoCarregou.tsx).
// So escreve uma linha no registro da Vercel, para dar para contar e achar a causa: o endereco da tela, cada arquivo do site com
// o que o navegador conseguiu (codigo da resposta e tamanho, ou "sem" quando nem pediu), os erros e o modelo do navegador. Nenhum dado do aluno entra aqui (nem e-mail, nem IP, nem o que ele escreveu).
const TELAS = ['/login', '/auth/reset-password']

function limpo(v: any, max: number): string {
  return String(v == null ? '' : v).replace(/[^\w ./:;()'\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function lista(v: any, max: number): string[] {
  if (!Array.isArray(v)) return []
  return v.slice(0, max).map(function(x) { return limpo(x, 140) }).filter(Boolean)
}

export async function POST(req: NextRequest) {
  const fim = new NextResponse(null, { status: 204 })
  let d: any = null
  try { d = JSON.parse((await req.text()).slice(0, 4000)) } catch (e) {}
  if (!d || typeof d !== 'object') return fim
  const tela = limpo(d.p, 60)
  if (TELAS.indexOf(tela) < 0) return fim
  console.warn('[pagina-nao-carregou] ' + JSON.stringify({
    tela,
    arquivos: lista(d.arq, 14),
    falhas: lista(d.falhas, 12),
    erros: lista(d.erros, 2),
    next: limpo(d.next, 20),
    partes: Number(d.wp) || 0,
    segundos: Number(d.seg) || 0,
    navegador: limpo(req.headers.get('user-agent'), 200),
  }))
  return fim
}
