// Test degli archivi mensili: una pagina per ogni mese con dati strutturati
// (nessun mese costruito da un modello), turni giorno per giorno nel HTML raw,
// canonical coerente, dati-iniziali minimi senza idratazione.
// Uso: npm run build && npm run test:archivi
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { percorsoAmbito, percorsoArchivio, slugAmbito, titoloPagina } from '../src/percorsi.js'
import { mesiArchivio, titleCase, turniPerGiorno } from '../src/turni.js'
import indice from '../data/indice.json' with { type: 'json' }

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(RADICE, 'dist')

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('Build assente: eseguire prima `npm run build`.')
  process.exit(1)
}

function htmlDi(percorso) {
  const file = join(DIST, percorso, 'index.html')
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}

// React SSR escapa gli apostrofi come &#x27;: i confronti sul testo visibile
// vanno fatti sul testo decodificato, non sul markup grezzo.
function decodificaEntita(testoHtml) {
  return testoHtml
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&amp;/g, '&')
}

function testo(markup) {
  return decodificaEntita(markup.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ')
}

function chunkDi(ambitoId) {
  const ambito = indice.ambiti.find((a) => a.id === ambitoId)
  return ambito.chunk.flatMap((nome) =>
    JSON.parse(readFileSync(join(RADICE, 'data', 'ambiti', `${nome}.json`), 'utf8')))
}

function datiIniziali(html) {
  const trovato = html.match(/<script id="dati-iniziali" type="application\/json">([\s\S]*?)<\/script>/)
  return trovato ? JSON.parse(trovato[1]) : null
}

const mesiPerAmbito = new Map(indice.ambiti.map((a) => [a.id, mesiArchivio(chunkDi(a.id))]))

test('archivi: pagine solo per i mesi con dati strutturati, tutte presenti', () => {
  let totale = 0
  for (const ambito of indice.ambiti) {
    const mesi = mesiPerAmbito.get(ambito.id)
    totale += mesi.length
    for (const yyyyMm of mesi) {
      const percorso = percorsoArchivio(slugAmbito(ambito.id), yyyyMm)
      assert.ok(htmlDi(percorso), `archivio assente: ${percorso}`)
    }
  }
  assert.ok(totale > 0, 'nessun mese con dati strutturati')
})

test('archivi: nessuna pagina per i mesi senza dati', () => {
  for (const ambito of indice.ambiti) {
    const conDati = new Set(mesiPerAmbito.get(ambito.id))
    const copertura = mesiPerAmbito.get(ambito.id)
    assert.equal(conDati.size, copertura.length)
    // un mese adiacente senza dati non deve esistere come pagina
    for (const yyyyMm of copertura) {
      const [yyyy, mm] = yyyyMm.split('-').map(Number)
      const successivo = mm === 12 ? `${yyyy + 1}-01` : `${yyyy}-${String(mm + 1).padStart(2, '0')}`
      if (!conDati.has(successivo)) {
        assert.ok(!htmlDi(percorsoArchivio(slugAmbito(ambito.id), successivo)),
          `${ambito.id}: pagina archivio non dovuta per ${successivo}`)
      }
    }
  }
})

test('archivi: titolo, sezioni e canonical coerenti', () => {
  for (const ambito of indice.ambiti) {
    for (const yyyyMm of mesiPerAmbito.get(ambito.id)) {
      const percorso = percorsoArchivio(slugAmbito(ambito.id), yyyyMm)
      const html = htmlDi(percorso)
      const rotta = { tipo: 'archivio', zoneSlug: slugAmbito(ambito.id), yyyyMm, ambitoId: ambito.id }
      const titolo = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? ''
      assert.equal(titolo, titoloPagina(rotta, indice), `title non conforme per ${percorso}`)
      assert.equal(titolo.length <= 70, true, `title oltre 70 caratteri: ${titolo}`)

      const canonico = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1]
      assert.ok(canonicoValido(canonico, percorso), `canonical non coerente per ${percorso}`)

      const testoHtml = testo(html)
      assert.ok(testoHtml.includes('Turni del mese'), `sezione turni mancante per ${percorso}`)
      assert.ok(testoHtml.includes('Altri mesi della zona'), `${percorso}: mesi mancanti`)
      assert.ok(testoHtml.includes('Comuni serviti'), `${percorso}: comuni mancanti`)
      assert.ok(testoHtml.includes('Copertura temporale'), `${percorso}: copertura mancante`)
      assert.ok(testoHtml.includes('Fonti ufficiali (PDF Federfarma Umbria)'), `${percorso}: fonti mancanti`)
      assert.ok(html.includes(`href="${percorsoAmbito(ambito.id)}"`),
        `${percorso}: link alla zona mancante`)
    }
  }
})

function canonicoValido(canonico, percorso) {
  return canonico?.startsWith('https://') && canonico.endsWith(percorso)
}

test('archivi: i turni di ogni giorno con dati sono nel HTML raw', () => {
  const campione = indice.ambiti
    .map((a) => ({ ambito: a, mesi: mesiPerAmbito.get(a.id) }))
    .filter(({ mesi }) => mesi.length > 0)
    .slice(0, 3)
  for (const { ambito, mesi } of campione) {
    for (const yyyyMm of mesi.slice(0, 2)) {
      const percorso = percorsoArchivio(slugAmbito(ambito.id), yyyyMm)
      const html = htmlDi(percorso)
      const testoHtml = testo(html)
      const dataset = { ...indice, turni: chunkDi(ambito.id) }
      const [yyyy, mm] = yyyyMm.split('-').map(Number)
      const giorni = new Date(yyyy, mm, 0).getDate()
      let giorniConTurni = 0
      for (let giorno = 1; giorno <= giorni; giorno += 1) {
        const iso = `${yyyy}-${String(mm).padStart(2, '0')}-${String(giorno).padStart(2, '0')}`
        const turni = turniPerGiorno(dataset, ambito.id, iso)
        if (turni.length === 0) continue
        giorniConTurni += 1
        for (const turno of turni) {
          for (const farmacia of turno.farmacie ?? []) {
            assert.ok(testoHtml.includes(titleCase(farmacia.nome)),
              `${percorso}: farmacia ${farmacia.nome} del ${iso} non visibile`)
          }
        }
      }
      assert.ok(giorniConTurni > 0, `${percorso}: mese senza turni non dovuto`)
    }
  }
})

test('archivi: dati-iniziali minimi, senza chunk né idratazione', () => {
  const campione = indice.ambiti
    .map((a) => ({ ambito: a, mesi: mesiPerAmbito.get(a.id) }))
    .filter(({ mesi }) => mesi.length > 0)
    .slice(0, 3)
  for (const { ambito, mesi } of campione) {
    const yyyyMm = mesi[0]
    const percorso = percorsoArchivio(slugAmbito(ambito.id), yyyyMm)
    const dati = datiIniziali(htmlDi(percorso))
    assert.ok(dati, `${percorso}: dati-iniziali assenti`)
    assert.deepEqual(dati.rotta,
      { tipo: 'archivio', zoneSlug: slugAmbito(ambito.id), yyyyMm, ambitoId: ambito.id })
    assert.equal(dati.mese, yyyyMm)
    assert.equal('chunk' in dati, false, `${percorso}: chunk non dovuto nei dati-iniziali`)
    assert.equal('indice' in dati, false, `${percorso}: indice non dovuto nei dati-iniziali`)
  }
})

test('archivi: JSON-LD senza Pharmacy né FAQPage', () => {
  const campione = indice.ambiti
    .map((a) => ({ ambito: a, mesi: mesiPerAmbito.get(a.id) }))
    .filter(({ mesi }) => mesi.length > 0)
    .slice(0, 3)
  for (const { ambito, mesi } of campione) {
    const percorso = percorsoArchivio(slugAmbito(ambito.id), mesi[0])
    const html = htmlDi(percorso)
    const trovati = [...html.matchAll(/<script type="application\/ld+json">([\s\S]*?)<\/script>/g)]
    assert.equal(trovati.length, 1, `${percorso}: blocchi JSON-LD ${trovati.length}`)
    const grafo = JSON.parse(trovati[0][1])
    const tipi = JSON.stringify(grafo)
    assert.ok(!tipi.includes('"Pharmacy"'), `${percorso}: Pharmacy non dovuta`)
    assert.ok(!tipi.includes('"FAQPage"'), `${percorso}: FAQPage non dovuta`)
    assert.ok(tipi.includes('"BreadcrumbList"'), `${percorso}: BreadcrumbList attesa`)
  }
})
