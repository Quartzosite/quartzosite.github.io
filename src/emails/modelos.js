// Modelos dos e-mails da Quartzo. Cada função devolve { assunto, html, texto }.
// Usados pelo servidor local de testes (dev/servidor-local.js) e para gerar os modelos do
// Supabase (npm run emails:supabase). A logo é PNG (o Outlook não abre WebP) e vem de `site`, o endereço da loja;
// o nome da marca é texto, então continua aparecendo se o programa de e-mail bloquear imagens.

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const firstName = (n = '') => n.trim().split(/\s+/)[0] || ''
const FONT = "font-family:'Segoe UI',Arial,Helvetica,sans-serif"

const p = (html, style = '') => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#4b4a46;${style}">${html}</p>`
const button = (href, label) => `
  <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 22px"><tr>
    <td style="border-radius:10px;background:#171717"><a href="${href}" style="display:inline-block;padding:14px 26px;${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">${label}</a></td>
  </tr></table>`
const linkFallback = (href) =>
  p(`Se o botão não abrir, copie este endereço no navegador:<br><a href="${href}" style="color:#0077a3;word-break:break-all">${href}</a>`, 'font-size:12px;color:#74736f')

function layout({ site, preheader, title, body, footer = '' }) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#f4f1ea;${FONT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea"><tr><td align="center" style="padding:28px 14px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
    <tr><td style="font-size:0;line-height:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="34%" height="6" style="background:#00c8ff"></td><td width="33%" height="6" style="background:#ff007a"></td><td width="33%" height="6" style="background:#ffd600"></td></tr></table></td></tr>
    <tr><td style="padding:26px 32px 0"><a href="${site}/" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="padding-right:12px"><img src="${site}/img/marca/logo-email.png" alt="" width="60" height="43" style="display:block;border:0"></td>
      <td style="${FONT};line-height:1.15"><span style="font-size:21px;font-weight:800;letter-spacing:-.5px;color:#171717">QUARTZO</span><br><span style="font-size:9px;font-weight:700;letter-spacing:2.6px;color:#74736f">GRÁFICA &amp; STUDIO</span></td>
    </tr></table></a></td></tr>
    <tr><td style="padding:24px 32px 14px;${FONT}">
      <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;letter-spacing:-.5px;color:#171717">${title}</h1>
      ${body}
    </td></tr>
    <tr><td style="padding:18px 32px 26px;border-top:1px solid #ece8df;${FONT};font-size:12px;line-height:1.6;color:#74736f">
      ${footer}Quartzo Gráfica &amp; Studio · <a href="https://www.instagram.com/quartzostudio_3d/" style="color:#74736f">@quartzostudio_3d</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`
}

// ---------- 1. Verifique seu e-mail ----------
/** Corpo em separado para o Supabase, que preenche {{ .ConfirmationURL }} sozinho. */
export function verificarEmail({ site, link, nome = '' }) {
  return {
    assunto: 'Confirme seu e-mail na Quartzo',
    html: layout({
      site,
      preheader: 'Falta só um clique para ativar sua conta.',
      title: 'Verifique seu e-mail',
      body: p(`Olá${nome ? `, ${esc(nome)}` : ''}! Sua conta na Quartzo está quase pronta. Confirme que este e-mail é seu para ativá-la.`)
        + button(link, 'Confirmar meu e-mail') + linkFallback(link)
        + p('Se você não criou uma conta na Quartzo, ignore este e-mail.', 'font-size:13px;color:#74736f'),
    }),
    texto: `Olá${nome ? `, ${nome}` : ''}! Confirme seu e-mail para ativar sua conta na Quartzo:\n${link}\n\nSe você não criou uma conta, ignore este e-mail.`,
  }
}

// ---------- 2. Esqueci minha senha ----------
export function redefinirSenha({ site, link, nome = '' }) {
  return {
    assunto: 'Crie uma senha nova na Quartzo',
    html: layout({
      site,
      preheader: 'Use o link para criar uma senha nova. Ele vale por 1 hora.',
      title: 'Esqueceu sua senha?',
      body: p(`Olá${nome ? `, ${esc(nome)}` : ''}! Recebemos um pedido para trocar a senha da sua conta. Clique no botão para criar uma nova.`)
        + button(link, 'Criar senha nova') + linkFallback(link)
        + p('O link vale por 1 hora e só funciona uma vez. Se não foi você, ignore este e-mail: sua senha continua a mesma.', 'font-size:13px;color:#74736f'),
    }),
    texto: `Olá${nome ? `, ${nome}` : ''}! Para criar uma senha nova na Quartzo, abra:\n${link}\n\nO link vale por 1 hora. Se não foi você, ignore este e-mail.`,
  }
}

// ---------- 3. Comprovante de compra ----------
/**
 * pedido: { codigo, data, pago, itens: [{ nome, qtd, preco, detalhe }], frete, desconto }
 * pago = false: "recebemos seu pedido" (a loja ainda vai confirmar pagamento, frete e prazo).
 */
export function comprovante({ site, nome = '', pedido }) {
  const subtotal = pedido.itens.reduce((s, i) => s + i.qtd * i.preco, 0)
  const total = Math.max(0, subtotal + (pedido.frete || 0) - (pedido.desconto || 0))
  const data = new Date(pedido.data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
  const line = (a, b, strong = false) => `<tr><td style="padding:5px 0;font-size:${strong ? 17 : 14}px;color:${strong ? '#171717' : '#74736f'};font-weight:${strong ? 800 : 400}">${a}</td><td align="right" style="padding:5px 0;font-size:${strong ? 17 : 14}px;color:#171717;font-weight:${strong ? 800 : 600}">${b}</td></tr>`
  const itens = pedido.itens.map((i) => `<tr>
    <td style="padding:12px 0;border-bottom:1px solid #ece8df;font-size:14px;line-height:1.5;color:#171717"><b>${esc(i.nome)}</b><br><span style="color:#74736f;font-size:13px">${Number(i.qtd)} × ${money(i.preco)}${i.detalhe ? ` · ${esc(i.detalhe)}` : ''}</span></td>
    <td align="right" valign="top" style="padding:12px 0;border-bottom:1px solid #ece8df;font-size:14px;font-weight:700;color:#171717;white-space:nowrap">${money(i.qtd * i.preco)}</td></tr>`).join('')
  const saudacao = `Olá${nome ? `, ${esc(firstName(nome))}` : ''}! `
  return {
    assunto: pedido.pago ? `Comprovante de compra ${pedido.codigo}` : `Recebemos seu pedido ${pedido.codigo}`,
    html: layout({
      site,
      preheader: pedido.pago ? `Pagamento confirmado: ${money(total)}.` : 'Veja o resumo do seu pedido.',
      title: pedido.pago ? 'Comprovante de compra' : 'Recebemos seu pedido',
      body: p(saudacao + (pedido.pago
        ? 'Confirmamos o pagamento do seu pedido. Guarde este comprovante.'
        : 'Este é o resumo do que você pediu. A equipe confirma valor final, frete, prazo e pagamento com você.'))
        + `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 14px"><tr>
            <td style="padding:6px 12px;border-radius:8px;background:${pedido.pago ? '#dff3e4' : '#fff3c4'};font-size:13px;font-weight:700;color:${pedido.pago ? '#1d6b3f' : '#6b5200'}">${pedido.pago ? 'Pagamento confirmado' : 'Aguardando confirmação'}</td></tr></table>
          <p style="margin:0 0 8px;font-size:13px;color:#74736f">Pedido <b style="color:#171717">${esc(pedido.codigo)}</b> · ${data}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #ece8df">${itens}</table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 20px">
            ${line('Subtotal', money(subtotal))}
            ${pedido.frete ? line('Frete', money(pedido.frete)) : ''}
            ${pedido.desconto ? line(pedido.cupom ? `Cupom ${esc(pedido.cupom)}` : 'Desconto', `− ${money(pedido.desconto)}`) : pedido.cupom ? line('Cupom', esc(pedido.cupom)) : ''}
            ${line(pedido.pago ? 'Total pago' : 'Total estimado', money(total), true)}
          </table>`
        + (pedido.metodo ? p(`Forma de pagamento: <b style="color:#171717">${esc(pedido.metodo)}</b>`, 'font-size:14px') : '')
        + (pedido.simulado ? p('<b>Compra simulada para teste.</b> Nenhum valor foi cobrado e este e-mail não comprova pagamento.', 'padding:12px 14px;border-radius:10px;background:#fff3c4;font-size:13px;color:#5c4800') : '')
        + (pedido.pago ? p('Este comprovante não substitui a nota fiscal.', 'font-size:13px;color:#74736f') : ''),
    }),
    texto: `${saudacao}${pedido.pago ? 'Comprovante de compra' : 'Recebemos seu pedido'} ${pedido.codigo} (${data})\n\n`
      + pedido.itens.map((i) => `${i.qtd}x ${i.nome} - ${money(i.qtd * i.preco)}`).join('\n')
      + (pedido.cupom ? `\n\nCupom: ${pedido.cupom}${pedido.desconto ? ` (− ${money(pedido.desconto)})` : ''}` : '')
      + `\n\n${pedido.pago ? 'Total pago' : 'Total estimado'}: ${money(total)}${pedido.simulado ? '\n\nCompra simulada para teste: nenhum valor foi cobrado.' : ''}`,
  }
}

// ---------- 4. Promoções (só para quem aceitou receber) ----------
/** itens: [{ nome, imagem, preco, precoPromo, desconto, link }] */
export function promocoes({ site, nome = '', itens, lojaLink, descadastrarLink }) {
  const card = (i) => `<tr><td style="padding:12px 0;border-bottom:1px solid #ece8df"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="92" valign="top"><a href="${esc(i.link)}"><img src="${esc(i.imagem)}" alt="" width="80" height="80" style="display:block;border-radius:10px;object-fit:cover;border:0"></a></td>
      <td valign="middle" style="font-size:14px;line-height:1.45;color:#171717"><a href="${esc(i.link)}" style="color:#171717;text-decoration:none;font-weight:700">${esc(i.nome)}</a><br>
        <span style="color:#74736f;text-decoration:line-through;font-size:13px">${money(i.preco)}</span> <b style="font-size:17px">${money(i.precoPromo)}</b></td>
      <td width="62" align="right" valign="middle"><span style="display:inline-block;padding:6px 9px;border-radius:8px;background:#ff007a;color:#ffffff;font-size:13px;font-weight:800">-${Number(i.desconto)}%</span></td>
    </tr></table></td></tr>`
  return {
    assunto: itens.length === 1 ? `${itens[0].nome} com ${itens[0].desconto}% de desconto` : `${itens.length} itens em promoção na Quartzo`,
    html: layout({
      site,
      preheader: 'Veja os itens em promoção.',
      title: 'Itens em promoção',
      body: p(`Olá${nome ? `, ${esc(firstName(nome))}` : ''}! Separamos o que está com desconto na loja.`)
        + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-top:1px solid #ece8df">${itens.map(card).join('')}</table>`
        + button(esc(lojaLink), 'Ver a loja')
        + p('Preços da loja da Quartzo, sem frete. Os descontos podem mudar ou acabar a qualquer momento.', 'font-size:12px;color:#74736f'),
      footer: `Você recebe este e-mail porque aceitou receber promoções. <a href="${esc(descadastrarLink)}" style="color:#74736f">Não quero mais receber</a>.<br>`,
    }),
    texto: `Itens em promoção na Quartzo:\n\n${itens.map((i) => `${i.nome}: de ${money(i.preco)} por ${money(i.precoPromo)} (-${i.desconto}%) ${i.link}`).join('\n')}\n\nNão quero mais receber: ${descadastrarLink}`,
  }
}

// ---------- 5. Resposta de orçamento ----------
/** orcamento: { codigo, servico, qtd, descricao, valor, prazo, mensagem } */
export function orcamento({ site, nome = '', orcamento: o }) {
  const linha = (a, b) => `<tr><td style="padding:7px 0;font-size:14px;color:#74736f">${a}</td><td align="right" style="padding:7px 0;font-size:15px;font-weight:700;color:#171717">${b}</td></tr>`
  const saudacao = `Olá${nome ? `, ${firstName(nome)}` : ''}! `
  return {
    assunto: `Seu orçamento ${o.codigo} na Quartzo`,
    html: layout({
      site,
      preheader: `${o.servico}: ${money(o.valor)}.`,
      title: 'Seu orçamento está pronto',
      body: p(esc(saudacao) + 'Veja a resposta da equipe para o seu pedido de orçamento.')
        + p(esc(o.mensagem).replace(/\n/g, '<br>'), 'padding:14px 16px;border-radius:10px;background:#f4f1ea;color:#171717')
        + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-top:1px solid #ece8df">
            ${linha('Orçamento', esc(o.codigo))}${linha('Serviço', esc(o.servico))}${linha('Quantidade', Number(o.qtd))}${linha('Valor', money(o.valor))}${o.prazo ? linha('Prazo', esc(o.prazo)) : ''}
          </table>`
        + p(`O que você pediu: ${esc(o.descricao).replace(/\n/g, '<br>')}`, 'font-size:13px;color:#74736f')
        + button(`${site}/conta/#/suporte/novo`, 'Responder à equipe'),
    }),
    texto: `${saudacao}${o.mensagem}\n\nOrçamento ${o.codigo} - ${o.servico}\nQuantidade: ${o.qtd}\nValor: ${money(o.valor)}${o.prazo ? `\nPrazo: ${o.prazo}` : ''}`,
  }
}

// ---------- 6. Convite (conta criada pela equipe) ----------
/** cargo: preenchido quando a pessoa é da equipe. */
export function convite({ site, link, nome = '', cargo = '' }) {
  const ola = `Olá${nome ? `, ${firstName(nome)}` : ''}! `
  const motivo = cargo ? `Você foi adicionado(a) à equipe da Quartzo como ${cargo}.` : 'A equipe da Quartzo criou uma conta para você acompanhar suas compras no site.'
  return {
    assunto: cargo ? 'Seu acesso ao painel da Quartzo' : 'Sua conta na Quartzo está pronta',
    html: layout({
      site,
      preheader: 'Crie sua senha para entrar. O link vale por 72 horas.',
      title: cargo ? 'Bem-vindo(a) à equipe' : 'Sua conta está pronta',
      body: p(esc(ola + motivo)) + p('Crie a sua senha para entrar:') + button(link, 'Criar minha senha') + linkFallback(link)
        + p('O link vale por 72 horas e só funciona uma vez. Se você não esperava este e-mail, ignore.', 'font-size:13px;color:#74736f'),
    }),
    texto: `${ola}${motivo}\n\nCrie sua senha: ${link}\n\nO link vale por 72 horas.`,
  }
}
