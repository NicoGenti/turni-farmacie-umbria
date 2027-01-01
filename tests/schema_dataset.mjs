// Test del contratto dati pubblico (issue #55, ramo 4): validità JSON, conformità
// allo schema v1, coerenza tra dataset canonico, indice e chunk, esclusione dei
// file interni. Lo schema formale è in data/schema-v1.json.
// Uso: npm run test:schema  (dopo python3 scripts/dividi_dataset.py)
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADICE = fileURLToPath(new URL('..', import.meta.url))

function leggiJson(percorsoRelativo) {
  return JSON.parse(readFileSync(join(RADICE, percorsoRelativo), 'utf8'))
}

const schema = leggiJson('data/schema-v1.json')
const canonico = leggiJson('data/turni.json')
const indice = leggiJson('data/indice.json')

const chunkPerAmbito = new Map()
for (const ambito of indice.ambiti) {
  const turni = ambito.chunk.flatMap((nome) => leggiJson(`data/ambiti/${nome}.json`))
  chunkPerAmbito.set(ambito.id, turni)
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/
const AMBITO_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const TIPI_AMMESSI = new Set([
  'festivo', 'diurno', 'settimanale', 'diurno_continuato',
  'diurno_notturno', 'reperibilita', 'notturno', 'supporto',
])
const STATI_AMMESSI = new Set(['strutturato', 'solo_pdf'])
const PROVINCE_AMMESSE = new Set(['PG', 'TR'])
const RUOLI_AMMESSI = new Set(['turno', 'appoggio'])

test('schema v1: il file schema esiste, è JSON valido e dichiara la versione', () => {
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema')
  assert.equal(schema.$id, 'https://www.turnifarmacieumbria.it/dati/v1/schema.json')
  assert.equal(schema['x-versione-dataset'], 'v1')
  assert.ok(schema.$defs, 'lo schema deve definire le definizioni riutilizzabili in $defs')
})

test('dataset canonico: struttura meta conforme allo schema v1', () => {
  const { meta } = canonico
  assert.equal(typeof meta.generatoIl, 'string')
  assert.match(meta.generatoIl, DATA_RE)
  assert.equal(typeof meta.fonte, 'string')
  assert.ok(meta.fonte.includes('umbria.federfarma.it'), 'la fonte deve essere Federfarma Umbria')
  assert.equal(typeof meta.descrizione, 'string')
  assert.ok(meta.descrizione.length > 0)
  assert.equal(typeof meta.disclaimer, 'string')
  assert.ok(meta.disclaimer.length > 0)
})

test('dataset canonico: ogni ambito rispetta il contratto v1', () => {
  for (const ambito of canonico.ambiti) {
    const ctx = `ambito ${ambito.id}`
    assert.match(ambito.id, AMBITO_ID_RE, `${ctx}: id non valido`)
    assert.equal(typeof ambito.nome, 'string', `${ctx}: nome mancante`)
    assert.ok(ambito.nome.length > 0, `${ctx}: nome vuoto`)
    assert.ok(Array.isArray(ambito.comuni), `${ctx}: comuni non è un array`)
    assert.ok(PROVINCE_AMMESSE.has(ambito.provincia), `${ctx}: provincia ${ambito.provincia} non ammessa`)
    assert.ok(STATI_AMMESSI.has(ambito.stato), `${ctx}: stato ${ambito.stato} non ammesso`)
    assert.equal(typeof ambito.recordStrutturati, 'number', `${ctx}: recordStrutturati mancante`)
    assert.ok(Array.isArray(ambito.note), `${ctx}: note non è un array`)
    assert.ok(Array.isArray(ambito.fonti), `${ctx}: fonti non è un array`)
    assert.ok(ambito.fonti.length > 0, `${ctx}: nessuna fonte`)
    for (const fonte of ambito.fonti) {
      assert.equal(typeof fonte.etichetta, 'string', `${ctx}: etichetta fonte mancante`)
      assert.equal(typeof fonte.url, 'string', `${ctx}: url fonte mancante`)
      assert.ok(fonte.url.includes('umbria.federfarma.it'), `${ctx}: fonte non Federfarma: ${fonte.url}`)
      assert.equal(typeof fonte.strutturato, 'boolean', `${ctx}: strutturato non booleano`)
      assert.equal(typeof fonte.comune, 'string', `${ctx}: comune fonte mancante`)
    }
  }
})

test('dataset canonico: ogni turno rispetta il contratto v1', () => {
  const idsAmbiti = new Set(canonico.ambiti.map((a) => a.id))
  for (const turno of canonico.turni) {
    const ctx = `turno ${turno.id}`
    assert.match(turno.id, UUID_RE, `${ctx}: id non è un UUID`)
    assert.ok(idsAmbiti.has(turno.ambito), `${ctx}: ambito sconosciuto ${turno.ambito}`)
    assert.equal(typeof turno.annoRiferimento, 'number', `${ctx}: annoRiferimento mancante`)
    assert.ok(Number.isInteger(turno.annoRiferimento), `${ctx}: annoRiferimento non intero`)
    assert.match(turno.inizio, DATA_RE, `${ctx}: inizio non valido`)
    assert.match(turno.fine, DATA_RE, `${ctx}: fine non valida`)
    assert.equal(typeof turno.fineInclusiva, 'boolean', `${ctx}: fineInclusiva mancante`)
    assert.ok(TIPI_AMMESSI.has(turno.tipo), `${ctx}: tipo ${turno.tipo} non ammesso`)
    assert.equal(typeof turno.orario, 'string', `${ctx}: orario mancante`)
    assert.ok(Array.isArray(turno.farmacie), `${ctx}: farmacie non è un array`)
    assert.ok(turno.farmacie.length > 0, `${ctx}: nessuna farmacia`)
    for (const farmacia of turno.farmacie) {
      assert.equal(typeof farmacia.nome, 'string', `${ctx}: nome farmacia mancante`)
      assert.ok(farmacia.nome.length > 0, `${ctx}: nome farmacia vuoto`)
      if ('indirizzo' in farmacia) assert.equal(typeof farmacia.indirizzo, 'string', `${ctx}: indirizzo non stringa`)
      if ('telefono' in farmacia) assert.equal(typeof farmacia.telefono, 'string', `${ctx}: telefono non stringa`)
      if ('ruolo' in farmacia && farmacia.ruolo !== null) {
        assert.ok(RUOLI_AMMESSI.has(farmacia.ruolo), `${ctx}: ruolo ${farmacia.ruolo} non ammesso`)
      }
    }
    assert.equal(typeof turno.note, 'string', `${ctx}: note mancante`)
    assert.equal(typeof turno.fonte, 'string', `${ctx}: fonte mancante`)
    assert.ok(turno.fonte.includes('umbria.federfarma.it'), `${ctx}: fonte non Federfarma`)
  }
})

test('indice pubblico: struttura conforme allo schema v1 con chunk dichiarati', () => {
  assert.deepEqual(indice.meta, canonico.meta, 'il meta dell\'indice deve coincidere con il canonico')
  assert.equal('turni' in indice, false, 'l\'indice non deve contenere i turni')
  assert.equal(indice.ambiti.length, canonico.ambiti.length)
  for (const ambito of indice.ambiti) {
    const ctx = `indice ambito ${ambito.id}`
    assert.ok(Array.isArray(ambito.chunk), `${ctx}: chunk mancante`)
    assert.ok(ambito.chunk.length > 0, `${ctx}: nessun chunk dichiarato`)
    for (const nomeChunk of ambito.chunk) {
      assert.match(nomeChunk, AMBITO_ID_RE, `${ctx}: nome chunk non valido: ${nomeChunk}`)
      const percorso = `data/ambiti/${nomeChunk}.json`
      assert.ok(existsSync(join(RADICE, percorso)), `${ctx}: chunk ${nomeChunk} non esiste`)
    }
    const { chunk, ...resto } = ambito
    const canonicoAmbito = canonico.ambiti.find((a) => a.id === ambito.id)
    assert.deepEqual(resto, canonicoAmbito, `${ctx}: metadati diversi dal canonico`)
  }
})

test('chunk pubblici: ogni file è JSON valido e contiene solo turni del proprio ambito', () => {
  for (const ambito of indice.ambiti) {
    for (const nomeChunk of ambito.chunk) {
      const turni = leggiJson(`data/ambiti/${nomeChunk}.json`)
      assert.ok(Array.isArray(turni), `chunk ${nomeChunk}: non è un array`)
      for (const turno of turni) {
        assert.equal(turno.ambito, ambito.id, `chunk ${nomeChunk}: turno di ambito ${turno.ambito}`)
      }
    }
  }
})

test('coerenza: indice + chunk ricostruiscono il dataset canonico', () => {
  const turniRicostruiti = [...chunkPerAmbito.values()].flat()
  assert.equal(turniRicostruiti.length, canonico.turni.length, 'numero di turni diverso')
  for (const ambito of canonico.ambiti) {
    const attesi = canonico.turni.filter((t) => t.ambito === ambito.id)
    const attuali = chunkPerAmbito.get(ambito.id) ?? []
    assert.deepEqual(attuali, attesi, `chunk di ${ambito.id} diversi dal canonico`)
  }
})

test('esclusione file interni: i dati pubblicabili non riferiscono storico import né file di stato', () => {
  const indiceTesto = JSON.stringify(indice)
  assert.ok(!indiceTesto.includes('storico'), 'l\'indice non deve riferire lo storico import')
  assert.ok(!indiceTesto.includes('import_state'), 'l\'indice non deve riferire .import_state')
  assert.ok(!indiceTesto.includes('importId'), 'l\'indice non deve contenere importId')
  for (const ambito of indice.ambiti) {
    for (const nomeChunk of ambito.chunk) {
      const testo = JSON.stringify(leggiJson(`data/ambiti/${nomeChunk}.json`))
      assert.ok(!testo.includes('storico'), `chunk ${nomeChunk} non deve riferire lo storico`)
      assert.ok(!testo.includes('import_state'), `chunk ${nomeChunk} non deve riferire .import_state`)
      assert.ok(!testo.includes('importId'), `chunk ${nomeChunk} non deve contenere importId`)
    }
  }
  const filePubblicabili = new Set([
    'indice.json',
    ...indice.ambiti.flatMap((a) => a.chunk.map((c) => `ambiti/${c}.json`)),
  ])
  assert.ok(![...filePubblicabili].some((f) => f.includes('storico')), 'nessun file pubblicabile deve essere lo storico')
  assert.ok(![...filePubblicabili].some((f) => f.includes('import')), 'nessun file pubblicabile deve riferire import')
})

test('attribuzione: ogni file pubblico porta fonte Federfarma e versione schema', () => {
  assert.ok(indice.meta.fonte.includes('umbria.federfarma.it'), 'indice senza fonte Federfarma')
  assert.ok(indice.meta.disclaimer.length > 0, 'indice senza disclaimer')
  for (const ambito of canonico.ambiti) {
    for (const fonte of ambito.fonti) {
      assert.ok(fonte.url.includes('umbria.federfarma.it'), `ambito ${ambito.id}: fonte non Federfarma`)
    }
  }
  for (const turno of canonico.turni) {
    assert.ok(turno.fonte.includes('umbria.federfarma.it'), `turno ${turno.id}: fonte non Federfarma`)
  }
})

test('ambiti solo_pdf: nessun turno strutturato ma fonti PDF documentate', () => {
  for (const ambito of canonico.ambiti.filter((a) => a.stato === 'solo_pdf')) {
    const turni = canonico.turni.filter((t) => t.ambito === ambito.id)
    assert.equal(turni.length, 0, `ambito solo_pdf ${ambito.id} non deve avere turni`)
    assert.equal(ambito.recordStrutturati, 0, `ambito solo_pdf ${ambito.id}: recordStrutturati deve essere 0`)
    assert.ok(ambito.fonti.length > 0, `ambito solo_pdf ${ambito.id}: servono fonti PDF`)
    assert.ok(ambito.fonti.every((f) => !f.strutturato), `ambito solo_pdf ${ambito.id}: fonti non strutturate`)
  }
})

test('indice: comuni umbri conformi, univoci e coerenti con le zone', () => {
  assert.ok(Array.isArray(indice.comuni), 'indice.comuni mancante')
  assert.equal(indice.comuni.length, 92)
  const ids = new Set(indice.ambiti.map((a) => a.id))
  const slugs = new Set()
  const codici = new Set()
  for (const comune of indice.comuni) {
    assert.match(comune.codice, /^05[45]\d{3}$/, `codice non valido: ${comune.codice}`)
    assert.ok(PROVINCE_AMMESSE.has(comune.provincia), `provincia non ammessa: ${comune.provincia}`)
    assert.match(comune.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `slug non valido: ${comune.slug}`)
    assert.ok(comune.nome.length > 1)
    assert.ok(!slugs.has(comune.slug), `slug duplicato: ${comune.slug}`)
    assert.ok(!codici.has(comune.codice), `codice duplicato: ${comune.codice}`)
    slugs.add(comune.slug)
    codici.add(comune.codice)
    assert.ok(comune.ambitoId === null || ids.has(comune.ambitoId),
      `${comune.nome}: ambito sconosciuto ${comune.ambitoId}`)
  }
})
