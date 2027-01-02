import AvisoNaoCarregou from '@/components/AvisoNaoCarregou'

// Se a tela de criar a senha nova nao "ligar" no aparelho do aluno, ele ve um aviso com o que fazer (components/AvisoNaoCarregou.tsx)
export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AvisoNaoCarregou tela="senha" />
    </>
  )
}
