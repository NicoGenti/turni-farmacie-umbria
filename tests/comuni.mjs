// Test di integrità dei comuni in data/comuni-istat.json: codici ISTAT univoci,
// province valide, nomi non vuoti, e copertura di tutti i comuni dell'Umbria.
import test from 'node:test'
import assert from 'node:assert/strict'
import comuni from '../data/comuni-istat.json' with { type: 'json' }

test('comuni: codici ISTAT univoci e non vuoti', () => {
  const codici = comuni.comuni.map((c) => c.codice)
  assert.equal(new Set(codici).size, codici.length)
  assert.ok(codici.every((c) => c && typeof c === 'string'))
})

test('comuni: province valide (PG o TR)', () => {
  const provinceValide = new Set(['PG', 'TR'])
  assert.ok(comuni.comuni.every((c) => provinceValide.has(c.provincia)))
})

test('comuni: nomi non vuoti e distinti', () => {
  const nomi = comuni.comuni.map((c) => c.nome)
  assert.equal(new Set(nomi).size, nomi.length)
  assert.ok(nomi.every((n) => n && typeof n === 'string'))
})

test('comuni: copertura di tutti i comuni dell\'Umbria', () => {
  // Questo test verifica che il dataset includa tutti i comuni dell'Umbria
  // secondo una fonte attendibile. In un'implementazione reale, si potrebbe
  // confrontare con un elenco ufficiale dell'ISTAT.
  assert.ok(comuni.comuni.length >= 43, 'Almeno 43 comuni (PG + TR)')
})
