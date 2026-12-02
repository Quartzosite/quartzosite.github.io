// Envio pela conta Google da loja (SMTP do Gmail). O mesmo módulo no servidor local e na Edge Function enviar-emails.
// A senha é uma "Senha de app" do Google e vem sempre de fora (.env.local ou supabase secrets), nunca do código.
import nodemailer from 'nodemailer'

const ENDERECO = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/

/** Traduz o erro do SMTP. pausar = parar a fila toda (senha ou limite); permanente = não adianta tentar de novo. */
export function explicarErro(e) {
  const resposta = String(e.response || e.message || '')
  if (e.code === 'EAUTH' || [534, 535].includes(e.responseCode)) return { mensagem: 'O Gmail recusou a senha de app.', pausar: true, minutos: 60 }
  if (/5\.4\.5|4\.7\.28|limit exceeded|rate limit/i.test(resposta)) return { mensagem: 'Limite de envio do Gmail atingido.', pausar: true, minutos: 1440 }
  if (e.permanente) return { mensagem: e.message, permanente: true }
  if (e.code === 'EENVELOPE' || (e.responseCode >= 550 && e.responseCode < 560)) return { mensagem: 'O destinatário foi recusado.', permanente: true }
  if (['EDNS', 'ENOTFOUND', 'ECONNECTION', 'ECONNREFUSED', 'ETIMEDOUT', 'ESOCKET', 'EAI_AGAIN'].includes(e.code)) return { mensagem: 'Sem conexão com o Gmail.', semConexao: true }
  return { mensagem: resposta.slice(0, 200) || 'Erro desconhecido no envio.' }
}

/** Devolve enviar({ para, assunto, html, texto, descadastrar, umClique }) e fechar(). */
export function criarEnvio({ usuario, senha }) {
  if (!usuario || !senha) throw new Error('Falta configurar GMAIL_USUARIO e GMAIL_SENHA_APP.')
  const transporte = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: usuario, pass: String(senha).replace(/\s/g, '') },
    pool: true, maxConnections: 1, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
  })
  return {
    async enviar({ para, assunto, html, texto, descadastrar, umClique }) {
      if (!ENDERECO.test(para || '')) throw Object.assign(new Error('Destinatário inválido.'), { permanente: true })
      if (/https?:\/\/(localhost|127\.0\.0\.1)/i.test(html + texto)) throw Object.assign(new Error('E-mail com endereço local não sai.'), { permanente: true })
      await transporte.sendMail({
        from: { name: 'Quartzo Gráfica & Studio', address: usuario }, replyTo: usuario, to: para, subject: assunto, html, text: texto,
        headers: {
          ...(descadastrar || umClique ? { 'List-Unsubscribe': [umClique, descadastrar].filter(Boolean).map((l) => `<${l}>`).join(', ') } : {}),
          ...(umClique ? { 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {}),
        },
      })
    },
    fechar: () => transporte.close(),
  }
}
