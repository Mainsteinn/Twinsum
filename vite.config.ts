import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { APP, SOURCE, VERSION } from './src/app.ts'

/** The page may load its own files and nothing else. The browser refuses every other request, also those of the worker. */
const POLICY = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self' data:", 'worker-src blob:',
  "connect-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ')

const HEADERS = {
  'Content-Security-Policy': `${POLICY}; frame-ancestors 'none'`,
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

/** Writes the policy into the page itself, so that it holds on any server, and into the header file that hosts such as Cloudflare Pages read. */
const policy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${Object.entries(HEADERS).map(([k, v]) => `  ${k}: ${v}\n`).join('')}` })
  },
}

/** Puts the licences of everything the page contains beside it, as their authors ask. */
const licences: Plugin = {
  name: 'licences',
  apply: 'build',
  generateBundle() {
    const parts = ['preact', 'fflate', '@fontsource-variable/atkinson-hyperlegible-next']
      .map((name) => `${'='.repeat(78)}\n${name}\n\n${readFileSync(`node_modules/${name}/LICENSE`, 'utf8').trim()}\n`)
    const own = `${APP} ${VERSION}\nCopyright (C) 2026 Mainstein\nGNU General Public License, version 3 or later\nSource code: ${SOURCE}\n\nIt contains the work of others:\n`
    this.emitFile({ type: 'asset', fileName: 'licences.txt', source: [own, ...parts, `${'='.repeat(78)}\n${readFileSync('LICENSE', 'utf8')}`].join('\n') })
  },
}

export default defineConfig({
  base: './',
  plugins: [policy, licences],
  oxc: { jsx: { importSource: 'preact' } },
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false },
  worker: { format: 'es' },
})
