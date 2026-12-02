import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { servidorLocal } from './dev/servidor-local.js'

// Site multipágina: loja (index.html) e painel (admin/index.html).
// Publicado em https://quartzosite.github.io (raiz do domínio, por isso base '/').
export default defineConfig({
  base: '/',
  plugins: [servidorLocal()],
  server: {
    port: 5173,
    strictPort: true,
    // Padrão do Vite + os dados do servidor local de testes (contas e e-mails).
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local-teste/**'] },
  },
  build: {
    rollupOptions: {
      input: {
        loja: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin/index.html'),
        login: resolve(import.meta.dirname, 'admin/login.html'),
        entrar: resolve(import.meta.dirname, 'entrar/index.html'),
        conta: resolve(import.meta.dirname, 'conta/index.html'),
        termos: resolve(import.meta.dirname, 'termos/index.html'),
        privacidade: resolve(import.meta.dirname, 'privacidade/index.html'),
      },
    },
  },
})
