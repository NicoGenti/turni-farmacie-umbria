// Test delle pagine comune: contenuto unico per comune, turni di oggi nel HTML
// raw, JSON-LD coerente con i dati (Pharmacy, openingHoursSpecification solo per
// turni univoci, FAQPage solo con risposte derivabili), avviso onesto per i comuni
// senza zona. Uso: npm run build && npm run test:comuni
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { percorsoComune, percorsoProvincia } from '../src/percorsi.js'
import {
  coperturaTurni, titleCase, turniPerGiorno, ultimoGiornoCoperto,
} from '../src/turni.js'
import indice from '../data/indice.json' with { type: 'json' }
import comuniIstat from '../data/comuni-istat.json' with { type: 'json' }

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

function jsonLdDi(html) {
  const trovati = [...html.matchAll(/<script type="application\/ld+json">([\s\S]*?)<\/script>/g)]
  if (trovati.length !== 1) return null
  try {
    return JSON.parse(trovati[0][1])
  } catch {
    return null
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

function datiIniziali(html) {
  const trovato = html.match(/<script id="dati-iniziali" type="application\/json">([\s\S]*?)<\/script>/)
  return trovato ? JSON.parse(trovato[1]) : null
}

const ORARIO_STRICT = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/

// Rispecchia la logica di src/jsonld.js: quante risposte FAQ sono derivabili.
function domandeDerivabili(comune, chunk, dataISO) {
  if (!comune.ambitoId || !dataISO || !Array.isArray(chunk)) return 0
  const dataset = { ...indice, turni: chunk }
  const turni = turniPerGiorno(dataset, comune.ambitoId, dataISO)
  let domande = 0
  if (turni.length > 0) {
    const nomi = [...new Set(turni.flatMap((t) => (t.farmacie ?? []).map((f) => titleCase(f.nome))))]
    if (nomi.length > 0) domande += 1
    if (turni.flatMap((t) => t.farmacie ?? []).some((f) => f.telefono)) domande += 1
    if (turni.some((t) => t.orario)) domande += 1
    if (turni.some((t) => /notturn/i.test(t.tipo ?? ''))) domande += 1
  }
  if ((indice.comuni ?? []).some((c) => c.ambitoId === comune.ambitoId)) domande += 1
  if (coperturaTurni(chunk)) domande += 1
  return domande
}

test('pagine comune: ogni comune umbro ha una pagina con titolo e contenuto unico', () => {
  const sintesi = new Set()
  for (const comune of comuniIstat) {
    const percorso = percorsoComune(comune.slug)
    const html = htmlDi(percorso)
    assert.ok(html, `pagina comune ${comune.slug} assente`)

    const titolo = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? ''
    const atteso = `Farmacia di turno a ${comune.nome} oggi`
    assert.ok(titolo === `${atteso} | Turni Farmacie Umbria` || titolo === atteso,
      `title non conforme per ${comune.slug}: ${titolo}`)
    assert.ok(html.includes(`<h1`), `H1 mancante per ${comune.slug}`)

    const paragrafo = html.match(/<p id="sintesi-comune">([\s\S]*?)<\/p>/)
    assert.ok(paragrafo, `sintesi unica mancante per ${comune.slug}`)
    const sintesiComune = testo(paragrafo[1])
    assert.ok(sintesiComune.includes(comune.nome), `sintesi senza nome per ${comune.slug}`)
    assert.ok(!sintesi.has(sintesiComune), `sintesi duplicata per ${comune.slug}`)
    sintesi.add(sintesiComune)
  }
  assert.equal(sintesi.size, comuniIstat.length)
})

test('pagine comune: almeno 100 parole di contenuto per pagina (no thin content)', () => {
  for (const comune of comuniIstat) {
    const html = htmlDi(percorsoComune(comune.slug))
    const radice = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? html
    const parole = (testo(radice).match(/\S+/g) ?? []).length
    assert.ok(parole >= 100, `${comune.slug}: solo ${parole} parole`)
  }
})

test('pagine comune: i comuni con zona mostrano i turni di oggi e di domani nel HTML raw', () => {
  const conZona = comuniIstat.filter((c) => c.ambitoId)
  assert.ok(conZona.length >= 70, `troppi comuni senza zona: ${comuniIstat.length - conZona.length}`)
  for (const comune of conZona) {
    const html = htmlDi(percorsoComune(comune.slug))
    const testoHtml = testo(html)
    assert.ok(testoHtml.includes('Turni del giorno successivo'),
      `giorno successivo mancante per ${comune.slug}`)
    assert.ok(testoHtml.includes('Calendario dei turni del mese'),
      `calendario mancante per ${comune.slug}`)
    assert.ok(testoHtml.includes('Copertura temporale'),
      `copertura mancante per ${comune.slug}`)
    assert.ok(testoHtml.includes('Fonti ufficiali (PDF Federfarma Umbria)'),
      `fonti mancanti per ${comune.slug}`)
    assert.ok(testoHtml.includes('Comuni e località della stessa rotazione'),
      `comuni della zona mancanti per ${comune.slug}`)
  }
})

test('pagine comune: farmacie di oggi nel HTML e nel JSON-LD, coerenti con i dati', () => {
  const conZona = comuniIstat.filter((c) => c.ambitoId)
  for (const comune of conZona) {
    const percorso = percorsoComune(comune.slug)
    const html = htmlDi(percorso)
    const dati = datiIniziali(html)
    assert.ok(Array.isArray(dati?.chunk), `chunk assente per ${comune.slug}`)
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(dati?.dataISO ?? ''), `dataISO assente per ${comune.slug}`)

    const dataset = { ...indice, turni: dati.chunk }
    const turni = turniPerGiorno(dataset, comune.ambitoId, dati.dataISO)
    const attese = [...new Set(turni.flatMap((t) => (t.farmacie ?? []).map((f) => titleCase(f.nome))))]
    const testoHtml = testo(html)
    for (const nome of attese) {
      assert.ok(testoHtml.includes(nome), `${comune.slug}: farmacia ${nome} non visibile`)
    }

    const grafo = jsonLdDi(html)
    assert.ok(grafo, `JSON-LD non valido per ${comune.slug}`)
    const nodi = grafo['@graph'] ?? []
    const nelJsonLd = new Set(nodi.filter((n) => n['@type'] === 'Pharmacy').map((n) => n.name))
    assert.deepEqual([...nelJsonLd].sort(), attese.sort(),
      `${comune.slug}: Pharmacy nel JSON-LD non coerenti con i turni del giorno`)

    // openingHoursSpecification solo per turni univoci di un solo giorno
    const strict = turni.some((t) => ORARIO_STRICT.test(t.orario ?? '')
      && t.inizio === dati.dataISO && ultimoGiornoCoperto(t) === dati.dataISO)
    const orari = nodi.filter((n) => n['@type'] === 'Pharmacy')
      .flatMap((n) => n.openingHoursSpecification ?? [])
    if (!strict) {
      assert.equal(orari.length, 0,
        `${comune.slug}: openingHoursSpecification senza turno univoco`)
    }
    for (const o of orari) {
      assert.equal(o.validFrom, dati.dataISO)
      assert.equal(o.validThrough, dati.dataISO)
      assert.ok(o.opens < o.closes, `${comune.slug}: orario non valido`)
    }
  }
})

test('pagine comune: FAQPage solo con risposte derivabili, senza segnaposto', () => {
  for (const comune of comuniIstat) {
    const percorso = percorsoComune(comune.slug)
    const html = htmlDi(percorso)
    const dati = datiIniziali(html)
    const grafo = jsonLdDi(html)
    const faq = (grafo['@graph'] ?? []).find((n) => n['@type'] === 'FAQPage')
    const attese = domandeDerivabili(comune, dati?.chunk ?? null, dati?.dataISO ?? null)

    if (attese < 3) {
      assert.ok(!faq, `${comune.slug}: FAQPage non derivabile ma presente`)
      continue
    }
    assert.ok(faq, `${comune.slug}: FAQPage attesa (${attese} risposte derivabili) ma assente`)
    const domande = faq.mainEntity
    assert.ok(domande.length >= 3 && domande.length <= 5,
      `${comune.slug}: numero domande ${domande.length}`)
    for (const domanda of domande) {
      assert.equal(domanda['@type'], 'Question')
      assert.ok(domanda.name.includes(comune.nome) || domanda.name.length > 10,
        `${comune.slug}: domanda senza senso`)
      const risposta = domanda.acceptedAnswer?.text ?? ''
      assert.ok(risposta.length > 30, `${comune.slug}: risposta troppo corta`)
      assert.ok(!risposta.includes('['), `${comune.slug}: segnaposto nella risposta`)
    }
    // la prima risposta, quando ci sono turni, contiene i nomi reali delle farmacie
    const dataset = { ...indice, turni: dati.chunk ?? [] }
    const turni = turniPerGiorno(dataset, comune.ambitoId, dati.dataISO)
    if (turni.length > 0) {
      const nomi = turni.flatMap((t) => (t.farmacie ?? []).map((f) => titleCase(f.nome)))
      const primaRisposta = domande[0].acceptedAnswer.text
      assert.ok(nomi.some((n) => primaRisposta.includes(n)),
        `${comune.slug}: prima risposta senza farmacie reali`)
    }
  }
})

test('pagine comune: comuni senza zona con avviso onesto, nessun dato inventato', () => {
  const senzaZona = comuniIstat.filter((c) => !c.ambitoId)
  assert.ok(senzaZona.length > 0, 'attesi comuni senza zona')
  for (const comune of senzaZona) {
    const percorso = percorsoComune(comune.slug)
    const html = htmlDi(percorso)
    const testoHtml = testo(html)
    assert.ok(testoHtml.includes(`Nessuna zona dei turni associata a ${comune.nome}`),
      `${comune.slug}: avviso mancante`)
    assert.ok(html.includes(`href="${percorsoProvincia(comune.provincia)}"`),
      `${comune.slug}: link provincia mancante`)
    assert.ok(html.includes('href="/dati-e-fonti/"'), `${comune.slug}: link dati-e-fonti mancante`)
    assert.ok(!testoHtml.includes('Turni del giorno successivo'),
      `${comune.slug}: turni di domani non dovuti`)

    const grafo = jsonLdDi(html)
    const tipi = raccogli(grafo, '@type')
    assert.ok(!tipi.includes('Pharmacy'), `${comune.slug}: Pharmacy inventata`)
    assert.ok(!tipi.includes('FAQPage'), `${comune.slug}: FAQPage non derivabile`)
    assert.ok(!tipi.includes('OpeningHoursSpecification'), `${comune.slug}: orari inventati`)
  }
})
