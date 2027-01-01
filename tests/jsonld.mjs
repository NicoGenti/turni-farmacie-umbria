// Test unitari del builder JSON-LD (issue #55, ramo 3): entità schema.org coerenti
// con il contenuto visibile, URL assolute, nessun tipo inseguito per rich result.
// Le expectation sui range di date derivano dal contratto dati documentato in /guida-dati/
// (inizio incluso, fine esclusa salvo fineInclusiva), non dall'implementazione.
// Uso: npm test  (node --test, nessuna dipendenza aggiuntiva)
import test from 'node:test'
import assert from 'node:assert/strict'
import { jsonLdPerRotta } from '../src/jsonld.js'
import { SITE_URL } from '../src/config.js'
import { percorsoAmbito, percorsoProvincia, TITOLO_HOME } from '../src/percorsi.js'
import { etichettaBreve, titleCase } from '../src/turni.js'
import indice from '../data/indice.json' with { type: 'json' }

const chunkPerAmbito = new Map(await Promise.all(
  ['foligno', 'acquasparta-et-altri', 'fornole-nera-montoro'].map(async (id) => {
    const ambito = indice.ambiti.find((a) => a.id === id)
    const mods = await Promise.all(ambito.chunk.map((nome) =>
      import(`../data/ambiti/${nome}.json`, { with: { type: 'json' } })))
    return [id, mods.flatMap((m) => m.default)]
  }),
))

function nodo(grafo, tipo) {
  return grafo['@graph'].find((n) => n['@type'] === tipo) ?? null
}

function nodi(grafo, tipo) {
  return grafo['@graph'].filter((n) => n['@type'] === tipo)
}

function tipiTutti(valore, trovati = new Set()) {
  if (Array.isArray(valore)) {
    for (const v of valore) tipiTutti(v, trovati)
  } else if (valore && typeof valore === 'object') {
    if (typeof valore['@type'] === 'string') trovati.add(valore['@type'])
    for (const v of Object.values(valore)) tipiTutti(v, trovati)
  }
  return trovati
}

function urlsNelGrafo(valore, trovati = []) {
  if (Array.isArray(valore)) {
    for (const v of valore) urlsNelGrafo(v, trovati)
  } else if (valore && typeof valore === 'object') {
    for (const [chiave, v] of Object.entries(valore)) {
      if ((chiave === '@id' || chiave === 'url' || chiave === 'item') && typeof v === 'string') {
        trovati.push(v)
      }
      urlsNelGrafo(v, trovati)
    }
  }
  return trovati
}

function indiceCon(ambiti, comuni = []) {
  return {
    meta: {
      generatoIl: '2026-12-28',
      fonte: 'https://www.umbria.federfarma.it/Home/Servizi-al-cittadino/Turni-farmacie.aspx',
      descrizione: 'Dataset di prova.',
      disclaimer: 'Prova.',
    },
    ambiti,
    comuni,
  }
}

const AMBITO_PROVA = {
  id: 'foligno', nome: 'Foligno', comuni: ['Foligno'], provincia: 'PG',
  stato: 'strutturato', recordStrutturati: 1, note: [], fonti: [], chunk: ['foligno'],
}

function turnoProva(extra) {
  return {
    id: 'turno-prova', ambito: 'foligno', inizio: '2026-12-01', fine: '2026-12-01',
    fineInclusiva: true, tipo: 'festivo', orario: '09:00-20:00',
    farmacie: [{ nome: 'FARMACIA ROSSI', telefono: '075 123456' }], note: '', fonte: '',
    ...extra,
  }
}

test('home: WebSite e WebPage con URL canoniche e ItemList di tutte le zone', () => {
  const grafo = jsonLdPerRotta({ rotta: { tipo: 'home' }, indice })
  assert.equal(grafo['@context'], 'https://schema.org')
  const sito = nodo(grafo, 'WebSite')
  assert.ok(sito)
  assert.equal(sito['@id'], `${SITE_URL}/#website`)
  assert.equal(sito.url, `${SITE_URL}/`)
  assert.equal(sito.name, TITOLO_HOME)
  assert.equal(sito.inLanguage, 'it-IT')
  const pagina = nodo(grafo, 'WebPage')
  assert.equal(pagina['@id'], `${SITE_URL}/#webpage`)
  assert.equal(pagina.url, `${SITE_URL}/`)
  assert.deepEqual(pagina.isPartOf, { '@id': `${SITE_URL}/#website` })
  assert.equal(nodo(grafo, 'BreadcrumbList'), null)
  const zone = nodo(grafo, 'ItemList')
  assert.ok(zone)
  assert.equal(zone.name, 'Tutte le zone dell’Umbria')
  assert.equal(zone.itemListElement.length, indice.ambiti.length)
  zone.itemListElement.forEach((voce, i) => {
    assert.equal(voce.position, i + 1)
    assert.equal(voce.url, `${SITE_URL}${percorsoAmbito(indice.ambiti[i].id)}`)
    assert.equal(voce.name, etichettaBreve(indice.ambiti[i]))
  })
  assert.deepEqual(pagina.mainEntity, { '@id': zone['@id'] })
})

test('provincia: BreadcrumbList Home > Provincia e ItemList delle sole zone della provincia', () => {
  const rotta = { tipo: 'provincia', provincia: 'TR' }
  const grafo = jsonLdPerRotta({ rotta, indice })
  const pagina = nodo(grafo, 'WebPage')
  assert.equal(pagina.url, `${SITE_URL}${percorsoProvincia('TR')}`)
  const briciole = nodo(grafo, 'BreadcrumbList')
  assert.equal(briciole.itemListElement.length, 2)
  assert.deepEqual(
    briciole.itemListElement.map((v) => v.item),
    [`${SITE_URL}/`, `${SITE_URL}${percorsoProvincia('TR')}`],
  )
  const zone = nodo(grafo, 'ItemList')
  const attese = indice.ambiti.filter((a) => a.provincia === 'TR')
  assert.equal(zone.itemListElement.length, attese.length)
  assert.ok(zone.itemListElement.every((v) => v.url.includes('/turni/')))
  assert.deepEqual(pagina.mainEntity, { '@id': zone['@id'] })
  assert.equal(nodo(grafo, 'WebSite'), null)
})

test('informativa: WebPage e BreadcrumbList Home > pagina, senza ItemList', () => {
  const grafo = jsonLdPerRotta({ rotta: { tipo: 'informativa', slug: 'guida' }, indice })
  const pagina = nodo(grafo, 'WebPage')
  assert.equal(pagina.url, `${SITE_URL}/guida/`)
  const briciole = nodo(grafo, 'BreadcrumbList')
  assert.deepEqual(
    briciole.itemListElement.map((v) => v.item),
    [`${SITE_URL}/`, `${SITE_URL}/guida/`],
  )
  assert.equal(nodo(grafo, 'ItemList'), null)
})

test('404: nessun JSON-LD emesso', () => {
  assert.equal(jsonLdPerRotta({ rotta: { tipo: 'non_trovata' }, indice }), null)
})

test('ambito Foligno 27/12/2026: Pharmacie del giorno visibile, nessun orario inventato', () => {
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' },
    indice,
    ambitoId: 'foligno',
    dataISO: '2026-12-27',
    chunk: chunkPerAmbito.get('foligno'),
  })
  const pagina = nodo(grafo, 'WebPage')
  assert.equal(pagina.url, `${SITE_URL}${percorsoAmbito('foligno')}`)
  const briciole = nodo(grafo, 'BreadcrumbList')
  assert.deepEqual(
    briciole.itemListElement.map((v) => v.item),
    [`${SITE_URL}/`, `${SITE_URL}${percorsoProvincia('PG')}`, `${SITE_URL}${percorsoAmbito('foligno')}`],
  )
  const farmacie = nodi(grafo, 'Pharmacy')
  assert.equal(farmacie.length, 2)
  const nomi = farmacie.map((f) => f.name).sort()
  assert.deepEqual(nomi, ['Bartoli, Viale M. Arcamone, 19/21 (', 'La Paciana, Via Vasari'].sort())
  const paciana = farmacie.find((f) => f.name.includes('Paciana'))
  assert.equal(paciana.telephone, '0742 267031')
  // orari del PDF in testo libero e notturno a cavallo di mezzanotte: nessuna OpeningHoursSpecification
  assert.ok(farmacie.every((f) => f.openingHoursSpecification === undefined))
  const lista = nodo(grafo, 'ItemList')
  assert.equal(lista.itemListElement.length, 2)
  assert.deepEqual(
    lista.itemListElement.map((v) => v.item['@id']).sort(),
    farmacie.map((f) => f['@id']).sort(),
  )
  assert.deepEqual(pagina.mainEntity, { '@id': lista['@id'] })
})

test('home con chunk: le Pharmacie della zona predefinita sono nel grafo', () => {
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'home' }, indice, ambitoId: 'foligno', dataISO: '2026-12-27',
    chunk: chunkPerAmbito.get('foligno'),
  })
  assert.ok(nodo(grafo, 'WebSite'))
  assert.equal(nodi(grafo, 'Pharmacy').length, 2)
  assert.equal(nodi(grafo, 'ItemList').length, 2)
})

test('Acquasparta 01/01/2026: orario univoco single-day con OpeningHoursSpecification, rotazione settimanale esclusa', () => {
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'acquasparta-et-altri' },
    indice,
    ambitoId: 'acquasparta-et-altri',
    dataISO: '2026-01-01',
    chunk: chunkPerAmbito.get('acquasparta-et-altri'),
  })
  const farmacie = nodi(grafo, 'Pharmacy')
  // la stessa farmacia (Carini) compare in due turni del giorno: un solo nodo, deduplicato
  assert.equal(farmacie.length, 1)
  assert.equal(farmacie[0].name, titleCase('CARINI'))
  // solo il festivo single-day 09:00-20:00 è univoco; la rotazione "da sabato a sabato" no
  assert.deepEqual(farmacie[0].openingHoursSpecification, [{
    '@type': 'OpeningHoursSpecification',
    opens: '09:00',
    closes: '20:00',
    validFrom: '2026-01-01',
    validThrough: '2026-01-01',
  }])
})

test('fine esclusiva: il giorno di fine non è coperto e il range multi-giorno non ha orari strutturati', () => {
  const indiceProva = indiceCon([AMBITO_PROVA])
  const chunk = [turnoProva({ inizio: '2026-12-01', fine: '2026-12-03', fineInclusiva: false, orario: '09:00-13:00' })]
  const nelRange = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice: indiceProva,
    ambitoId: 'foligno', dataISO: '2026-12-02', chunk,
  })
  const farmacieNelRange = nodi(nelRange, 'Pharmacy')
  assert.equal(farmacieNelRange.length, 1)
  assert.equal(farmacieNelRange[0].openingHoursSpecification, undefined)
  const allaFine = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice: indiceProva,
    ambitoId: 'foligno', dataISO: '2026-12-03', chunk,
  })
  assert.equal(nodi(allaFine, 'Pharmacy').length, 0)
  assert.equal(nodo(allaFine, 'WebPage').mainEntity, undefined)
})

test('fine inclusiva single-day: il giorno di fine è coperto con orario univoco', () => {
  const indiceProva = indiceCon([AMBITO_PROVA])
  const chunk = [turnoProva()]
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice: indiceProva,
    ambitoId: 'foligno', dataISO: '2026-12-01', chunk,
  })
  const farmacie = nodi(grafo, 'Pharmacy')
  assert.equal(farmacie.length, 1)
  assert.deepEqual(farmacie[0].openingHoursSpecification, [{
    '@type': 'OpeningHoursSpecification',
    opens: '09:00', closes: '20:00', validFrom: '2026-12-01', validThrough: '2026-12-01',
  }])
  const giornoDopo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice: indiceProva,
    ambitoId: 'foligno', dataISO: '2026-12-02', chunk,
  })
  assert.equal(nodi(giornoDopo, 'Pharmacy').length, 0)
})

test('turno notturno a cavallo di mezzanotte: farmacia presente, nessuna OpeningHoursSpecification', () => {
  const indiceProva = indiceCon([AMBITO_PROVA])
  const chunk = [turnoProva({ tipo: 'notturno', orario: '20:00-09:00' })]
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice: indiceProva,
    ambitoId: 'foligno', dataISO: '2026-12-01', chunk,
  })
  const farmacie = nodi(grafo, 'Pharmacy')
  assert.equal(farmacie.length, 1)
  assert.equal(farmacie[0].openingHoursSpecification, undefined)
})

test('orario in testo libero (turno spezzato): nessuna OpeningHoursSpecification', () => {
  const indiceProva = indiceCon([AMBITO_PROVA])
  const chunk = [turnoProva({ orario: '09:00-13:00 e 16:00-20:00' })]
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice: indiceProva,
    ambitoId: 'foligno', dataISO: '2026-12-01', chunk,
  })
  assert.equal(nodi(grafo, 'Pharmacy')[0].openingHoursSpecification, undefined)
})

test('più farmacie nello stesso turno: un nodo Pharmacy per ognuna, con posizioni distinte', () => {
  const indiceProva = indiceCon([AMBITO_PROVA])
  const chunk = [turnoProva({
    farmacie: [
      { nome: 'FARMACIA ROSSI', telefono: '075 111111' },
      { nome: 'FARMACIA VERDI', indirizzo: 'via Roma 1' },
    ],
  })]
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice: indiceProva,
    ambitoId: 'foligno', dataISO: '2026-12-01', chunk,
  })
  const farmacie = nodi(grafo, 'Pharmacy')
  assert.equal(farmacie.length, 2)
  assert.equal(new Set(farmacie.map((f) => f['@id'])).size, 2)
  const verdi = farmacie.find((f) => f.name === 'Farmacia Verdi')
  assert.equal(verdi.address, 'via Roma 1')
  assert.equal(verdi.telephone, undefined)
  const lista = nodo(grafo, 'ItemList')
  assert.deepEqual(lista.itemListElement.map((v) => v.position), [1, 2])
})

test('ambito solo_pdf: nessuna Pharmacy né ItemList di farmacie, pagina comunque descritta', () => {
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'ambito', ambitoId: 'fornole-nera-montoro' },
    indice,
    ambitoId: 'fornole-nera-montoro',
    dataISO: '2026-12-27',
    chunk: chunkPerAmbito.get('fornole-nera-montoro'),
  })
  assert.equal(nodi(grafo, 'Pharmacy').length, 0)
  assert.equal(nodo(grafo, 'ItemList'), null)
  const pagina = nodo(grafo, 'WebPage')
  assert.equal(pagina.url, `${SITE_URL}${percorsoAmbito('fornole-nera-montoro')}`)
  assert.equal(pagina.mainEntity, undefined)
  assert.ok(nodo(grafo, 'BreadcrumbList'))
})

test('nessun tipo inseguito per rich result: mai Event, FAQPage, Review, AggregateRating o Organization', () => {
  const rotte = [
    { rotta: { tipo: 'home' }, indice },
    { rotta: { tipo: 'provincia', provincia: 'PG' }, indice },
    { rotta: { tipo: 'informativa', slug: 'fonti-e-metodo' }, indice },
    {
      rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice,
      ambitoId: 'foligno', dataISO: '2026-12-27', chunk: chunkPerAmbito.get('foligno'),
    },
  ]
  const vietati = new Set(['Event', 'FAQPage', 'Review', 'AggregateRating', 'Organization'])
  for (const dati of rotte) {
    const grafo = jsonLdPerRotta(dati)
    const tipi = tipiTutti(grafo)
    for (const vietato of vietati) {
      assert.ok(!tipi.has(vietato), `${JSON.stringify(dati.rotta)} contiene ${vietato}`)
    }
  }
})

test('tutte le URL e gli @id nel grafo sono assoluti sull’origine canonica', () => {
  const rotte = [
    { rotta: { tipo: 'home' }, indice },
    { rotta: { tipo: 'provincia', provincia: 'TR' }, indice },
    { rotta: { tipo: 'informativa', slug: 'guida-dati' }, indice },
    {
      rotta: { tipo: 'ambito', ambitoId: 'acquasparta-et-altri' }, indice,
      ambitoId: 'acquasparta-et-altri', dataISO: '2026-01-01',
      chunk: chunkPerAmbito.get('acquasparta-et-altri'),
    },
  ]
  for (const dati of rotte) {
    const grafo = jsonLdPerRotta(dati)
    for (const url of urlsNelGrafo(grafo)) {
      assert.ok(url.startsWith(SITE_URL), `URL non assoluta: ${url}`)
    }
  }
})

test('comune con zona: BreadcrumbList Home > Provincia > Zona > Comune e Pharmacie del giorno', () => {
  const indiceProva = indiceCon(
    [AMBITO_PROVA],
    [{ codice: '054017', nome: 'Foligno', provincia: 'PG', slug: 'foligno', ambitoId: 'foligno' }],
  )
  const chunk = [turnoProva()]
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'comune', slug: 'foligno', ambitoId: 'foligno' },
    indice: indiceProva,
    ambitoId: 'foligno',
    dataISO: '2026-12-01',
    chunk,
  })
  const briciole = nodo(grafo, 'BreadcrumbList')
  assert.deepEqual(
    briciole.itemListElement.map((v) => v.item),
    [
      `${SITE_URL}/`,
      `${SITE_URL}${percorsoProvincia('PG')}`,
      `${SITE_URL}${percorsoAmbito('foligno')}`,
      `${SITE_URL}/comune/foligno/`,
    ],
  )
  const farmacie = nodi(grafo, 'Pharmacy')
  assert.equal(farmacie.length, 1)
  assert.equal(farmacie[0].name, 'Farmacia Rossi')
  assert.equal(farmacie[0].telephone, '075 123456')
})

test('comune con zona: FAQPage con risposte derivate dai dati, senza segnaposto', () => {
  const indiceProva = indiceCon(
    [AMBITO_PROVA],
    [{ codice: '054017', nome: 'Foligno', provincia: 'PG', slug: 'foligno', ambitoId: 'foligno' }],
  )
  const chunk = [turnoProva()]
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'comune', slug: 'foligno', ambitoId: 'foligno' },
    indice: indiceProva,
    ambitoId: 'foligno',
    dataISO: '2026-12-01',
    chunk,
  })
  const faq = nodo(grafo, 'FAQPage')
  assert.ok(faq, 'FAQPage attesa: 5 risposte derivabili (farmacie, telefono, orario, comuni, copertura)')
  const domande = faq.mainEntity
  assert.equal(domande.length, 5)
  for (const domanda of domande) {
    assert.equal(domanda['@type'], 'Question')
    const risposta = domanda.acceptedAnswer.text
    assert.ok(risposta.length > 30)
    assert.ok(!risposta.includes('['), `segnaposto nella risposta: ${risposta}`)
  }
  assert.ok(domande[0].acceptedAnswer.text.includes('Farmacia Rossi'),
    'la prima risposta deve contenere le farmacie reali del giorno')
  assert.ok(domande.some((d) => d.acceptedAnswer.text.includes('075 123456')),
    'la risposta sui telefoni deve contenere il numero reale')
})

test('comune con zona ma senza risposte derivabili: nessun FAQPage', () => {
  const indiceProva = indiceCon(
    [AMBITO_PROVA],
    [{ codice: '054017', nome: 'Foligno', provincia: 'PG', slug: 'foligno', ambitoId: 'foligno' }],
  )
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'comune', slug: 'foligno', ambitoId: 'foligno' },
    indice: indiceProva,
    ambitoId: 'foligno',
    dataISO: '2026-12-01',
    chunk: [],
  })
  assert.equal(nodi(grafo, 'Pharmacy').length, 0)
  assert.equal(nodo(grafo, 'FAQPage'), null, 'chunk vuoto: solo 1 risposta derivabile, FAQPage non dovuta')
})

test('comune senza zona: breadcrumb diretto, nessuna Pharmacy né FAQPage', () => {
  const indiceProva = indiceCon(
    [AMBITO_PROVA],
    [{ codice: '054039', nome: 'Polino', provincia: 'PG', slug: 'polino', ambitoId: null }],
  )
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'comune', slug: 'polino', ambitoId: null },
    indice: indiceProva,
  })
  const briciole = nodo(grafo, 'BreadcrumbList')
  assert.deepEqual(
    briciole.itemListElement.map((v) => v.item),
    [`${SITE_URL}/`, `${SITE_URL}/comune/polino/`],
  )
  assert.equal(nodi(grafo, 'Pharmacy').length, 0)
  assert.equal(nodo(grafo, 'FAQPage'), null)
})

test('comune: nessun tipo inseguito oltre a FAQPage, e solo nelle pagine comune', () => {
  const indiceProva = indiceCon(
    [AMBITO_PROVA],
    [{ codice: '054017', nome: 'Foligno', provincia: 'PG', slug: 'foligno', ambitoId: 'foligno' }],
  )
  const grafo = jsonLdPerRotta({
    rotta: { tipo: 'comune', slug: 'foligno', ambitoId: 'foligno' },
    indice: indiceProva,
    ambitoId: 'foligno',
    dataISO: '2026-12-01',
    chunk: [turnoProva()],
  })
  const tipi = tipiTutti(grafo)
  for (const vietato of ['Event', 'Review', 'AggregateRating', 'Organization']) {
    assert.ok(!tipi.has(vietato), `tipo vietato ${vietato} nella pagina comune`)
  }
  assert.ok(tipi.has('FAQPage'))
  assert.ok(tipi.has('Pharmacy'))
  assert.ok(tipi.has('BreadcrumbList'))
})
