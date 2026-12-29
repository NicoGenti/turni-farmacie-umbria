// Test unitari e di regressione sulla logica dei turni e sul dataset.
// Uso: npm test  (node --test, nessuna dipendenza aggiuntiva)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  turniPerGiorno, raggruppaPerTipo, titleCase, mapsUrl, telUrl,
  formattaData, toISO, oggiISO, TIPI, etichettaBreve,
  aggiungiGiorni, coperturaTurni, ultimoGiornoCoperto,
} from '../src/turni.js'
import indice from '../data/indice.json' with { type: 'json' }

const chunkPerAmbito = new Map(await Promise.all(indice.ambiti.map(async (a) => {
  const mods = await Promise.all(a.chunk.map((nome) =>
    import(`../data/ambiti/${nome}.json`, { with: { type: 'json' } })))
  return [a.id, mods.flatMap((m) => m.default)]
})))
const dataset = { ...indice, turni: [...chunkPerAmbito.values()].flat() }
const ambiti = new Map(dataset.ambiti.map((a) => [a.id, a]))

test('chunk statici: indice e turni corrispondono al dataset canonico', () => {
  const canonico = JSON.parse(readFileSync(new URL('../data/turni.json', import.meta.url), 'utf8'))
  const ambitiSenzaChunk = indice.ambiti.map(({ chunk, ...resto }) => resto)
  assert.deepEqual({ meta: indice.meta, ambiti: ambitiSenzaChunk },
    { meta: canonico.meta, ambiti: canonico.ambiti })
  assert.equal('turni' in indice, false)
  assert.equal(dataset.turni.length, canonico.turni.length)
  for (const a of canonico.ambiti) {
    assert.deepEqual(chunkPerAmbito.get(a.id), canonico.turni.filter((t) => t.ambito === a.id), a.id)
  }
})

test('Foligno 27/12/2026: diurno LA PACIANA e notturno BARTOLI', () => {
  const turni = turniPerGiorno(dataset, 'foligno', '2026-12-27')
  assert.equal(turni.length, 2)
  assert.ok(turni.some((t) => t.tipo === 'diurno' && t.farmacie[0].nome.includes('LA PACIANA')))
  assert.ok(turni.some((t) => t.tipo === 'notturno' && t.farmacie[0].nome.includes('BARTOLI')))
})

test('range settimanali: inizio incluso, fine esclusa (proprietà su tutto il dataset)', () => {
  for (const t of dataset.turni) {
    if (t.fineInclusiva) continue
    const allInizio = turniPerGiorno(dataset, t.ambito, t.inizio)
    assert.ok(allInizio.includes(t), `record non trovato all'inizio: ${t.ambito} ${t.inizio}`)
    if (t.fine > t.inizio) {
      const allaFine = turniPerGiorno(dataset, t.ambito, t.fine)
      assert.ok(!allaFine.includes(t), `record presente alla fine esclusa: ${t.ambito} ${t.fine}`)
    }
  }
})

test('range con fine inclusiva: il giorno di fine è coperto', () => {
  for (const t of dataset.turni) {
    if (!t.fineInclusiva) continue
    const allaFine = turniPerGiorno(dataset, t.ambito, t.fine)
    assert.ok(allaFine.includes(t), `record non trovato alla fine inclusiva: ${t.ambito} ${t.fine}`)
  }
})

test('festivo annuale: solo i giorni indicati (Bevagna)', () => {
  assert.equal(turniPerGiorno(dataset, 'bevagna', '2026-01-03').length, 0) // sabato
  assert.equal(turniPerGiorno(dataset, 'bevagna', '2026-01-04').length, 1) // domenica
})

test('ambito solo_pdf: nessun record ma fonti PDF presenti', () => {
  for (const a of dataset.ambiti.filter((x) => x.stato === 'solo_pdf')) {
    assert.equal(turniPerGiorno(dataset, a.id, '2026-12-27').length, 0, a.id)
    assert.ok(a.fonti.length > 0, a.id)
    assert.ok(a.fonti.every((f) => !f.strutturato), a.id)
  }
})

test('Fornole: PDF senza calendario documentati, nessun record inventato', () => {
  const ambito = dataset.ambiti.find((a) => a.id === 'fornole-nera-montoro')
  assert.equal(ambito.stato, 'solo_pdf')
  assert.equal(ambito.recordStrutturati, 0)
  assert.ok(ambito.fonti.every((f) => !f.strutturato))
  assert.match(ambito.note.join(' '), /non è presente alcuna tabella dei turni/)
  assert.match(ambito.note.join(' '), /nessun dettaglio giornaliero è estraibile/)
  assert.equal(turniPerGiorno(dataset, ambito.id, '2027-12-31').length, 0)
})

test('San Terenziano: il turno settimanale copre anche i giorni infrasettimanali', () => {
  const mercoledi = turniPerGiorno(dataset, 'san-terenziano-et-altri', '2027-07-07')
  assert.equal(mercoledi.length, 1)
  assert.equal(mercoledi[0].tipo, 'settimanale')
  assert.equal(mercoledi[0].inizio, '2027-07-05')
  assert.equal(mercoledi[0].fine, '2027-07-12')
  assert.equal(mercoledi[0].farmacie[0].nome, 'Farchioni Bastardo')
  const domenica = turniPerGiorno(dataset, 'san-terenziano-et-altri', '2027-07-11')
  assert.deepEqual(domenica, mercoledi)
  const lunedìSuccessivo = turniPerGiorno(dataset, 'san-terenziano-et-altri', '2027-07-12')
  assert.equal(lunedìSuccessivo.length, 1)
  assert.equal(lunedìSuccessivo[0].farmacie[0].nome, 'Pontini Ponte di Ferro G.Cattaneo')
})

test('Porano: settimane Dragoni, fine esclusa e nessun intervallo interpolato', () => {
  const mercoledì = turniPerGiorno(dataset, 'porano', '2026-01-14')
  assert.equal(mercoledì.length, 1)
  assert.equal(mercoledì[0].tipo, 'settimanale')
  assert.equal(mercoledì[0].inizio, '2026-01-10')
  assert.equal(mercoledì[0].fine, '2026-01-17')
  assert.equal(mercoledì[0].farmacie[0].nome, 'DRAGONI')
  assert.equal(turniPerGiorno(dataset, 'porano', '2026-01-17').length, 0)
  assert.equal(turniPerGiorno(dataset, 'porano', '2026-02-01').length, 0)
  const venerdì2027 = turniPerGiorno(dataset, 'porano', '2027-02-12')
  assert.equal(venerdì2027.length, 1)
  assert.equal(venerdì2027[0].farmacie[0].nome, 'DRAGONI')
  assert.equal(turniPerGiorno(dataset, 'porano', '2027-02-13').length, 0)
  const note = ambiti.get('porano').note.join(' ')
  assert.match(note, /COMUNE DI ORVIETO/)
  assert.match(note, /normalizzato in DRAGONI/)
})

test('Narni: turni settimanali, sabati e festività separati', () => {
  const sabato = turniPerGiorno(dataset, 'narni', '2026-05-09')
  assert.equal(sabato.length, 2)
  const perTipo = Object.fromEntries(sabato.map((t) => [t.tipo, t.farmacie[0].nome]))
  assert.deepEqual(perTipo, { diurno: 'PALLOTTA', settimanale: 'CARDUCCI' })
  const doppio = turniPerGiorno(dataset, 'narni', '2027-05-03')
  const festivi = doppio.filter((t) => t.tipo === 'festivo')
  assert.deepEqual(festivi.map((t) => t.farmacie[0].nome).sort(), ['ALBERTI', 'COMUNALE'])
  assert.ok(festivi.every((t) => t.note.includes('senza specificare ruoli')))
  assert.ok(doppio.some((t) => t.tipo === 'settimanale' && t.farmacie[0].nome === 'CARDUCCI'))
  const giornoSuccessivo = turniPerGiorno(dataset, 'narni', '2027-01-02')
  assert.ok(!giornoSuccessivo.some((t) => t.tipo === 'festivo' && t.farmacie[0].nome === 'PALLOTTA'))
  const sabatoVuoto = turniPerGiorno(dataset, 'narni', '2027-12-25')
  assert.ok(!sabatoVuoto.some((t) => t.tipo === 'diurno'))
  assert.ok(sabatoVuoto.some((t) => t.tipo === 'settimanale' && t.farmacie[0].nome === 'PALLOTTA'))
})

test('Amelia: settimanali alternati e festività con diurno e notturno separati', () => {
  const epifania = turniPerGiorno(dataset, 'amelia', '2026-01-06')
  assert.equal(epifania.length, 3)
  const perTipo = Object.fromEntries(epifania.map((t) => [t.tipo, t.farmacie[0].nome]))
  assert.deepEqual(perTipo, {
    settimanale: 'BONANNI ALTA', festivo: 'BONANNI', notturno: 'BONANNI',
  })
  assert.ok(epifania.find((t) => t.tipo === 'festivo').fineInclusiva)
  const giornoSuccessivo = turniPerGiorno(dataset, 'amelia', '2026-01-07')
  assert.ok(!giornoSuccessivo.some((t) => t.tipo === 'notturno' && t.inizio === '2026-01-06'))
  const sabatoSuccessivo = turniPerGiorno(dataset, 'amelia', '2026-01-10')
  assert.equal(sabatoSuccessivo.length, 1)
  assert.equal(sabatoSuccessivo[0].farmacie[0].nome, 'BONANNI')
  assert.equal(sabatoSuccessivo[0].orario, '08:30-08:30 (da sabato a sabato)')
  assert.equal(turniPerGiorno(dataset, 'amelia', '2028-01-08').length, 0)
  const duplicato = dataset.turni.filter((t) => t.ambito === 'amelia'
    && t.inizio === '2027-01-01' && t.farmacie[0].nome === 'BONANNI ALTA')
  assert.deepEqual(duplicato.map((t) => t.tipo).sort(), ['festivo', 'notturno'])
})

test('Acquasparta e altri: ciclo delle sei farmacie, festività e duplicato', () => {
  const capodanno = turniPerGiorno(dataset, 'acquasparta-et-altri', '2026-01-01')
  assert.equal(capodanno.length, 2)
  assert.deepEqual(capodanno.map((t) => t.tipo).sort(), ['festivo', 'settimanale'])
  assert.ok(capodanno.every((t) => t.farmacie[0].nome === 'CARINI'))
  const sabato = turniPerGiorno(dataset, 'acquasparta-et-altri', '2026-01-03')
  assert.equal(sabato.length, 1)
  assert.equal(sabato[0].farmacie[0].nome, 'CATASTINI')
  const epifania2027 = turniPerGiorno(dataset, 'acquasparta-et-altri', '2027-01-06')
  assert.ok(epifania2027.every((t) => t.farmacie[0].nome === 'BETTELLI MARTA'))
  const festaRepubblica = turniPerGiorno(dataset, 'acquasparta-et-altri', '2027-06-02')
  assert.ok(festaRepubblica.every((t) => t.farmacie[0].nome === 'BETTELLI SNC'))
  const duplicato = dataset.turni.filter((t) => t.ambito === 'acquasparta-et-altri'
    && t.tipo === 'settimanale' && t.inizio === '2026-12-26')
  assert.equal(duplicato.length, 1)
  assert.equal(duplicato[0].fine, '2027-01-02')
  assert.equal(turniPerGiorno(dataset, 'acquasparta-et-altri', '2028-01-01').length, 0)
})

test('Arrone e altri: deviazioni stampate, festività e duplicati', () => {
  const deviazioni = {
    '2026-01-03': 'MARCHETTI',
    '2026-01-10': 'FATATI',
    '2026-01-17': 'ANGELICI',
    '2026-01-24': 'COMUNALE 3',
  }
  for (const [data, nome] of Object.entries(deviazioni)) {
    const turni = turniPerGiorno(dataset, 'arrone-et-altri', data)
    assert.equal(turni.length, 1, data)
    assert.equal(turni[0].farmacie[0].nome, nome, data)
  }
  const venticinqueAprile = turniPerGiorno(dataset, 'arrone-et-altri', '2026-04-25')
  assert.deepEqual(Object.fromEntries(venticinqueAprile.map((t) => [t.tipo, t.farmacie[0].nome])), {
    festivo: 'MONTEFRANCO', settimanale: 'MARCHETTI',
  })
  const gennaio2028 = turniPerGiorno(dataset, 'arrone-et-altri', '2028-01-06')
  assert.deepEqual(Object.fromEntries(gennaio2028.map((t) => [t.tipo, t.farmacie[0].nome])), {
    festivo: 'COMUNALE 3', settimanale: 'MONTEFRANCO',
  })
  assert.equal(turniPerGiorno(dataset, 'arrone-et-altri', '2028-01-08').length, 0)
  const duplicati = dataset.turni.filter((t) => t.ambito === 'arrone-et-altri'
    && ((t.tipo === 'settimanale' && t.inizio === '2026-12-26')
      || (t.tipo === 'festivo' && ['2026-12-26', '2027-01-01'].includes(t.inizio))))
  assert.equal(duplicati.length, 3)
})

test('Baschi e altri: ciclo settimanale senza festività inventate', () => {
  const gennaio = turniPerGiorno(dataset, 'baschi-et-altri', '2026-01-12')
  assert.equal(gennaio.length, 1)
  assert.equal(gennaio[0].farmacie[0].nome, 'BARTELLA')
  const agosto = turniPerGiorno(dataset, 'baschi-et-altri', '2026-08-08')
  assert.equal(agosto.length, 1)
  assert.equal(agosto[0].fine, '2026-08-15')
  assert.equal(agosto[0].farmacie[0].nome, 'BARTELLA')
  const ferragosto = turniPerGiorno(dataset, 'baschi-et-altri', '2026-08-15')
  assert.equal(ferragosto.length, 1)
  assert.equal(ferragosto[0].farmacie[0].nome, 'TROTTA')
  const capodanno = turniPerGiorno(dataset, 'baschi-et-altri', '2027-01-01')
  assert.equal(capodanno.length, 1)
  assert.equal(capodanno[0].tipo, 'settimanale')
  assert.equal(capodanno[0].farmacie[0].nome, 'BARTELLA')
  assert.equal(turniPerGiorno(dataset, 'baschi-et-altri', '2028-01-08').length, 0)
  assert.ok(dataset.turni.filter((t) => t.ambito === 'baschi-et-altri')
    .every((t) => t.tipo === 'settimanale'))
})

test('Alviano e altri: ciclo, festività, duplicati e boundary verificato', () => {
  const capodanno = turniPerGiorno(dataset, 'alviano-et-altri', '2027-01-01')
  assert.deepEqual(Object.fromEntries(capodanno.map((t) => [t.tipo, t.farmacie[0].nome])), {
    festivo: 'DEL CASTELLO',
    settimanale: 'FARMAPUBBLISANITARIA LUGNANO IN TEVERINA',
  })
  const boundary = turniPerGiorno(dataset, 'alviano-et-altri', '2027-06-05')
  assert.equal(boundary.length, 1)
  assert.equal(boundary[0].tipo, 'settimanale')
  assert.equal(boundary[0].inizio, '2027-06-05')
  assert.equal(boundary[0].fine, '2027-06-12')
  assert.equal(boundary[0].farmacie[0].nome, 'GALENICA DR. NICOLA JEVA')
  assert.equal(turniPerGiorno(dataset, 'alviano-et-altri', '2027-06-03').length, 1)
  assert.equal(turniPerGiorno(dataset, 'alviano-et-altri', '2028-01-08').length, 0)
  const duplicati = dataset.turni.filter((t) => t.ambito === 'alviano-et-altri'
    && ((t.tipo === 'settimanale' && t.inizio === '2026-12-26')
      || (t.tipo === 'festivo' && t.inizio === '2027-01-01')))
  assert.equal(duplicati.length, 2)
})

test('Fabro e altri: rotazione stampata, eccezioni e doppio record festivo', () => {
  const venticinqueAprile = turniPerGiorno(dataset, 'fabro-et-altri', '2026-04-25')
  assert.equal(venticinqueAprile.length, 3)
  assert.deepEqual(Object.fromEntries(venticinqueAprile.map((t) => [t.tipo, t.farmacie[0].nome])), {
    settimanale: 'COMUNALE', festivo: 'PROSPERINI', notturno: 'PROSPERINI',
  })
  const eccezione = turniPerGiorno(dataset, 'fabro-et-altri', '2026-08-16')
  assert.equal(eccezione.length, 1)
  assert.equal(eccezione[0].tipo, 'settimanale')
  assert.equal(eccezione[0].inizio, '2026-08-16')
  assert.equal(eccezione[0].fine, '2026-08-22')
  assert.equal(eccezione[0].farmacie[0].nome, 'COMUNALE')
  assert.equal(eccezione[0].orario, '20:00-20:00 (da sabato a sabato)')
  const capodanno2028 = turniPerGiorno(dataset, 'fabro-et-altri', '2028-01-01')
  assert.deepEqual(capodanno2028.map((t) => t.tipo).sort(), ['festivo', 'notturno'])
  assert.ok(capodanno2028.every((t) => t.farmacie[0].nome === 'TRIPPETTA'))
  assert.equal(turniPerGiorno(dataset, 'fabro-et-altri', '2028-01-02').length, 0)
  const duplicato = dataset.turni.filter((t) => t.ambito === 'fabro-et-altri'
    && t.inizio === '2027-01-01' && ['festivo', 'notturno'].includes(t.tipo))
  assert.equal(duplicato.length, 2)
  assert.ok(duplicato.every((t) => t.farmacie[0].nome === 'VALERI'))
})

test('Collescipoli e altri: solo notti e festività univoche, senza range domenicali derivati', () => {
  const capodanno = turniPerGiorno(dataset, 'collescipoli-et-altri', '2027-01-01')
  assert.equal(capodanno.length, 1)
  assert.equal(capodanno[0].tipo, 'notturno')
  assert.equal(capodanno[0].farmacie[0].nome, 'BONIFAZI')
  const domenica = turniPerGiorno(dataset, 'collescipoli-et-altri', '2027-01-03')
  assert.equal(domenica.length, 1)
  assert.equal(domenica[0].tipo, 'notturno')
  const festivo = turniPerGiorno(dataset, 'collescipoli-et-altri', '2027-06-02')
  assert.deepEqual(Object.fromEntries(festivo.map((t) => [t.tipo, t.farmacie[0].nome])), {
    notturno: 'BRANCALI', festivo: 'GRILLI',
  })
})

test('Terni: festivo con farmacia in turno e in appoggio', () => {
  const turni = turniPerGiorno(dataset, 'terni', '2026-12-27')
  assert.equal(turni.length, 1)
  assert.equal(turni[0].farmacie.length, 2)
  assert.equal(turni[0].farmacie[0].ruolo, 'turno')
  assert.equal(turni[0].farmacie[1].ruolo, 'appoggio')
})

test('Gualdo Tadino 2027: divergenze diurno/notturno fedeli al PDF', () => {
  const attesi = {
    '2027-01-05': ['CAPECI', 'COMUNALE'],
    '2027-01-14': ['COMUNALE', 'CAPECI'],
    '2027-12-24': ['CAPECI', 'COMUNALE'],
    '2027-12-31': ['COMUNALE', 'CAPECI'],
  }
  for (const [iso, [diurno, notturno]] of Object.entries(attesi)) {
    const turni = turniPerGiorno(dataset, 'gualdo-tadino', iso)
    assert.equal(turni.length, 2, iso)
    const perTipo = Object.fromEntries(turni.map((t) => [t.tipo, t.farmacie[0].nome]))
    assert.deepEqual(perTipo, { diurno, notturno }, iso)
  }
})

test('Gualdo Tadino: copertura di tutti i 365 giorni del 2026', () => {
  let coperti = 0
  for (let m = 0; m < 12; m++) {
    for (let d = 1; d <= 31; d++) {
      const data = new Date(2026, m, d)
      if (data.getMonth() !== m) continue
      if (turniPerGiorno(dataset, 'gualdo-tadino', toISO(data)).length > 0) coperti++
    }
  }
  assert.equal(coperti, 365)
})

test('refusi dei PDF sorgenti corretti e documentati (regressione)', () => {
  const collescipoli = turniPerGiorno(dataset, 'collescipoli-et-altri', '2028-01-02')
  assert.ok(collescipoli.some((t) => t.tipo === 'notturno' && t.fine === '2028-01-03'
    && t.farmacie[0].nome === 'BRANCALI' && t.note.includes('refuso')))
  const narni = turniPerGiorno(dataset, 'narni', '2027-12-26')
  assert.ok(narni.some((t) => t.tipo === 'settimanale' && t.fine === '2027-12-27'
    && t.farmacie[0].nome === 'PALLOTTA' && t.note.includes('refuso')))
})

test('integrità dataset: ambiti, date, farmacie, identità e fonti', () => {
  const host = 'https://www.umbria.federfarma.it/'
  const idPerAmbito = new Map()
  for (const t of dataset.turni) {
    assert.ok(ambiti.has(t.ambito), `ambito sconosciuto: ${t.ambito}`)
    assert.match(t.inizio, /^\d{4}-\d{2}-\d{2}$/)
    assert.match(t.fine, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(t.inizio <= t.fine, `range invertito: ${t.ambito} ${t.inizio} > ${t.fine}`)
    assert.ok(t.farmacie.length > 0, 'turno senza farmacie')
    assert.ok(!('ErroreValidazione' in t), 'record con errore di validazione residuo')
    // identità persistente (issue #25): id UUID univoco nell'ambito,
    // annoRiferimento metadato di importazione fuori dall'identità
    assert.match(t.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      `id non UUID: ${t.id}`)
    const chiave = `${t.ambito}|${t.id}`
    assert.ok(!idPerAmbito.has(chiave), `id duplicato nell'ambito: ${chiave}`)
    idPerAmbito.set(chiave, true)
    assert.ok(Number.isInteger(t.annoRiferimento) && t.annoRiferimento >= 2000
      && t.annoRiferimento <= 2100, `annoRiferimento non valido: ${t.annoRiferimento}`)
    // fonte vuota ammessa per import da file locale (provenienza in storico);
    // se presente deve restare sull'host ufficiale
    if (t.fonte !== '') {
      assert.ok(t.fonte.startsWith(host), `fonte inattesa: ${t.fonte}`)
    }
  }
})

test('raggruppaPerTipo rispetta l\'ordine di presentazione', () => {
  const turni = turniPerGiorno(dataset, 'foligno', '2026-12-27')
  const gruppi = raggruppaPerTipo(turni)
  const ordini = gruppi.map(([tipo]) => TIPI[tipo].ordine)
  assert.deepEqual(ordini, [...ordini].sort((a, b) => a - b))
})

test('formattaData: date valide in italiano', () => {
  assert.equal(formattaData('2026-12-27'), 'domenica 27 dicembre 2026')
  assert.equal(formattaData('2028-02-29'), 'martedì 29 febbraio 2028') // bisestile
})

test('formattaData: input vuoti o invalid non lanciano eccezioni (regressione)', () => {
  for (const input of ['', 'abc', '2026-99-99', '2026-02-30', '2026-13-01', '2026-1-1', null, undefined]) {
    assert.doesNotThrow(() => formattaData(input), `input: ${input}`)
    assert.equal(formattaData(input), '', `input: ${input}`)
  }
})

test('titleCase: nomi propri e acronimi', () => {
  assert.equal(titleCase('FARMACIA ROSSI'), 'Farmacia Rossi')
  assert.equal(titleCase('FARMACIA BARTOLI SRL'), 'Farmacia Bartoli SRL')
  assert.equal(titleCase('COMUNALE N.5 MADONNA ALTA'), 'Comunale N.5 Madonna Alta')
})

test('toISO e oggiISO producono date ISO locali', () => {
  assert.equal(toISO(new Date(2026, 11, 27)), '2026-12-27')
  assert.match(oggiISO(), /^\d{4}-\d{2}-\d{2}$/)
})

test('TIPI: solo chiavi ASCII e ordine univoco', () => {
  const ordini = Object.values(TIPI).map((t) => t.ordine)
  assert.equal(new Set(ordini).size, ordini.length)
  for (const k of Object.keys(TIPI)) assert.match(k, /^[\x00-\x7F]+$/)
})

test('etichettaBreve: zone multi-comune compatte, nomi descrittivi intatti', () => {
  const per = (id) => dataset.ambiti.find((a) => a.id === id)
  assert.equal(etichettaBreve(per('assisi-et-altri')), 'Assisi +3')
  assert.equal(etichettaBreve(per('bevagna')), 'Bevagna')
  assert.equal(etichettaBreve(per('citta-di-castello-sud')), 'Città di Castello — zona sud')
  assert.equal(etichettaBreve(per('fascia-appenninica')), 'Fascia Appenninica')
  assert.equal(etichettaBreve(per('san-terenziano-et-altri')), 'San Terenziano +3')
  for (const a of dataset.ambiti) {
    assert.ok(etichettaBreve(a).length <= a.nome.length, `etichetta piu lunga del nome: ${a.id}`)
  }
})

test('aggiungiGiorni: attraversamento di mese, anno e anno bisestile', () => {
  assert.equal(aggiungiGiorni('2026-12-27', 1), '2026-12-28')
  assert.equal(aggiungiGiorni('2026-12-31', 1), '2027-01-01')
  assert.equal(aggiungiGiorni('2027-01-01', -1), '2026-12-31')
  assert.equal(aggiungiGiorni('2028-02-28', 1), '2028-02-29')
  assert.equal(aggiungiGiorni('2027-02-28', 1), '2027-03-01')
  assert.equal(aggiungiGiorni('2026-03-01', -1), '2026-02-28')
})

test('ultimoGiornoCoperto: fine esclusiva ed inclusiva dal contratto dati', () => {
  assert.equal(ultimoGiornoCoperto({ inizio: '2026-12-01', fine: '2026-12-08' }), '2026-12-07')
  assert.equal(ultimoGiornoCoperto({ inizio: '2026-12-01', fine: '2026-12-08', fineInclusiva: true }), '2026-12-08')
  assert.equal(ultimoGiornoCoperto({ inizio: '2027-01-01', fine: '2027-01-01' }), '2026-12-31')
})

test('coperturaTurni: dal primo inizio all’ultimo giorno coperto (fine esclusiva dal contratto dati)', () => {
  const turni = [
    { inizio: '2026-12-01', fine: '2026-12-08' },
    { inizio: '2026-12-10', fine: '2026-12-10', fineInclusiva: true },
  ]
  assert.deepEqual(coperturaTurni(turni), { dal: '2026-12-01', al: '2026-12-10' })
})

test('coperturaTurni: nessun giorno coperto restituisce null', () => {
  assert.equal(coperturaTurni([]), null)
  assert.equal(coperturaTurni([{ inizio: '2026-12-01', fine: '2026-12-01' }]), null)
})

test('coperturaTurni: proprietà su tutto il dataset, ogni turno resta dentro l’intervallo dichiarato', () => {
  for (const [ambitoId, turni] of chunkPerAmbito) {
    const copertura = coperturaTurni(turni)
    if (turni.length === 0) {
      assert.equal(copertura, null, ambitoId)
      continue
    }
    assert.ok(copertura, ambitoId)
    assert.ok(copertura.dal <= copertura.al, ambitoId)
    assert.ok(formattaData(copertura.dal) && formattaData(copertura.al), ambitoId)
    for (const t of turni) {
      const ultimo = t.fineInclusiva ? t.fine : aggiungiGiorni(t.fine, -1)
      if (ultimo < t.inizio) continue
      assert.ok(t.inizio >= copertura.dal, `${ambitoId} ${t.id}`)
      assert.ok(ultimo <= copertura.al, `${ambitoId} ${t.id}`)
    }
  }
})
