// Test di integrità dei comuni in data/comuni-istat.json: 92 comuni dell'Umbria,
// codici ISTAT uivoci e coerenti con la provincia (054 = PG, 055 = TR), nomi non vuoti e distinti.
import test from 'node:test'
import assert from 'node:assert/strict'
import comuni from '../data/comuni-istat.json' with { type: 'json' }

test('comuni: esattamente 92 comuni (59 PG + 33 TR)', () => {
  assert.equal(comuni.comuni.length, 92)
  const pg = comuni.comuni.filter((c) => c.provincia === 'PG').length
  const tr = comuni.comuni.filter((c) => c.provincia === 'TR').length
  assert.equal(pg, 59)
  assert.equal(tr, 33)
})

test('comuni: codici ISTAT univoci, non vuoti e coerenti con la provincia', () => {
  const codici = comuni.comuni.map((c) => c.codice)
  assert.equal(new Set(codici).size, codici.length)
  assert.ok(codici.every((c) => /^05[45]\\d{3}$/.test(c)))
  assert.ok(comuni.comuni.every((c) => c.codice.startsWith(c.provincia === 'PG' ? '054' : '055')))
})

test('comuni: nomi non vuoti e distinti', () => {
  const nomi = comuni.comuni.map((c) => c.nome)
  assert.equal(new Set(nomi).size, nomi.length)
  assert.ok(nomi.every((n) => n && typeof n === 'string'))
})

test('comuni: copertura dei comuni attesi dell\'Umbria (campione di controllo)', () => {
  const attesi = [
    'Acquasparta', 'Allerona', 'Alviano', 'Amelia', 'Assisi', 'Città della Pieve',
    'Città di Castello', 'Gubbio', 'Montecastrilli', 'Narni', 'Orvieto', 'Perugia',
    'Sant\'Anatolia di Narco', 'Spoleto', 'Terni', 'Todi',
  ]
  const nomi = new Set(comuni.comuni.map((c) => c.nome))
  for (const nome of attesi) assert.ok(nomi.has(nome), `Manca il comune: ${nome}`)
})
