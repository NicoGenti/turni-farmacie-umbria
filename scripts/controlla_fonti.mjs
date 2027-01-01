// Verifica che le fonti ufficiali non siano cambiate rispetto ai checksum pinati
// in data/fonti-checksum.json. Fail loud: exit 1 con annotazioni ::error su 404,
// cambio di struttura o drift del checksum, cosi' il problema e' visibile nei log
// e nel riepilogo di GitHub Actions. Un checksum null significa baseline non ancora
// fissata: modalita' inizializzazione (::warning, exit 0). --aggiorna-baseline scrive
// i checksum attuali nel file di baseline (usare solo dopo verifica umana).
// Uso: node scripts/controlla_fonti.mjs [--aggiorna-baseline]
// Override del file baseline (per i test): env FONTI_CHECKSUM_FILE.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const CHECKSUM_FILE = process.env.FONTI_CHECKSUM_FILE
  ?? join(RADICE, 'data', 'fonti-checksum.json')
const AGGIORNA = process.argv.includes('--aggiorna-baseline')

function leggiJson(percorso) {
  return JSON.parse(readFileSync(percorso, 'utf8'))
}

async function scaricaFonte(url) {
  const risposta = await fetch(url, { redirect: 'follow' })
  if (!risposta.ok) {
    throw new Error(`HTTP ${risposta.status} per ${url}`)
  }
  const tipo = risposta.headers.get('content-type') ?? ''
  const buffer = Buffer.from(await risposta.arrayBuffer())
  if (buffer.length < 1024) {
    throw new Error(`struttura sospetta: ${buffer.length} byte ricevuti da ${url}`)
  }
  return {
    checksum: createHash('sha256').update(buffer).digest('hex'),
    tipo,
    byte: buffer.length,
  }
}

async function verificaFonti() {
  const baseline = leggiJson(CHECKSUM_FILE)
  const errori = []
  const avvisi = []
  const daFissare = []

  for (const fonte of baseline.fonti) {
    try {
      const attuale = await scaricaFonte(fonte.url)
      if (fonte.checksum === null || fonte.checksum === undefined) {
        avvisi.push(
          `::warning::checksum non ancora fissato per ${fonte.nome}: attuale ${attuale.checksum} (${attuale.byte} byte, ${attuale.tipo})`,
        )
        daFissare.push({ fonte, checksum: attuale.checksum })
      } else if (attuale.checksum !== fonte.checksum) {
        errori.push(
          `::error::checksum non corrispondente per ${fonte.nome} (${fonte.url}): atteso ${fonte.checksum}, trovato ${attuale.checksum}`,
        )
      }
    } catch (err) {
      errori.push(`::error::verifica fallita per ${fonte.nome} (${fonte.url}): ${err.message}`)
    }
  }

  if (AGGIORNA && daFissare.length > 0) {
    for (const { fonte, checksum } of daFissare) {
      fonte.checksum = checksum
      fonte.ultimoAggiornamento = new Date().toISOString().slice(0, 10)
    }
    writeFileSync(CHECKSUM_FILE, JSON.stringify(baseline, null, 2) + '\n')
    console.log(`Baseline aggiornata: ${daFissare.length} checksum fissati in ${CHECKSUM_FILE}`)
  }

  for (const avviso of avvisi) console.log(avviso)

  if (errori.length > 0) {
    for (const errore di errori) console.error(errore)
    console.error('Le fonti ufficiali sono cambiate o irraggiungibili: verificare i PDF. In caso di dubbio fa sempre fede il PDF ufficiale.')
    process.exit(1)
  }

  console.log('Tutte le fonti sono coerenti con i checksum pinati.')
}

verificaFonti().catch((err) => {
  console.error('::error::errore nella verifica delle fonti:', err.message)
  process.exit(1)
})
