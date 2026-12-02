// Gera os modelos "Confirm signup" e "Reset password" do Supabase a partir de src/emails/modelos.js.
// Uso: npm run emails:supabase
import { mkdirSync, writeFileSync } from 'node:fs'
import { redefinirSenha, verificarEmail } from '../src/emails/modelos.js'

const pasta = new URL('../supabase/templates/', import.meta.url)
mkdirSync(pasta, { recursive: true })
const link = '{{ .ConfirmationURL }}'
const site = '{{ .SiteURL }}'
writeFileSync(new URL('confirmar-email.html', pasta), verificarEmail({ site, link }).html)
writeFileSync(new URL('redefinir-senha.html', pasta), redefinirSenha({ site, link }).html)
console.log('Modelos gerados em supabase/templates/')
