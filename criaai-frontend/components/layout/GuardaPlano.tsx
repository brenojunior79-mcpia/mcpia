'use client'
// Se o aluno sem plano (depois dos 7 dias) abrir um menu fechado pelo endereco, leva para Planos.
import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { menuAbertoSemPlano } from '@/lib/acessoSemPlano'

export default function GuardaPlano({ ativo }: { ativo: boolean }) {
  const path = usePathname() || ''
  const router = useRouter()
  useEffect(function() {
    if (ativo && !menuAbertoSemPlano(path)) router.replace('/dashboard/planos')
  }, [ativo, path, router])
  return null
}
