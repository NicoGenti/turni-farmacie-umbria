// Calcola le URL cambiate confrontando il manifest degli hash delle pagine
// scritto da scripts/prerender.mjs (dist/.page-hashes.json) con il manifest del
// build precedente (ripristinato dalla cache CI). Scrive .indexnow/changed.json
// con le sole URL da notificare a IndexNow: il ping lo fa il workflow.
// Uso:
//   node scripts/indexnow.mjs --current <percorso> --previous <percorso> --out <percorso>
// Senza --previous (primo build) tutte le URL sono considerate cambiate.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const args = process.argv.slice(2)
function valore(flag) {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : null
}

const PERCORSO_CORRENTE = valore('--current') ?? 'dist/.page-hashes.json'
const PERCORSO_PRECEDENTE = valore('--previous') ?? '.indexnow/previous.json'
const PERCORSO_USCITA = valore('--out') ?? '.indexnow/changed.json'

const attuale = JSON.parse(readFileSync(PERCORSO_CORRENTE, 'utf8'))
const precedente = existsSync(PERCORSO_PRECEDENTE)
  ? JSON.parse(readFileSync(PERCORSO_PRECEDENTE, 'utf8'))
  : null

const cambiate = Object.entries(attuale)
  .filter(([url, hash]) => precedente === null || precedente[url] !== hash)
  .map(([url]) => url)

mkdirSync(dirname(PERCORSO_USCITA), { recursive: true })
writeFileSync(PERCORSO_USCITA, JSON.stringify(cambiate, null, 2) + '\n')

console.log(
  precedente === null
    ? `IndexNow: nessun build precedente, ${cambiate.length} URL da notificare.`
    : `IndexNow: ${cambiate.length} URL cambiate su ${Object.keys(attuale).length}.`,
)
