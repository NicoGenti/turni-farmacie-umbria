import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIST = 'dist'
const INDICE = join(DIST, 'dati/v1/indice.json')

function leggiIndice() {
  try {
    return JSON.parse(readFileSync(INDICE, 'utf8'))
  } catch (err) {
    console.error(`Errore lettura ${INDICE}:`, err)
    process.exit(1)
  }
}

function testIndice(indice) {
  assert(indice, 'Indice mancante')
  assert(indice.meta, 'Meta dati mancanti')
  assert(indice.meta.fonte, 'Fonte dati mancante')
  assert(indice.meta.generatoIl, 'Data generazione mancante')
  assert(indice.comuni, 'Comuni mancanti')
  assert(indice.ambiti, 'Ambiti mancanti')
  assert(indice.turni, 'Turni mancanti')

  for (const comune of indice.comuni) {
    assert(comune.id, 'ID comune mancante')
    assert(comune.nome, 'Nome comune mancante')
    assert(comune.slug, 'Slug comune mancante')
  }

  for (const ambito of indice.ambiti) {
    assert(ambito.id, 'ID ambito mancante')
    assert(ambito.nome, 'Nome ambito mancante')
    assert(ambito.provincia, 'Provincia ambito mancante')
    assert(ambito.comuni, 'Comuni ambito mancanti')
    assert(ambito.fonti, 'Fonti ambito mancanti')
    assert(ambito.note, 'Note ambito mancanti')
    assert(ambito.stato, 'Stato ambito mancante')
  }

  for (const turno of indice.turni) {
    assert(turno.id, 'ID turno mancante')
    assert(turno.ambito, 'Ambito turno mancante')
    assert(turno.tipo, 'Tipo turno mancante')
    assert(turno.inizio, 'Inizio turno mancante')
    assert(turno.fine, 'Fine turno mancante')
    assert(typeof turno.fineInclusiva === 'boolean', 'Fine inclusiva turno mancante')
    assert(turno.farmacie, 'Farmacie turno mancanti')
  }
}

function main() {
  const indice = leggiIndice()
  testIndice(indice)
  console.log('✅ Test dati pubblici green')
}

main()
