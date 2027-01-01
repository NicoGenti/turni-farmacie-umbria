import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { parseHTML } from 'linkedom'
import { rottaDaPercorso, percorsoRotta } from '../src/percorsi.js'
import { toISO } from '../src/turni.js'

const indice = JSON.parse(await readFile('./data/turni.json', 'utf-8'))
const oggi = toISO(new Date())

async function leggiHtml(percorso) {
  const path = join('dist', percorso, 'index.html')
  return await readFile(path, 'utf-8')
}

function assertCanonical(documento, rotta) {
  const canonical = documento.querySelector('link[rel="canonical"]')
  assert(canonical, 'Canonical link mancante')
  assert.equal(canonical.getAttribute('href'), `https://turnifarmacieumbria.it${percorsoRotta(rotta)}`)
}

function assertJsonLd(documento) {
  const script = documento.querySelector('script[type="application/ld+json"]')
  assert(script, 'Script JSON-LD mancante')
  const jsonLd = JSON.parse(script.textContent)
  assert.equal(jsonLd['@context'], 'https://schema.org')
  assert(Array.isArray(jsonLd['@graph']), 'Grafo JSON-LD non valido')
}

function assertBreadcrumb(documento, rotta) {
  const script = documento.querySelector('script[type="application/ld+json"]')
  const jsonLd = JSON.parse(script.textContent)
  const breadcrumb = jsonLd['@graph'].find((n) => n['@type'] === 'BreadcrumbList')
  assert(breadcrumb, 'BreadcrumbList mancante')
  assert(Array.isArray(breadcrumb.itemListElement), 'Elementi BreadcrumbList non validi')

  if (rotta.tipo === 'ambito') {
    const ambito = indice.ambiti.find((a) => a.id === rotta.ambitoId)
    assert(ambito, 'Ambito non trovato')
    assert.equal(breadcrumb.itemListElement.length, 3, 'BreadcrumbList lunghezza errata')
    assert.equal(breadcrumb.itemListElement[1].name, `Farmacie di turno in provincia di ${ambito.provincia === 'PG' ? 'Perugia' : 'Terni'}`)
    assert.equal(breadcrumb.itemListElement[2].name, `Farmacie di turno: ${ambito.nome}`)
  } else if (rotta.tipo === 'provincia') {
    assert.equal(breadcrumb.itemListElement.length, 2, 'BreadcrumbList lunghezza errata')
    assert.equal(breadcrumb.itemListElement[1].name, `Farmacie di turno in provincia di ${rotta.provincia === 'PG' ? 'Perugia' : 'Terni'}`)
  } else if (rotta.tipo === 'informativa') {
    assert.equal(breadcrumb.itemListElement.length, 2, 'BreadcrumbList lunghezza errata')
    assert.equal(breadcrumb.itemListElement[1].name, rotta.slug === 'guida' ? 'Guida ai turni delle farmacie' : rotta.slug === 'fonti-e-metodo' ? 'Fonti e metodo' : 'Guida ai dati')
  }
}

function assertItemListZone(documento, rotta) {
  const script = documento.querySelector('script[type="application/ld+json"]')
  const jsonLd = JSON.parse(script.textContent)
  const itemList = jsonLd['@graph'].find((n) => n['@type'] === 'ItemList' && n['@id'].endsWith('#zone'))
  assert(itemList, 'ItemList zone mancante')
  assert(Array.isArray(itemList.itemListElement), 'Elementi ItemList zone non validi')

  if (rotta.tipo === 'home') {
    assert.equal(itemList.name, 'Tutte le zone dell’Umbria')
    assert.equal(itemList.numberOfItems, indice.ambiti.length)
  } else if (rotta.tipo === 'provincia') {
    assert.equal(itemList.name, 'Zone e comuni della provincia')
    const ambiti = indice.ambiti.filter((a) => a.provincia === rotta.provincia)
    assert.equal(itemList.numberOfItems, ambiti.length)
  }
}

function assertItemListFarmacie(documento, rotta, dataISO) {
  const script = documento.querySelector('script[type="application/ld+json"]')
  const jsonLd = JSON.parse(script.textContent)
  const itemList = jsonLd['@graph'].find((n) => n['@type'] === 'ItemList' && n['@id'].endsWith('#farmacie'))
  const farmacie = jsonLd['@graph'].filter((n) => n['@type'] === 'Pharmacy')

  if (rotta.tipo === 'ambito') {
    assert(itemList, 'ItemList farmacie mancante')
    assert(Array.isArray(itemList.itemListElement), 'Elementi ItemList farmacie non validi')
    assert(farmacie.length > 0, 'Nessuna farmacia trovata')
    assert.equal(itemList.numberOfItems, farmacie.length)
  } else {
    assert(!itemList, 'ItemList farmacie presente in pagina non ambito')
    assert.equal(farmacie.length, 0, 'Farmacie presenti in pagina non ambito')
  }
}

async function testPrerender() {
  const rotte = [
    { tipo: 'home' },
    ...indice.ambiti.map((a) => ({ tipo: 'ambito', ambitoId: a.id })),
    ...indice.ambiti.map((a) => ({ tipo: 'comune', comune: a.id })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-12' })),
    { tipo: 'informativa', slug: 'guida' },
    { tipo: 'informativa', slug: 'fonti-e-metodo' },
    { tipo: 'informativa', slug: 'guida-dati' },
  ]

  for (const rotta of rotte) {
    const percorso = percorsoRotta(rotta)
    const html = await leggiHtml(percorso)
    const documento = parseHTML(html).document

    assertCanonical(documento, rotta)
    assertJsonLd(documento)
    assertBreadcrumb(documento, rotta)
    assertItemListZone(documento, rotta)
    assertItemListFarmacie(documento, rotta, oggi)
  }

  console.log('✅ Tutti i test di prerender sono passati')
}

await testPrerender()
