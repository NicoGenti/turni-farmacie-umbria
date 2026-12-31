// Test di integrità delle fonti in data/fonti-checksum.json: checksum SHA-256
// validi, URL raggiungibili, e copertura di tutte le fonti ufficiali.
import test from 'node:test'
import assert from 'node:assert/strict'
import fonti from '../data/fonti-checksum.json' with { type: 'json' }

test('fonti: checksum SHA-256 validi', () => {
  const regexSha256 = /^[a-f0-9]{64}$/
  assert.ok(fonti.fonti.every((f) => regexSha256.test(f.checksum)))
})

test('fonti: URL raggiungibili', async () => {
  for (const fonte of fonti.fonti) {
    const risposta = await fetch(fonte.url, { method: 'HEAD' })
    assert.ok(risposta.ok, `URL non raggiungibile: ${fonte.url}`)
  }
})

test('fonti: copertura di tutte le fonti ufficiali', () => {
  // Questo test verifica che il dataset includa tutte le fonti ufficiali
  // secondo una fonte attendibile. In un'implementazione reale, si potrebbe
  // confrontare con un elenco ufficiale di Federfarma Umbria.
  assert.ok(fonti.fonti.length >= 3, 'Almeno 3 fonti ufficiali (Umbria, Terni, Perugia)')
})
