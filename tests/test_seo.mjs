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

function testMetaTags(html, expected) {
  const dom = new JSDOM(html)
  const document = dom.window.document

  // Test title
  assert.strictEqual(document.title, expected.titolo, 'Titolo errato')

  // Test description
  const description = document.querySelector('meta[name="description"]')
  assert(description, 'Meta description mancante')
  assert.strictEqual(description.content, expected.descrizione, 'Descrizione errata')

  // Test canonical
  const canonical = document.querySelector('link[rel="canonical"]')
  assert(canonical, 'Canonical mancante')
  assert.strictEqual(canonical.href, expected.canonico, 'Canonical errato')

  // Test OpenGraph
  for (const [prop, value] of Object.entries(expected.openGraph)) {
    const meta = document.querySelector(`meta[property="${prop}"]`)
    assert(meta, `Meta OpenGraph ${prop} mancante`)
    assert.strictEqual(meta.content, value, `Meta OpenGraph ${prop} errata`)
  }
}

function testPagineComuni(indice) {
  const comuni = indice.comuni || []
  assert(comuni.length > 0, 'Nessun comune in indice')

  for (const comune of comuni) {
    const percorso = percorsoComune(comune)
    const html = leggiHtml(`${percorso}index.html`)

    const expected = {
      titolo: `Farmacie di turno: ${comune.nome}`,
      descrizione: `Turni delle farmacie a ${comune.nome}: orari, calendario e fonti ufficiali Federfarma Umbria.`,
      canonico: `https://turnifarmacieumbria.it${percorso}`,
      openGraph: {
        'og:title': `Farmacie di turno: ${comune.nome}`,
        'og:description': `Turni delle farmacie a ${comune.nome}: orari, calendario e fonti ufficiali Federfarma Umbria.`,
        'og:url': `https://turnifarmacieumbria.it${percorso}`,
        'og:type': 'website',
        'og:locale': 'it_IT',
        'og:site_name': 'Farmacie di turno in Umbria',
        'og:image': 'https://turnifarmacieumbria.it/icon-512.png',
        'og:image:width': '512',
        'og:image:height': '512',
        'og:image:alt': `Farmacie di turno: ${comune.nome}`,
      },
    }

    testMetaTags(html, expected)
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

      const expected = {
        titolo: `Archivio: ${ambito.nome} — ${mese}`,
        descrizione: `Archivio dei turni delle farmacie a ${ambito.nome} per il mese di ${mese}.`,
        canonico: `https://turnifarmacieumbria.it${percorso}`,
        openGraph: {
          'og:title': `Archivio: ${ambito.nome} — ${mese}`,
          'og:description': `Archivio dei turni delle farmacie a ${ambito.nome} per il mese di ${mese}.`,
          'og:url': `https://turnifarmacieumbria.it${percorso}`,
          'og:type': 'website',
          'og:locale': 'it_IT',
          'og:site_name': 'Farmacie di turno in Umbria',
          'og:image': 'https://turnifarmacieumbria.it/icon-512.png',
          'og:image:width': '512',
          'og:image:height': '512',
          'og:image:alt': `Archivio: ${ambito.nome} — ${mese}`,
        },
      }

      testMetaTags(html, expected)
    }
  }
}

function testPagineInformative() {
  const informative = [
    {
      slug: 'guida',
      titolo: 'Guida ai turni delle farmacie',
      descrizione: 'Come leggere i turni delle farmacie in Umbria: spiegazione dei tipi di turno, dei giorni di copertura e delle fonti ufficiali.',
    },
    {
      slug: 'fonti-e-metodo',
      titolo: 'Fonti e metodo',
      descrizione: 'Come vengono estratti i dati dei turni delle farmacie in Umbria dai PDF ufficiali del sito Federfarma Umbria.',
    },
    {
      slug: 'guida-dati',
      titolo: 'Guida ai dati',
      descrizione: 'Come leggere i dati dei turni delle farmacie in Umbria: spiegazione del formato, delle chiavi e delle convenzioni.',
    },
  ]

  for (const info of informative) {
    const percorso = `/${info.slug}/`
    const html = leggiHtml(`${percorso}index.html`)

    const expected = {
      titolo: info.titolo,
      descrizione: info.descrizione,
      canonico: `https://turnifarmacieumbria.it${percorso}`,
      openGraph: {
        'og:title': info.titolo,
        'og:description': info.descrizione,
        'og:url': `https://turnifarmacieumbria.it${percorso}`,
        'og:type': 'website',
        'og:locale': 'it_IT',
        'og:site_name': 'Farmacie di turno in Umbria',
        'og:image': 'https://turnifarmacieumbria.it/icon-512.png',
        'og:image:width': '512',
        'og:image:height': '512',
        'og:image:alt': info.titolo,
      },
    }

    testMetaTags(html, expected)
  }
}

function testPaginaNonTrovata(indice) {
  const html = leggiHtml('404.html')

  const expected = {
    titolo: 'Pagina non trovata',
    descrizione: 'La pagina richiesta non è disponibile: torna alla ricerca delle farmacie di turno in Umbria.',
    canonico: null,
    openGraph: {
      'og:title': 'Pagina non trovata',
      'og:description': 'La pagina richiesta non è disponibile: torna alla ricerca delle farmacie di turno in Umbria.',
      'og:url': null,
      'og:type': 'website',
      'og:locale': 'it_IT',
      'og:site_name': 'Farmacie di turno in Umbria',
      'og:image': 'https://turnifarmacieumbria.it/icon-512.png',
      'og:image:width': '512',
      'og:image:height': '512',
      'og:image:alt': 'Pagina non trovata',
    },
  }

  const dom = new JSDOM(html)
  const document = dom.window.document

  // Test title
  assert.strictEqual(document.title, expected.titolo, 'Titolo errato')

  // Test description
  const description = document.querySelector('meta[name="description"]')
  assert(description, 'Meta description mancante')
  assert.strictEqual(description.content, expected.descrizione, 'Descrizione errata')

  // Test canonical
  const canonical = document.querySelector('link[rel="canonical"]')
  assert(!canonical, 'Canonical presente in pagina non trovata')

  // Test OpenGraph
  for (const [prop, value] of Object.entries(expected.openGraph)) {
    const meta = document.querySelector(`meta[property="${prop}"]`)
    if (value === null) {
      assert(!meta, `Meta OpenGraph ${prop} presente in pagina non trovata`)
    } else {
      assert(meta, `Meta OpenGraph ${prop} mancante`)
      assert.strictEqual(meta.content, value, `Meta OpenGraph ${prop} errata`)
    }
  }
}

function main() {
  const indice = leggiIndice()
  testPagineComuni(indice)
  testPagineArchivio(indice)
  testPagineInformative()
  testPaginaNonTrovata(indice)
  console.log('✅ Test SEO green')
}

main()
