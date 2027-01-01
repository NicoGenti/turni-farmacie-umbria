// Test del dataset dei comuni (ISTAT): 92 comuni umbri, codici e slug validi e
// univoci, provincia coerente con il codice, ambitoId nullo o presente nell'indice.
import test from 'node:test'
import assert from 'node:assert/strict'
import { slugDaNome } from '../src/turni.js'
import indice from '../data/indice.json' with { type: 'json' }
import comuni from '../data/comuni-istat.json' with { type: 'json' }

test('comuni: tutti i 92 comuni umbri, 59 in provincia di Perugia e 33 di Terni', () => {
  assert.equal(comuni.length, 92)
  assert.equal(comuni.filter((c) => c.provincia === 'PG').length, 59)
  assert.equal(comuni.filter((c) => c.provincia === 'TR').length, 33)
})

test('comuni: codici ISTAT univoci e coerenti con la provincia', () => {
  const codici = new Set()
  for (const comune of comuni) {
    assert.match(comune.codice, /^05[45]\d{3}$/, `codice non valido: ${comune.codice}`)
    assert.ok(!codici.has(comune.codice), `codice duplicato: ${comune.codice}`)
    codici.add(comune.codice)
    const prefisso = comune.provincia === 'PG' ? '054' : '055'
    assert.ok(comune.codice.startsWith(prefisso),
      `${comune.codice} incoerente con ${comune.provincia}`)
  }
})

test('comuni: nomi e slug univoci, slug derivato dal nome', () => {
  const nomi = new Set()
  const slug = new Set()
  for (const comune of comuni) {
    assert.ok(comune.nome.trim().length > 1, `nome mancante: ${JSON.stringify(comune)}`)
    assert.ok(!nomi.has(comune.nome), `nome duplicato: ${comune.nome}`)
    nomi.add(comune.nome)
    assert.match(comune.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, `slug non valido: ${comune.slug}`)
    assert.ok(!slug.has(comune.slug), `slug duplicato: ${comune.slug}`)
    slug.add(comune.slug)
    assert.equal(comune.slug, slugDaNome(comune.nome),
      `slug ${comune.slug} non derivato dal nome ${comune.nome}`)
  }
})

test('comuni: ambitoId nullo o zona esistente nell’indice', () => {
  const ids = new Set(indice.ambiti.map((a) => a.id))
  for (const comune of comuni) {
    assert.ok(comune.ambitoId === null || ids.has(comune.ambitoId),
      `${comune.nome} con ambito sconosciuto: ${comune.ambitoId}`)
  }
  const conZona = comuni.filter((c) => c.ambitoId !== null)
  const senzaZona = comuni.filter((c) => c.ambitoId === null)
  assert.ok(conZona.length > 60, `troppi comuni senza zona: ${senzaZona.length}`)
})

test('comuni: campioni noti della mappatura comune-zona', () => {
  const daNome = new Map(comuni.map((c) => [c.nome, c]))
  assert.equal(daNome.get('Perugia')?.ambitoId, 'perugia-et-altri')
  assert.equal(daNome.get('Terni')?.ambitoId, 'terni')
  assert.equal(daNome.get('Foligno')?.ambitoId, 'foligno')
  assert.equal(daNome.get('Terni')?.provincia, 'TR')
  assert.equal(daNome.get('San Venanzo')?.ambitoId, 'media-valle-del-tevere')
  assert.equal(daNome.get('San Giustino')?.ambitoId, null)
  assert.equal(daNome.get('Polino')?.ambitoId, null)
  assert.equal(daNome.get('Monte Santa Maria Tiberina')?.slug, 'monte-santa-maria-tiberina')
  assert.equal(daNome.get("Sant'Anatolia di Narco")?.slug, 'sant-anatolia-di-narco')
})
