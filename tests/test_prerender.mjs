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

function testPagineComuni(indice) {
  const comuni = indice.comuni || []
  assert(comuni.length > 0, 'Nessun comune in indice')

  for (const comune of comuni) {
    const percorso = percorsoComune(comune)
    const html = leggiHtml(`${percorso}index.html`)
    const dom = new JSDOM(html)
    const document = dom.window.document

    // Test canonical
    const canonical = document.querySelector('link[rel="canonical"]')
    assert(canonical, `Canonical mancante in ${percorso}`)
    assert(canonical.href.endsWith(percorso), `Canonical errato in ${percorso}`)

    // Test contenuto unico
    const contenuto = document.querySelector('main').textContent
    assert(contenuto.includes(comune.nome), `Contenuto mancante in ${percorso}`)

    // Test calendario
    const calendario = document.querySelector('#calendario-titolo')
    assert(calendario, `Calendario mancante in ${percorso}`)

    // Test finestra copertura
    const copertura = document.querySelector('#copertura-titolo')
    assert(copertura, `Finestra copertura mancante in ${percorso}`)

    // Test link PDF
    const pdf = document.querySelector('a[href*=".pdf"]')
    assert(pdf, `Link PDF mancante in ${percorso}`)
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
      const dom = new JSDOM(html)
      const document = dom.window.document

      // Test canonical
      const canonical = document.querySelector('link[rel="canonical"]')
      assert(canonical, `Canonical mancante in ${percorso}`)
      assert(canonical.href.endsWith(percorso), `Canonical errato in ${percorso}`)

      // Test contenuto unico
      const contenuto = document.querySelector('main').textContent
      assert(contenuto.includes(ambito.nome), `Contenuto mancante in ${percorso}`)
      assert(contenuto.includes(mese), `Mese mancante in ${percorso}`)

      // Test vista mese
      const vistaMese = document.querySelector('#vista-mese-titolo')
      assert(vistaMese, `Vista mese mancante in ${percorso}`)
    }
  }
}

function testJsonLd(html) {
  const dom = new JSDOM(html)
  const document = dom.window.document
  const script = document.querySelector('script[type="application/ld+json"]')
  assert(script, 'Script JSON-LD mancante')

  try {
    const jsonLd = JSON.parse(script.textContent)
    assert(jsonLd['@context'] === 'https://schema.org', 'Contesto JSON-LD errato')
    assert(Array.isArray(jsonLd['@graph']), 'Grafo JSON-LD mancante')
  } catch (err) {
    assert.fail(`JSON-LD non valido: ${err.message}`)
  }
}

function testPagineJsonLd(indice) {
  const comuni = indice.comuni || []
  const ambiti = indice.ambiti || []

  // Test home
  const home = leggiHtml('index.html')
  testJsonLd(home)

  // Test comuni
  for (const comune of comuni) {
    const percorso = percorsoComune(comune)
    const html = leggiHtml(`${percorso}index.html`)
    testJsonLd(html)
  }

  // Test zone
  for (const ambito of ambiti) {
    const percorso = `/turni/${ambito.id}/`
    const html = leggiHtml(`${percorso}index.html`)
    testJsonLd(html)
  }

  // Test informative
  const informative = ['guida', 'fonti-e-metodo', 'guida-dati']
  for (const slug of informative) {
    const html = leggiHtml(`/${slug}/index.html`)
    testJsonLd(html)
  }

  // Test archivio
  const mesi = new Set()
  for (const ambito of ambiti) {
    for (const turno of indice.turni || []) {
      if (turno.ambito !== ambito.id) continue
      const mese = turno.inizio.slice(0, 7)
      if (mesi.has(mese)) continue
      mesi.add(mese)

      const percorso = percorsoArchivio(ambito, turno.inizio)
      const html = leggiHtml(`${percorso}index.html`)
      testJsonLd(html)
    }
  }
}

function testSitemap() {
  const sitemap = leggiHtml('sitemap.xml')
  const dom = new JSDOM(sitemap, { contentType: 'application/xml' })
  const document = dom.window.document
  const urls = document.querySelectorAll('url')

  assert(urls.length > 0, 'Nessun URL nel sitemap')

  for (const url of urls) {
    const loc = url.querySelector('loc')
    const lastmod = url.querySelector('lastmod')
    assert(loc, 'URL senza loc')
    assert(lastmod, 'URL senza lastmod')
    assert(loc.textContent.startsWith('https://turnifarmacieumbria.it/'), 'URL non assoluto')
  }
}

function testLlms() {
  const llms = leggiHtml('llms.txt')
  assert(llms.includes('Nome sito: Farmacie di turno in Umbria'), 'Nome sito mancante')
  assert(llms.includes('URL: https://turnifarmacieumbria.it'), 'URL mancante')
  assert(llms.includes('Descrizione:'), 'Descrizione mancante')
  assert(llms.includes('Fonti dati:'), 'Fonti dati mancante')
}

function main() {
  const indice = leggiIndice()
  testPagineComuni(indice)
  testPagineArchivio(indice)
  testPagineJsonLd(indice)
  testSitemap()
  testLlms()
  console.log('✅ Test prerender green')
}

main()
