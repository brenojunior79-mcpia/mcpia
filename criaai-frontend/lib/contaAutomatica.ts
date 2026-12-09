// Quem compra na Hubla ganha a conta na plataforma na hora e recebe um e-mail com o acesso (pedido do Breno, 04/12/2026).
// A senha e a mesma para todos e fica so na Vercel (SENHA_PADRAO_COMPRA). Sem ela, nada acontece.
// Nunca derruba o aviso da Hubla: qualquer erro so e' registrado.

const SITE = 'https://www.mcpia.site'

function esc(s: string) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function emailBoasVindas(nome: string, email: string, senha: string) {
  const ola = nome ? 'Olá, ' + esc(nome) + '!' : 'Olá!'
  const caixa = function(rotulo: string, valor: string) {
    return '<p style="margin:14px 0 6px;font-size:13px;font-weight:700;color:#5a5f7a;">' + rotulo + '</p>' +
      '<div style="padding:12px 14px;border:1px solid #e3e5f0;border-radius:10px;background:#ffffff;font-family:Consolas,monospace;font-size:16px;font-weight:700;color:#1d2033;">' + esc(valor) + '</div>'
  }
  const html =
    '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seu acesso está liberado</title></head>' +
    '<body style="margin:0;padding:0;background:#f4f5fa;font-family:Arial,Helvetica,sans-serif;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5fa;padding:24px 12px;"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">' +
    '<tr><td style="background:#5b4ef8;background-image:linear-gradient(135deg,#5b4ef8,#ec4899);padding:24px 28px;color:#ffffff;font-size:20px;font-weight:700;text-align:center;">Plataforma do Cristão Próspero</td></tr>' +
    '<tr><td style="padding:28px 28px 6px;text-align:center;">' +
    '<p style="margin:0 0 6px;font-size:16px;color:#5a5f7a;">' + ola + '</p>' +
    '<h1 style="margin:0 0 10px;font-size:26px;color:#1d2033;">Seu acesso está liberado!</h1>' +
    '<p style="margin:0;font-size:16px;line-height:1.55;color:#2a2d43;">Sua compra foi confirmada. Sua conta na plataforma já está pronta, é só entrar.</p>' +
    '</td></tr>' +
    '<tr><td style="padding:18px 28px;"><div style="background:#f5f6fd;border:1px solid #e3e5f0;border-radius:14px;padding:6px 18px 20px;">' +
    '<p style="margin:16px 0 0;font-size:13px;font-weight:800;letter-spacing:.5px;color:#5b4ef8;">SEUS DADOS DE ACESSO</p>' +
    caixa('E-mail de acesso', email) + caixa('Senha', senha) +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px auto 4px;"><tr><td style="border-radius:12px;background:#5b4ef8;background-image:linear-gradient(135deg,#5b4ef8,#ec4899);">' +
    '<a href="' + SITE + '/login" style="display:inline-block;padding:15px 30px;font-size:17px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">Entrar na plataforma</a></td></tr></table>' +
    '<p style="margin:12px 0 0;font-size:13px;color:#6b7090;text-align:center;">Quando quiser, troque a senha em Configurações. É rapidinho.</p>' +
    '</div></td></tr>' +
    '<tr><td style="padding:4px 28px 24px;"><p style="margin:0 0 8px;font-size:13px;font-weight:800;letter-spacing:.5px;color:#5b4ef8;">PRÓXIMOS PASSOS</p>' +
    '<ol style="margin:0;padding-left:20px;font-size:15px;line-height:1.7;color:#2a2d43;">' +
    '<li>Toque em <b>Entrar na plataforma</b>.</li><li>Digite o e-mail e a senha acima.</li><li>Pronto! Se tiver dúvida, fale com o Júnior no menu Suporte.</li></ol></td></tr>' +
    '<tr><td style="padding:16px 28px 24px;border-top:1px solid #eceef6;font-size:12px;color:#8a8ea8;text-align:center;">Você recebeu este e-mail porque fez uma compra da Plataforma do Cristão Próspero.</td></tr>' +
    '</table></td></tr></table></body></html>'
  const text = ola + '\n\nSeu acesso está liberado! Sua compra foi confirmada.\n\nE-mail de acesso: ' + email + '\nSenha: ' + senha + '\n\nEntre em: ' + SITE + '/login\n\nQuando quiser, troque a senha em Configurações.'
  return { html, text }
}

// Minutos de espera para o e-mail de acesso chegar depois da compra (normal = 7; 0 = na hora)
const ESPERA_EMAIL_MIN: number = 7

// Devolve o que aconteceu, para o registro do aviso: 'criada', 'ja_existe', 'sem_senha', 'erro'
export async function criarContaDaCompra(admin: any, opts: { email: string; nome: string; whatsapp?: string | null }): Promise<string> {
  const senha = process.env.SENHA_PADRAO_COMPRA || ''
  const email = String(opts.email || '').trim().toLowerCase()
  if (!senha || !email) return 'sem_senha'
  try {
    const ja = await admin.from('profiles').select('id').ilike('email', email).maybeSingle()
    if (ja.data) return 'ja_existe'
    const nome = String(opts.nome || '').trim()
    const cria = await admin.auth.admin.createUser({
      email, password: senha, email_confirm: true,
      user_metadata: { full_name: nome || email.split('@')[0], whatsapp: String(opts.whatsapp || '').replace(/\D/g, '') || null },
    })
    if (cria.error) {
      if (/already|registered|exists/i.test(cria.error.message || '')) return 'ja_existe'
      console.error('[conta-automatica] erro ao criar conta:', cria.error.message)
      return 'erro'
    }
    const apiKey = process.env.RESEND_API_KEY
    if (apiKey) {
      const primeiro = nome.split(' ')[0] || ''
      const corpo = emailBoasVindas(primeiro ? primeiro.charAt(0).toUpperCase() + primeiro.slice(1).toLowerCase() : '', email, senha)
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Breno | Cristão Próspero <contato@mcpia.site>',
          to: [email], subject: 'Seu acesso à Plataforma do Cristão Próspero está liberado',
          html: corpo.html, text: corpo.text,
          reply_to: 'oficial@brenojunio.com.br', // respostas dos alunos vao para a caixa do Breno
          // Espera antes do e-mail chegar (pedido do Breno). Normal: 7 min, para assistir o video do upsell.
          // Oferta de Natal: 0 = acesso na hora. Para voltar, troque ESPERA_EMAIL_MIN para 7.
          ...(ESPERA_EMAIL_MIN > 0 ? { scheduled_at: new Date(Date.now() + ESPERA_EMAIL_MIN * 60 * 1000).toISOString() } : {}),
        }),
      })
      if (!r.ok) console.error('[conta-automatica] e-mail nao enviado, status', r.status)
    }
    return 'criada'
  } catch (e) {
    console.error('[conta-automatica] erro:', e)
    return 'erro'
  }
}
