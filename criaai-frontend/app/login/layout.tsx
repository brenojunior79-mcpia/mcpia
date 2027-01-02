import AvisoNaoCarregou from '@/components/AvisoNaoCarregou'

// Se a tela de entrar nao "ligar" no aparelho do aluno, ele ve um aviso com o que fazer (components/AvisoNaoCarregou.tsx)
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AvisoNaoCarregou tela="entrar" />
    </>
  )
}
