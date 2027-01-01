// Test delle pagine comune (issue #55): contenuto unico per comune, turni nel HTML raw,
// JSON-LD valido con Pharmacy e openingHoursSpecification per turni single-day strict.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { percorsoComune } from '../src/percorsi.js'
import comuniIstat from '../data/comuni-istat.json' with { type: 'json' }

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

function jsonLdDi(html) {
  const trovati = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  if (trovati.length !== 1) return { errore: `trovati ${trovati.length} blocchi JSON-LD` }
  try {
    return { grafo: JSON.parse(trovati[0][1]) }
  } catch {
    return { errore: 'JSON-LD non parsabile' }
  }
}

function raccogli(valore, chiave, trovati = []) {
  if (Array.isArray(valore)) {
    for (const v of valore) raccogli(v, chiave, trovati)
  } else if (valore && typeof valore === 'object') {
    for (const [k, v] of Object.entries(valore)) {
      if (k === chiave && typeof v === 'string') trovati.push(v)
      raccogli(v, chiave, trovati)
    }
  }
  return trovati
}

test('pagine comune: ogni comune ha una pagina con contenuto unico e turni nel HTML raw', () => {
  for (const comune of comuniIstat) {
    const percorso = percorsoComune(comune.slug)
    const html = htmlDi(percorso)
    assert.ok(html, `pagina comune ${comune.slug} assente`)

    const testoHtml = testo(html)
    assert.ok(testoHtml.includes(`Farmacie di turno a ${comune.nome}`), `titolo mancante per ${comune.slug}`)
    assert.ok(testoHtml.includes('Turni di oggi'), `turni di oggi mancanti per ${comune.slug}`)
    assert.ok(testoHtml.includes('Turni di domani'), `turni di domani mancanti per ${comune.slug}`)
    assert.ok(testoHtml.includes('Calendario dei turni'), `calendario mancante per ${comune.slug}`)
    assert.ok(testoHtml.includes('Comuni serviti'), `comuni serviti mancanti per ${comune.slug}`)
    assert.ok(testoHtml.includes('Copertura temporale'), `copertura temporale mancante per ${comune.slug}`)

    const { grafo, errore } = jsonLdDi(html)
    assert.ok(!errore, `JSON-LD non valido per ${comune.slug}: ${errore}`)
    const farmacie = raccogli(grafo, '@type').filter(t => t === 'Pharmacy').length
    assert.ok(farmacie > 0, `nessuna Pharmacy in JSON-LD per ${comune.slug}`)
    const orari = raccogli(grafo, '@type').filter(t => t === 'OpeningHoursSpecification').length
    assert.ok(orari > 0, `nessun OpeningHoursSpecification in JSON-LD per ${comune.slug}`)
  }
})

test('pagine comune: JSON-LD valido con Pharmacy e openingHoursSpecification per turni single-day strict', () => {
  const comuniCampione = comuniIstat.slice(0, 5)
  for (const comune of comuniCampione) {
    const percorso = percorsoComune(comune.slug)
    const html = htmlDi(percorso)
    const { grafo } = jsonLdDi(html)

    const farmacie = (grafo['@graph'] ?? []).filter(n => n['@type'] === 'Pharmacy')
    assert.ok(farmacie.length > 0, `nessuna Pharmacy in JSON-LD per ${comune.slug}`)

    const orari = farmacie.flatMap(f => f.openingHoursSpecification ?? [])
    assert.ok(orari.length > 0, `nessun OpeningHoursSpecification in JSON-LD per ${comune.slug}`)

    for (const orario of orari) {
      assert.match(orario.opens, /^([01]\d|2[0-3]):([0-5]\d)$/)
      assert.match(orario.closes, /^([01]\d|2[0-3]):([0-5]\d)$/)
      assert.ok(orario.opens < orario.closes, `orario non valido: ${orario.opens}-${orario.closes}`)
      assert.match(orario.validFrom, /^\d{4}-\d{2}-\d{2}$/)
      assert.match(orario.validThrough, /^\d{4}-\d{2}-\d{2}$/)
    }
  }
})

test('pagine comune: FAQPage presente con domande e risposte derivabili dai dati', () => {
  const comuniCampione = comuniIstat.slice(0, 3)
  for (const comune of comuniCampione) {
    const percorso = percorsoComune(comune.slug)
    const html = htmlDi(percorso)
    const { grafo } = jsonLdDi(html)

    const faq = (grafo['@graph'] ?? []).find(n => n['@type'] === 'FAQPage')
    assert.ok(faq, `FAQPage mancante per ${comune.slug}`)

    const domande = faq.mainEntity
    assert.ok(Array.isArray(domande) && domande.length >= 3, `domande insufficienti per ${comune.slug}`)

    for (const domanda of domande) {
      assert.ok(domanda['@type'] === 'Question', `tipo domanda non valido per ${comune.slug}`)
      assert.ok(domanda.name.length > 0, `testo domanda mancante per ${comune.slug}`)
      assert.ok(domanda.acceptedAnswer['@type'] === 'Answer', `tipo risposta non valido per ${comune.slug}`)
      assert.ok(domanda.acceptedAnswer.text.length > 0, `testo risposta mancante per ${comune.slug}`)
    }
  }
})
