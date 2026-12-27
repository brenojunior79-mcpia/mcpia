import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { createClient as createAdmin } from '@supabase/supabase-js'
import { anexoDoAluno, nomeAnexo, tipoAnexo } from '@/lib/chatAnexo'

// Links temporarios (6 horas) dos arquivos que a equipe mandou para este aluno no chat. So sai link do que esta na pasta dele.
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    const corpo = await req.json()
    const paths: string[] = (Array.isArray(corpo?.paths) ? corpo.paths : []).map(String)
      .filter(function(p: string) { return anexoDoAluno(p, user.id) }).slice(0, 100)
    if (!paths.length) return NextResponse.json({ urls: {} })
    const admin: any = createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
    const r = await admin.storage.from('chat-prints').createSignedUrls(paths, 6 * 3600)
    const urls: Record<string, string> = {}
    for (const it of (r.data || []) as any[]) {
      if (!it.path || !it.signedUrl) continue
      // Foto, video e PDF abrem na tela; planilha, documento e outros sao baixados com o nome certo
      const baixa = tipoAnexo(it.path) === 'arquivo' && !/\.pdf$/i.test(it.path)
      urls[it.path] = it.signedUrl + (baixa ? '&download=' + encodeURIComponent(nomeAnexo(it.path)) : '')
    }
    return NextResponse.json({ urls })
  } catch (e) {
    return NextResponse.json({ urls: {} })
  }
}
