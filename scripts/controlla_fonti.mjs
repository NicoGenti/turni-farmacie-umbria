// Verifica che le fonti ufficiali non siano cambiate rispetto ai checksum pinati in data/fonti-checksum.json.
// Uso: node scripts/controlla_fonti.mjs
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const CHECKSUM_FILE = join(RADICE, 'data', 'fonti-checksum.json')

function leggiJson(percorso) {
  return JSON.parse(readFileSync(percorso, 'utf8'))
}

async function checksumUrl(url) {
  const risposta = await fetch(url)
  if (!risposta.ok) {
    throw new Error(`Errore ${risposta.status} nel download di ${url}`)
  }
  const buffer = await risposta.arrayBuffer()
  const hash = createHash('sha256')
  hash.update(Buffer.from(buffer))
  return hash.digest('hex')
}

async function verificaFonti() {
  const checksums = leggiJson(CHECKSUM_FILE)
  const errori = []

  for (const fonte of checksums.fonti) {
    try {
      const checksumAttuale = await checksumUrl(fonte.url)
      if (checksumAttuale !== fonte.checksum) {
        errori.push(`Checksum non corrispondente per ${fonte.nome} (${fonte.url}):\n  Atteso: ${fonte.checksum}\n  Trovato: ${checksumAttuale}`)
      }
    } catch (err) {
      errori.push(`Errore nella verifica di ${fonte.nome} (${fonte.url}): ${err.message}`)
    }
  }

  if (errori.length > 0) {
    console.error('Errori nella verifica delle fonti:')
    errori.forEach((errore) => console.error(`- ${errore}`))
    process.exit(1)
  } else {
    console.log('Tutte le fonti sono coerenti con i checksum pinati.')
  }
}

verificaFonti().catch((err) => {
  console.error('Errore nella verifica delle fonti:', err)
  process.exit(1)
})
