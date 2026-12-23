// Modelos de texto da OpenAI usados nas telas de IA. Trocar aqui vale para todas (o Junior tem os dele em lib/iaJunior.ts e lib/juniorRevisor.ts).
// 23/12/2026: a OpenAI desliga gpt-4o, gpt-4o-mini, gpt-4.1 e gpt-4.1-mini em 14/01/2027; o substituto indicado por ela e o gpt-6-luna.
// Lista oficial de desligamentos: https://developers.openai.com/api/docs/deprecations
export const MODELO_TEXTO: string = 'gpt-6-luna'
// Mais caro e mais cuidadoso: texto da pagina de vendas e leitura dos comprovantes de Pix (testado com 70 comprovantes reais em 23/12/2026)
export const MODELO_FORTE: string = 'gpt-6.1-terra'
// So entra se o MODELO_FORTE falhar na leitura do comprovante
export const MODELO_FORTE_RESERVA: string = 'gpt-6.2-sol'
// Audio que vira texto (lib/transcricao.ts e conversa por voz da Camila). Entrou no lugar do whisper-1, que desliga em 26/02/2027. Usa "languages[]" em vez de "language"
export const MODELO_TRANSCRICAO: string = 'gpt-transcribe'

// Os modelos novos nao aceitam "temperature" nem "max_tokens". "saida" e o tamanho esperado da resposta: o limite vai com folga,
// porque o raciocinio interno gasta do mesmo limite. Esforco 'low' = resposta rapida.
export function limites(saida: number, esforco: 'none' | 'low' | 'medium' = 'low'): any {
  return { max_completion_tokens: saida * 2 + 2000, reasoning_effort: esforco }
}
