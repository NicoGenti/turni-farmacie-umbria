// Test della pagina dati-e-fonti (issue #55): pagina presente, contenuto leggibile senza JavaScript,
// canonical coerente, link presente nel footer.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { percorsoDatiFonti } from '../src/percorsi.js'

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(RADICE, 'dist')
const BUNDLE_SSR = join(RADICE, 'dist-ssr', 'entry-server.js')

if (!existsSync(join(DIST, 'index.html')) || !existsSync(BUNDLE_SSR)) {
  console.error('Build assente: eseguire prima `npm run build`.')
  process.exit(1)
}

const { renderRoute, SITE_URL } = await import(pathToFileURL(BUNDLE_SSR).href)

function htmlDi(percorso) {
  const file = percorso.endsWith('/') ? join(DIST, percorso, 'index.html') : join(DIST, percorso)
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}

function testo(markup) {
  return markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
}

test('pagina dati-e-fonti: presente e con contenuto leggibile senza JavaScript', () => {
  const percorso = percorsoDatiFonti()
  const html = htmlDi(percorso)
  assert.ok(html, 'pagina dati-e-fonti assente')

  const testoHtml = testo(html)
  assert.ok(testoHtml.includes('Dati e fonti'), 'titolo mancante')
  assert.ok(testoHtml.includes('Metodo'), 'sezione metodo mancante')
  assert.ok(testoHtml.includes('Fonti ufficiali'), 'sezione fonti mancante')
  assert.ok(testoHtml.includes('Precedenza del PDF ufficiale'), 'sezione precedenza mancante')
  assert.ok(testoHtml.includes('Documentazione dell\'indice JSON'), 'sezione documentazione mancante')
})

test('pagina dati-e-fonti: canonical coerente con URL', () => {
  const percorso = percorsoDatiFonti()
  const html = htmlDi(percorso)
  const canonico = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1]
  assert.equal(canonico, `${SITE_URL}${percorso}`, 'canonical non coerente')
})

test('pagina dati-e-fonti: link presente nel footer di tutte le pagine', () => {
  const percorsiCampione = [
    '/',
    '/turni/foligno/',
    '/comune/foligno/',
    '/archivio/foligno/2026-12/',
  ]

  for (const percorso of percorsiCampione) {
    const html = htmlDi(percorso)
    assert.ok(html.includes(`href="${percorsoDatiFonti()}"`), `link dati-e-fonti mancante in ${percorso}`)
  }
})
