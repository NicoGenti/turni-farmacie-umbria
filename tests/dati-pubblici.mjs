// Verifica dell'indice pubblico (issue #55, ramo 4, soluzione ibrida):
// dist/dati/v1/indice.json esiste, è JSON valido, contiene solo metadati
// (nessun turno, nessun riferimento a chunk non pubblicati) e dà attribuzione
// Federfarma. Uso: npm run build && npm run test:dati
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(RADICE, 'dist')
const INDICE_PUBBLICO = join(DIST, 'dati', 'v1', 'indice.json')

let falliti = 0
function check(nome, cond, dettaglio = '') {
  console.log((cond ? 'OK  ' : 'FAIL') + ' ' + nome)
  if (!cond) {
    falliti++
    if (dettaglio) console.log(`     ${dettaglio}`)
  }
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('Build assente: eseguire prima `npm run build`.')
  process.exit(1)
}

check('indice pubblico: dist/dati/v1/indice.json esiste', existsSync(INDICE_PUBBLICO))

if (!existsSync(INDICE_PUBBLICO)) {
  console.error('\nIndice pubblico mancante. Eseguire prima `npm run build`.')
  process.exit(1)
}

let indice = null
try {
  indice = JSON.parse(readFileSync(INDICE_PUBBLICO, 'utf8'))
  check('indice pubblico: JSON valido', true)
} catch (errore) {
  check('indice pubblico: JSON valido', false, errore.message)
  console.error('\nJSON non valido: ' + errore.message)
  process.exit(1)
}

check('indice pubblico: ha il campo meta', indice.meta && typeof indice.meta === 'object')
check('indice pubblico: meta.generatoIl è una data ISO',
  typeof indice.meta?.generatoIl === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(indice.meta.generatoIl))
check('indice pubblico: meta.fonte è Federfarma Umbria',
  typeof indice.meta?.fonte === 'string' && indice.meta.fonte.includes('umbria.federfarma.it'))
check('indice pubblico: meta.disclaimer presente',
  typeof indice.meta?.disclaimer === 'string' && indice.meta.disclaimer.length > 0)

check('indice pubblico: dichiara la versione v1', indice.versione === 'v1')
check('indice pubblico: ha una nota sulla disponibilità dei dati',
  typeof indice.nota === 'string' && indice.nota.length > 0)

check('indice pubblico: NON contiene la chiave turni', !('turni' in indice))
check('indice pubblico: ha il campo ambiti', Array.isArray(indice.ambiti))
check('indice pubblico: 36 ambiti', indice.ambiti?.length === 36,
  `trovati ${indice.ambiti?.length ?? 0}`)

let chunkAssenti = true
let fontiFederfarma = true
let campiMetaPresenti = true
let nessunTurnoAnnidato = true

for (const ambito of indice.ambiti ?? []) {
  const ctx = `ambito ${ambito.id}`
  if ('chunk' in ambito) {
    check(`${ctx}: non deve avere il campo chunk`, false)
    chunkAssenti = false
  }
  for (const campo of ['id', 'nome', 'comuni', 'provincia', 'stato', 'recordStrutturati', 'note', 'fonti']) {
    if (!(campo in ambito)) {
      check(`${ctx}: campo ${campo} mancante`, false)
      campiMetaPresenti = false
    }
  }
  for (const fonte of ambito.fonti ?? []) {
    if (!fonte.url?.includes('umbria.federfarma.it')) {
      check(`${ctx}: fonte non Federfarma: ${fonte.url}`, false)
      fontiFederfarma = false
    }
  }
  const testoAmbito = JSON.stringify(ambito)
  if (testoAmbito.includes('"inizio"') || testoAmbito.includes('"orario"') || testoAmbito.includes('"fineInclusiva"')) {
    check(`${ctx}: non deve contenere dati di turno (inizio/orario/fineInclusiva)`, false)
    nessunTurnoAnnidato = false
  }
}

check('indice pubblico: nessun ambito ha il campo chunk', chunkAssenti)
check('indice pubblico: tutti gli ambiti hanno i campi metadato', campiMetaPresenti)
check('indice pubblico: tutte le fonti sono Federfarma', fontiFederfarma)
check('indice pubblico: nessun dato di turno annidato negli ambiti', nessunTurnoAnnidato)

const testoCompleto = JSON.stringify(indice)
check('indice pubblico: nessun riferimento a storico import', !testoCompleto.includes('storico'))
check('indice pubblico: nessun riferimento a .import_state', !testoCompleto.includes('import_state'))
check('indice pubblico: nessun riferimento a importId', !testoCompleto.includes('importId'))

const chunkFilesPresenti = existsSync(join(DIST, 'dati', 'v1', 'ambiti'))
check('indice pubblico: nessun file chunk pubblicato in dist/dati/v1/ambiti/', !chunkFilesPresenti)

console.log('')
if (falliti > 0) {
  console.error(`${falliti} controll${falliti === 1 ? 'o fallito' : 'i falliti'}.`)
  process.exit(1)
} else {
  console.log('Tutti i controlli dell\'indice pubblico sono passati.')
}
