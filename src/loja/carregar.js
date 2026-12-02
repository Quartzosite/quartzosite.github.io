// Carrega os dados da loja (produtos, promoções e contatos) do Supabase e só então liga os scripts da página.
// Sem Supabase, ou se ele não responder, a loja usa promocoes.js e catalogo-ml.js.
import { supabase } from '../lib/supabase.js'

if (supabase) {
  const { data, error } = await supabase.rpc('loja').abortSignal(AbortSignal.timeout(5000))
  if (error) console.warn('[Quartzo] A loja abriu com os dados do site:', error.message)
  else {
    window.PROMOCOES = data.promocoes
    window.PRODUTOS_PAINEL = data.produtos
    window.LOJA_PAINEL = data.config
  }
}

for (const nome of ['catalogo-ml', 'destaques', 'orcamento', 'cupom', 'pagamento', 'loja']) {
  await new Promise((pronto, falhou) => {
    document.body.append(Object.assign(document.createElement('script'), { src: `/js/${nome}.js`, onload: pronto, onerror: falhou }))
  })
}
await import('./conta.js')
