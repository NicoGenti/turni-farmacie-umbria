import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'

const DIST = 'dist'
const INDICE = join(DIST, 'dati/v1/indice.json')

function leggiIndice() {
  try {
    return JSON.parse(readFileSync(INDICE, 'utf8'))
  } catch (err) {
    console.error(`Errore lettura ${INDICE}:`, err)
    process.exit(1)
  }
}

function leggiHtml(file) {
  try {
    return readFileSync(join(DIST, file), 'utf8')
  } catch (err) {
    console.error(`Errore lettura ${file}:`, err)
    process.exit(1)
  }
}

function percorsoComune(comune) {
  return `/comune/${comune.slug}/`
}

function percorsoArchivio(ambito, dataISO) {
  return `/archivio/${ambito.id}/${dataISO.slice(0, 7)}/`
}

function testJsonLd(html, expectedTypes) {
  const dom = new JSDOM(html)
  const document = dom.window.document
  const script = document.querySelector('script[type="application/ld+json"]')
  assert(script, 'Script JSON-LD mancante')

  try {
    const jsonLd = JSON.parse(script.textContent)
    assert(jsonLd['@context'] === 'https://schema.org', 'Contesto JSON-LD errato')
    assert(Array.isArray(jsonLd['@graph']), 'Grafo JSON-LD mancante')

    const types = new Set()
    for (const item of jsonLd['@graph']) {
      assert(item['@type'], 'Tipo mancante in elemento JSON-LD')
      types.add(item['@type'])
    }

    for (const type of expectedTypes) {
      assert(types.has(type), `Tipo ${type} mancante in JSON-LD`)
    }
  } catch (err) {
    assert.fail(`JSON-LD non valido: ${err.message}`)
  }
}

function testPagineComuni(indice) {
  const comuni = indice.comuni || []
  assert(comuni.length > 0, 'Nessun comune in indice')

  for (const comune of comuni) {
    const percorso = percorsoComune(comune)
    const html = leggiHtml(`${percorso}index.html`)
    testJsonLd(html, ['WebSite', 'WebPage', 'BreadcrumbList', 'ItemList', 'Pharmacy'])
  }
}

function testPagineArchivio(indice) {
  const ambiti = indice.ambiti || []
  const mesi = new Set()

  for (const ambito of ambiti) {
    for (const turno of indice.turni || []) {
      if (turno.ambito !== ambito.id) continue
      const mese = turno.inizio.slice(0, 7)
      if (mesi.has(mese)) continue
      mesi.add(mese)

      const percorso = percorsoArchivio(ambito, turno.inizio)
      const html = leggiHtml(`${percorso}index.html`)
      testJsonLd(html, ['WebSite', 'WebPage', 'BreadcrumbList', 'ItemList'])
    }
  }
}

function testPagineInformative() {
  const informative = ['guida', 'fonti-e-metodo', 'guida-dati']

  for (const slug of informative) {
    const html = leggiHtml(`/${slug}/index.html`)
    testJsonLd(html, ['WebSite', 'WebPage', 'BreadcrumbList'])
  }
}

function testPaginaNonTrovata() {
  const html = leggiHtml('404.html')
  testJsonLd(html, ['WebSite', 'WebPage', 'BreadcrumbList'])
}

function main() {
  const indice = leggiIndice()
  testPagineComuni(indice)
  testPagineArchivio(indice)
  testPagineInformative()
  testPaginaNonTrovata()
  console.log('✅ Test JSON-LD green')
}

main()
