// Test del routing statico: URL canoniche per home, province, ambiti, comuni,
// archivi mensili e pagine informative, con compatibilità dei vecchi link ?zona=.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  INFORMATIVE, PROVINCE, TITOLO_HOME,
  ambitiProvincia, ambitoIniziale, percorsoAmbito, percorsoInformativa, percorsoProvincia,
  percorsoComune, percorsoArchivio, percorsoDatiFonti,
  percorsoRotta, rottaDaPercorso, slugAmbito, statoDaUrl, titoloPagina, urlPerStato,
} from '../src/percorsi.js'
import { mesiArchivio } from '../src/turni.js'
import { CONTENUTI } from '../src/contenuti.js'
import indice from '../data/indice.json' with { type: 'json' }
import comuniIstat from '../data/comuni-istat.json' with { type: 'json' }

const chunkPerAmbito = new Map()
function turniDi(ambitoId) {
  if (!chunkPerAmbito.has(ambitoId)) {
    const ambito = indice.ambiti.find((a) => a.id === ambitoId)
    chunkPerAmbito.set(ambitoId, ambito.chunk.flatMap((nome) =>
      JSON.parse(readFileSync(new URL(`../data/ambiti/${nome}.json`, import.meta.url), 'utf8'))))
  }
  return chunkPerAmbito.get(ambitoId)
}

test('percorsi: ogni ambito ha uno slug univoco e una rotta che lo rilegge', () => {
  const percorsi = indice.ambiti.map((a) => percorsoAmbito(a.id))
  assert.equal(new Set(percorsi).size, indice.ambiti.length)
  for (const ambito of indice.ambiti) {
    assert.match(percorsoAmbito(ambito.id), /^\/turni\/[a-z0-9-]+\/$/)
    assert.deepEqual(rottaDaPercorso(percorsoAmbito(ambito.id), indice),
      { tipo: 'ambito', ambitoId: ambito.id })
  }
})

test('percorsi: le pagine provincia non vengono oscurate dagli ambiti omonimi', () => {
  for (const provincia of PROVINCE) {
    assert.match(percorsoProvincia(provincia.sigla), /^\/turni\/[a-z]+\/$/)
  }
  assert.equal(percorsoProvincia('PG'), '/turni/perugia/')
  assert.equal(percorsoProvincia('TR'), '/turni/terni/')
  assert.deepEqual(rottaDaPercorso('/turni/terni/', indice), { tipo: 'provincia', provincia: 'TR' })
  assert.equal(slugAmbito('terni'), 'terni-citta')
  assert.deepEqual(rottaDaPercorso('/turni/terni-citta/', indice), { tipo: 'ambito', ambitoId: 'terni' })
  assert.equal(percorsoRotta({ tipo: 'ambito', ambitoId: 'terni' }), '/turni/terni-citta/')
})

test('percorsi: una sigla non valida non degrada in link alla home', () => {
  assert.equal(percorsoProvincia('XX'), null)
  assert.equal(percorsoProvincia(''), null)
  assert.equal(percorsoProvincia('perugia'), null)
  assert.throws(() => percorsoRotta({ tipo: 'provincia', provincia: 'XX' }), /Provincia senza percorso/)
  assert.equal(percorsoRotta({ tipo: 'provincia', provincia: 'PG' }), '/turni/perugia/')
})

test('percorsi: lo slug dedicato si rilegge nell’id originale', () => {
  assert.equal(slugAmbito('terni'), 'terni-citta')
  assert.equal(slugAmbito('foligno'), 'foligno')
  for (const ambito of indice.ambiti) {
    assert.deepEqual(rottaDaPercorso(`/turni/${slugAmbito(ambito.id)}/`, indice),
      { tipo: 'ambito', ambitoId: ambito.id })
  }
})

test('percorsi: home, informative e URL non pubblicate', () => {
  assert.deepEqual(rottaDaPercorso('/', indice), { tipo: 'home' })
  assert.deepEqual(rottaDaPercorso('', indice), { tipo: 'home' })
  assert.deepEqual(rottaDaPercorso('/turni/foligno', indice), { tipo: 'ambito', ambitoId: 'foligno' })
  assert.deepEqual(rottaDaPercorso('//turni//foligno//', indice), { tipo: 'ambito', ambitoId: 'foligno' })
  assert.deepEqual(rottaDaPercorso('/turni/atlantide/', indice), { tipo: 'non_trovata' })
  assert.deepEqual(rottaDaPercorso('/turni/../etc/passwd', indice), { tipo: 'non_trovata' })
  assert.deepEqual(rottaDaPercorso('/Turni/Foligno/', indice), { tipo: 'non_trovata' })
  for (const informativa of INFORMATIVE) {
    assert.equal(percorsoInformativa(informativa.slug), `/${informativa.slug}/`)
    assert.deepEqual(rottaDaPercorso(`/${informativa.slug}/`, indice),
      { tipo: 'informativa', slug: informativa.slug })
  }
})

test('contenuti: ogni pagina informativa ha un testo pubblicabile', () => {
  for (const informativa of INFORMATIVE) {
    const contenuto = CONTENUTI[informativa.slug]
    assert.ok(contenuto, `contenuto mancante per ${informativa.slug}`)
    assert.ok(contenuto.titolo.trim().length > 0)
    assert.ok(contenuto.sommario.trim().length > 40)
    assert.ok(contenuto.sezioni.length >= 3)
    for (const sezione of contenuto.sezioni) {
      assert.ok(sezione.titolo.trim().length > 0)
      assert.ok((sezione.paragrafi?.length ?? 0) + (sezione.elenco?.length ?? 0) > 0)
    }
  }
})

test('province: ogni zona appartiene a una provincia pubblicata e l’indice le copre tutte', () => {
  const sigle = PROVINCE.map((p) => p.sigla)
  for (const ambito of indice.ambiti) assert.ok(sigle.includes(ambito.provincia), ambito.id)
  const totale = sigle.reduce((somma, sigla) => somma + ambitiProvincia(indice, sigla).length, 0)
  assert.equal(totale, indice.ambiti.length)
})

test('statoDaUrl: nuove URL pulite, data valida e zona iniziale', () => {
  assert.deepEqual(statoDaUrl('/turni/narni/', '?data=2026-05-09', indice),
    { rotta: { tipo: 'ambito', ambitoId: 'narni' }, dataISO: '2026-05-09', ambitoLegacy: false })
  assert.deepEqual(statoDaUrl('/', '', indice),
    { rotta: { tipo: 'home' }, dataISO: null, ambitoLegacy: false })
  assert.equal(statoDaUrl('/turni/narni/', '?data=2026-02-30', indice).dataISO, null)
  assert.equal(statoDaUrl('/turni/narni/', '?data=" onmouseover="x', indice).dataISO, null)
})

test('statoDaUrl: i vecchi link ?zona= restano validi e vengono riconosciuti', () => {
  assert.deepEqual(statoDaUrl('/', '?zona=foligno&data=2026-12-27', indice), {
    rotta: { tipo: 'ambito', ambitoId: 'foligno' }, dataISO: '2026-12-27', ambitoLegacy: true,
  })
  assert.deepEqual(statoDaUrl('/', '?zona=atlantide', indice).rotta, { tipo: 'home' })
  assert.deepEqual(statoDaUrl('/', '?zona=<script>', indice).rotta, { tipo: 'home' })
  assert.equal(statoDaUrl('/', '?zona=atlantide', indice).ambitoLegacy, false)
})

test('urlPerStato: la data compare solo se diversa da oggi e il round-trip regge', () => {
  const oggi = '2026-12-29'
  assert.equal(urlPerStato({ tipo: 'ambito', ambitoId: 'foligno' }, oggi, oggi), '/turni/foligno/')
  assert.equal(urlPerStato({ tipo: 'ambito', ambitoId: 'foligno' }, '2026-12-27', oggi),
    '/turni/foligno/?data=2026-12-27')
  assert.equal(urlPerStato({ tipo: 'provincia', provincia: 'PG' }, oggi, oggi), '/turni/perugia/')
  assert.equal(urlPerStato({ tipo: 'home' }, '2027-01-01', oggi), '/?data=2027-01-01')

  const rotte = [
    { tipo: 'home' },
    ...PROVINCE.map((p) => ({ tipo: 'provincia', provincia: p.sigla })),
    ...indice.ambiti.map((a) => ({ tipo: 'ambito', ambitoId: a.id })),
    ...INFORMATIVE.map((i) => ({ tipo: 'informativa', slug: i.slug })),
    ...comuniIstat.map((c) => ({ tipo: 'comune', slug: c.slug, ambitoId: c.ambitoId })),
    ...indice.ambiti.flatMap((ambito) =>
      mesiArchivio(turniDi(ambito.id)).map((yyyyMm) => ({
        tipo: 'archivio', zoneSlug: slugAmbito(ambito.id), yyyyMm, ambitoId: ambito.id,
      }))),
    { tipo: 'dati-fonti' },
  ]
  for (const rotta of rotte) {
    for (const data of [oggi, '2027-01-01']) {
      const url = urlPerStato(rotta, data, oggi)
      const [percorso, query] = url.split('?')
      const stato = statoDaUrl(percorso, query ? `?${query}` : '', indice)
      assert.deepEqual(stato.rotta, rotta, url)
      assert.equal(stato.dataISO, data === oggi ? null : data, url)
    }
  }
})

test('ambitoIniziale: ambito dalla rotta, prima zona della provincia, zona di apertura', () => {
  assert.equal(ambitoIniziale({ tipo: 'ambito', ambitoId: 'gubbio' }, indice), 'gubbio')
  assert.equal(ambitoIniziale({ tipo: 'home' }, indice), indice.ambiti[0].id)
  for (const provincia of PROVINCE) {
    const prima = ambitiProvincia(indice, provincia.sigla)[0]
    assert.equal(ambitoIniziale({ tipo: 'provincia', provincia: provincia.sigla }, indice), prima.id)
  }
})

test('titoloPagina: un titolo descrittivo e distinto per ogni pagina, entro 70 caratteri', () => {
  const titoli = [
    titoloPagina({ tipo: 'home' }, indice),
    ...PROVINCE.map((p) => titoloPagina({ tipo: 'provincia', provincia: p.sigla }, indice)),
    ...indice.ambiti.map((a) => titoloPagina({ tipo: 'ambito', ambitoId: a.id }, indice)),
    ...comuniIstat.map((c) => titoloPagina({ tipo: 'comune', slug: c.slug, ambitoId: c.ambitoId }, indice)),
    ...indice.ambiti.flatMap((ambito) =>
      mesiArchivio(turniDi(ambito.id)).map((yyyyMm) =>
        titoloPagina({ tipo: 'archivio', zoneSlug: slugAmbito(ambito.id), yyyyMm, ambitoId: ambito.id }, indice))),
    ...INFORMATIVE.map((i) => titoloPagina({ tipo: 'informativa', slug: i.slug }, indice)),
    titoloPagina({ tipo: 'dati-fonti' }, indice),
    titoloPagina({ tipo: 'non_trovata' }, indice),
  ]
  assert.equal(titoloPagina({ tipo: 'home' }, indice), TITOLO_HOME)
  assert.equal(new Set(titoli).size, titoli.length)
  for (const titolo of titoli) {
    assert.ok(titolo.length > 5 && titolo.length <= 70, `${titolo} (${titolo.length})`)
    assert.ok(!titolo.includes('<'), titolo)
  }
})

test('titoloPagina: le pagine comune seguono il pattern richiesto', () => {
  for (const comune of comuniIstat) {
    const titolo = titoloPagina({ tipo: 'comune', slug: comune.slug, ambitoId: comune.ambitoId }, indice)
    const atteso = `Farmacia di turno a ${comune.nome} oggi`
    assert.ok(titolo === `${atteso} | Turni Farmacie Umbria` || titolo === atteso,
      `${titolo} non segue il pattern`)
  }
})

test('percorsi: ogni comune ISTAT ha una rotta valida e univoca', () => {
  assert.equal(comuniIstat.length, 92)
  const ids = new Set(indice.ambiti.map((a) => a.id))
  const percorsi = comuniIstat.map((c) => percorsoComune(c.slug))
  assert.equal(new Set(percorsi).size, comuniIstat.length)
  for (const comune of comuniIstat) {
    assert.ok(comune.ambitoId === null || ids.has(comune.ambitoId),
      `${comune.nome} con ambito sconosciuto: ${comune.ambitoId}`)
    assert.match(percorsoComune(comune.slug), /^\/comune\/[a-z0-9-]+\/$/)
    assert.deepEqual(rottaDaPercorso(percorsoComune(comune.slug), indice),
      { tipo: 'comune', slug: comune.slug, ambitoId: comune.ambitoId })
  }
})

test('percorsi: ogni archivio mensile con dati ha una rotta valida e univoca', () => {
  const archivi = indice.ambiti.flatMap((ambito) =>
    mesiArchivio(turniDi(ambito.id)).map((yyyyMm) => ({
      percorso: percorsoArchivio(slugAmbito(ambito.id), yyyyMm),
      rotta: { tipo: 'archivio', zoneSlug: slugAmbito(ambito.id), yyyyMm, ambitoId: ambito.id },
    })))
  assert.ok(archivi.length > 0, 'nessun mese con dati strutturati')
  assert.equal(new Set(archivi.map((a) => a.percorso)).size, archivi.length)
  for (const { percorso, rotta } of archivi) {
    assert.match(percorso, /^\/archivio\/[a-z0-9-]+\/\d{4}-\d{2}\/$/)
    assert.deepEqual(rottaDaPercorso(percorso, indice), rotta)
  }
})

test('percorsi: rotta dati-e-fonti valida', () => {
  assert.equal(percorsoDatiFonti(), '/dati-e-fonti/')
  assert.deepEqual(rottaDaPercorso('/dati-e-fonti/', indice), { tipo: 'dati-fonti' })
})
