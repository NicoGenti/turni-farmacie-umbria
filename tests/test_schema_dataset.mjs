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

function testSchema(indice) {
  assert(indice, 'Indice mancante')
  assert(indice.meta, 'Meta dati mancanti')
  assert(indice.meta.fonte, 'Fonte dati mancante')
  assert(indice.meta.generatoIl, 'Data generazione mancante')
  assert(indice.comuni, 'Comuni mancanti')
  assert(indice.ambiti, 'Ambiti mancanti')
  assert(indice.turni, 'Turni mancanti')

  // Test comuni
  for (const comune of indice.comuni) {
    assert(comune.id, 'ID comune mancante')
    assert(typeof comune.id === 'string', 'ID comune non stringa')
    assert(comune.nome, 'Nome comune mancante')
    assert(typeof comune.nome === 'string', 'Nome comune non stringa')
    assert(comune.slug, 'Slug comune mancante')
    assert(typeof comune.slug === 'string', 'Slug comune non stringa')
  }

  // Test ambiti
  for (const ambito of indice.ambiti) {
    assert(ambito.id, 'ID ambito mancante')
    assert(typeof ambito.id === 'string', 'ID ambito non stringa')
    assert(ambito.nome, 'Nome ambito mancante')
    assert(typeof ambito.nome === 'string', 'Nome ambito non stringa')
    assert(ambito.provincia, 'Provincia ambito mancante')
    assert(typeof ambito.provincia === 'string', 'Provincia ambito non stringa')
    assert(ambito.comuni, 'Comuni ambito mancanti')
    assert(Array.isArray(ambito.comuni), 'Comuni ambito non array')
    assert(ambito.fonti, 'Fonti ambito mancanti')
    assert(Array.isArray(ambito.fonti), 'Fonti ambito non array')
    assert(ambito.note, 'Note ambito mancanti')
    assert(Array.isArray(ambito.note), 'Note ambito non array')
    assert(ambito.stato, 'Stato ambito mancante')
    assert(typeof ambito.stato === 'string', 'Stato ambito non stringa')

    for (const fonte of ambito.fonti) {
      assert(fonte.url, 'URL fonte mancante')
      assert(typeof fonte.url === 'string', 'URL fonte non stringa')
      assert(fonte.etichetta, 'Etichetta fonte mancante')
      assert(typeof fonte.etichetta === 'string', 'Etichetta fonte non stringa')
      assert(fonte.comune, 'Comune fonte mancante')
      assert(typeof fonte.comune === 'string', 'Comune fonte non stringa')
      assert(typeof fonte.strutturato === 'boolean', 'Strutturato fonte non booleano')
    }
  }

  // Test turni
  for (const turno of indice.turni) {
    assert(turno.id, 'ID turno mancante')
    assert(typeof turno.id === 'string', 'ID turno non stringa')
    assert(turno.ambito, 'Ambito turno mancante')
    assert(typeof turno.ambito === 'string', 'Ambito turno non stringa')
    assert(turno.tipo, 'Tipo turno mancante')
    assert(typeof turno.tipo === 'string', 'Tipo turno non stringa')
    assert(turno.inizio, 'Inizio turno mancante')
    assert(typeof turno.inizio === 'string', 'Inizio turno non stringa')
    assert(turno.fine, 'Fine turno mancante')
    assert(typeof turno.fine === 'string', 'Fine turno non stringa')
    assert(typeof turno.fineInclusiva === 'boolean', 'Fine inclusiva turno non booleano')
    assert(turno.farmacie, 'Farmacie turno mancanti')
    assert(Array.isArray(turno.farmacie), 'Farmacie turno non array')

    for (const farmacia of turno.farmacie) {
      assert(farmacia.nome, 'Nome farmacia mancante')
      assert(typeof farmacia.nome === 'string', 'Nome farmacia non stringa')
      if (farmacia.indirizzo) {
        assert(typeof farmacia.indirizzo === 'string', 'Indirizzo farmacia non stringa')
      }
      if (farmacia.telefono) {
        assert(typeof farmacia.telefono === 'string', 'Telefono farmacia non stringa')
      }
      if (farmacia.ruolo) {
        assert(typeof farmacia.ruolo === 'string', 'Ruolo farmacia non stringa')
      }
    }
  }
}

function main() {
  const indice = leggiIndice()
  testSchema(indice)
  console.log('✅ Test schema dataset green')
}

main()
