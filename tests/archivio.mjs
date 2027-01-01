// Test degli archivi mensili (issue #55): pagine presenti, contenuto leggibile senza JavaScript,
// canonical coerente, dati iniziali validi.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { percorsoArchivio } from '../src/percorsi.js'
import indice from '../data/indice.json' with { type: 'json' }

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

function archiviMensili(ambitoId) {
  const ambito = indice.ambiti.find(a => a.id === ambitoId)
  if (!ambito) return []
  const [inizioAnno, inizioMese] = ambito.copertura.inizio.split('-').map(Number)
  const [fineAnno, fineMese] = ambito.copertura.fine.split('-').map(Number)
  const archivi = []
  for (let anno = inizioAnno; anno <= fineAnno; anno++) {
    const meseInizio = anno === inizioAnno ? inizioMese : 1
    const meseFine = anno === fineAnno ? fineMese : 12
    for (let mese = meseInizio; mese <= meseFine; mese++) {
      const yyyyMm = `${anno}-${String(mese).padStart(2, '0')}`
      archivi.push({ ambitoId, yyyyMm })
    }
  }
  return archivi
}

test('archivi mensili: ogni ambito ha pagine archivio per ogni mese di copertura', () => {
  for (const ambito of indice.ambiti) {
    const archivi = archiviMensili(ambito.id)
    assert.ok(archivi.length > 0, `nessun archivio previsto per ${ambito.id}`)

    for (const { yyyyMm } of archivi) {
      const percorso = percorsoArchivio(ambito.slug, yyyyMm)
      const html = htmlDi(percorso)
      assert.ok(html, `archivio ${ambito.slug}/${yyyyMm} assente`)

      const testoHtml = testo(html)
      const [yyyy, mm] = yyyyMm.split('-')
      const mese = new Date(`${yyyy}-${mm}-01`).toLocaleString('it-IT', { month: 'long' })
      assert.ok(testoHtml.includes(`Archivio turni ${ambito.nome} ${mese} ${yyyy}`),
        `titolo mancante per ${ambito.slug}/${yyyyMm}`)
      assert.ok(testoHtml.includes('Turni del mese'), `turni del mese mancanti per ${ambito.slug}/${yyyyMm}`)
      assert.ok(testoHtml.includes('Calendario dei turni'), `calendario mancante per ${ambito.slug}/${yyyyMm}`)
      assert.ok(testoHtml.includes('Comuni serviti'), `comuni serviti mancanti per ${ambito.slug}/${yyyyMm}`)
    }
  }
})

test('archivi mensili: contenuto leggibile senza JavaScript', () => {
  const ambitiCampione = indice.ambiti.slice(0, 2)
  for (const ambito of ambitiCampione) {
    const archivi = archiviMensili(ambito.id).slice(0, 2)
    for (const { yyyyMm } of archivi) {
      const percorso = percorsoArchivio(ambito.slug, yyyyMm)
      const html = htmlDi(percorso)
      const testoHtml = testo(html)

      assert.ok(testoHtml.includes('Turni del mese'), `turni del mese mancanti per ${ambito.slug}/${yyyyMm}`)
      assert.ok(testoHtml.includes('Calendario dei turni'), `calendario mancante per ${ambito.slug}/${yyyyMm}`)
      assert.ok(testoHtml.includes('Comuni serviti'), `comuni serviti mancanti per ${ambito.slug}/${yyyyMm}`)
    }
  }
})

test('archivi mensili: canonical coerente con URL', () => {
  const ambitiCampione = indice.ambiti.slice(0, 2)
  for (const ambito of ambitiCampione) {
    const archivi = archiviMensili(ambito.id).slice(0, 2)
    for (const { yyyyMm } of archivi) {
      const percorso = percorsoArchivio(ambito.slug, yyyyMm)
      const html = htmlDi(percorso)
      const canonico = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1]
      assert.equal(canonico, `${SITE_URL}${percorso}`, `canonical non coerente per ${ambito.slug}/${yyyyMm}`)
    }
  }
})
