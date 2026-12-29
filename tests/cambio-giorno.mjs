// Test del cambio giorno (issue #55, ramo 5): una pagina pre-renderizzata con
// PRERENDER_DATA=<ieri> deve idratarsi senza errori e riallinearsi alla data
// locale del client (Europe/Rome), mostrando i turni di «oggi» e non quelli
// della data di build.
//
// Uso: node tests/cambio-giorno.mjs
// Lo script esegue la build con data forzata, avvia vite preview, verifica il
// comportamento con Playwright e ricostruisce senza PRERENDER_DATA alla fine.
import { chromium } from 'playwright'
import { spawn, spawnSync } from 'node:child_process'
import { openSync, readFileSync } from 'node:fs'

const PORTA = 4174
const BASE = `http://127.0.0.1:${PORTA}`
const LOG_SERVER = '/tmp/vite-preview-cambio-giorno.log'

function oggiARoma() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}

function aggiungiGiorni(iso, giorni) {
  const [y, m, d] = iso.split('-').map(Number)
  const data = new Date(y, m - 1, d + giorni)
  return [
    data.getFullYear(),
    String(data.getMonth() + 1).padStart(2, '0'),
    String(data.getDate()).padStart(2, '0'),
  ].join('-')
}

function formattaDataItaliana(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('it-IT', {
    day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(y, m - 1, d))
}

const oggi = oggiARoma()
const ieri = aggiungiGiorni(oggi, -1)

let falliti = 0
function check(nome, cond) {
  console.log((cond ? 'OK  ' : 'FAIL') + ' ' + nome)
  if (!cond) falliti++
}

function build(conData) {
  const env = { ...process.env }
  if (conData) env.PRERENDER_DATA = conData
  else delete env.PRERENDER_DATA
  const risultato = spawnSync('npm', ['run', 'build'], {
    env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  if (risultato.status !== 0) {
    console.error(risultato.stdout)
    console.error(risultato.stderr)
    throw new Error(`Build fallita (PRERENDER_DATA=${conData ?? 'assente'})`)
  }
}

let server = null

try {
  console.log(`Build con PRERENDER_DATA=${ieri} (ieri, Europe/Rome)...`)
  build(ieri)

  const logFd = openSync(LOG_SERVER, 'w')
  server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORTA), '--strictPort'], {
    stdio: ['ignore', logFd, logFd],
  })

  async function attendiServer() {
    for (let i = 0; i < 60; i++) {
      try {
        const r = await fetch(BASE)
        if (r.ok) return
      } catch {}
      await new Promise((r) => setTimeout(r, 500))
    }
    let log = ''
    try { log = readFileSync(LOG_SERVER, 'utf8') } catch {}
    throw new Error(`Server di anteprima non avviato.\nLog vite preview:\n${log}`)
  }

  await attendiServer()

  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    timezoneId: 'Europe/Rome',
  })
  const page = await context.newPage()
  const erroriJS = []
  page.on('pageerror', (e) => erroriJS.push(e.message))

  // La pagina pre-renderizzata contiene i turni della data di build (ieri)
  const risposta = await page.goto(`${BASE}/turni/foligno/`, { waitUntil: 'networkidle' })
  check('Pagina pre-renderizzata: risponde 200', risposta?.status() === 200)

  const datiIniziali = await page.evaluate(() => {
    const nodo = document.getElementById('dati-iniziali')
    return nodo ? JSON.parse(nodo.textContent) : null
  })
  check('Dati iniziali: dataISO corrisponde alla data di build (ieri)',
    datiIniziali?.dataISO === ieri)

  // Dopo l'idratazione il client si riallinea alla data locale (oggi)
  await page.waitForTimeout(500)
  check('Idratazione: nessun errore JS', erroriJS.length === 0)

  const dataVisibile = await page.locator('#data').inputValue()
  check(`Cambio giorno: il client si riallinea a oggi (${oggi}), non resta su ieri (${ieri})`,
    dataVisibile === oggi)

  const urlCorrente = new URL(page.url())
  check('Cambio giorno: l’URL non ha ?data= (la data è oggi, quella canonica)',
    urlCorrente.search === '')

  const corpo = await page.locator('main').innerText()
  const oggiItaliano = formattaDataItaliana(oggi)
  check('Cambio giorno: il contenuto visibile mostra la data di oggi',
    corpo.includes(oggiItaliano))

  // Il contenuto non deve più mostrare la data di build (ieri)
  const ieriItaliano = formattaDataItaliana(ieri)
  check('Cambio giorno: il contenuto non mostra più la data di build (ieri)',
    !corpo.includes(ieriItaliano))

  // Verifica che i metadati canonical non contengano la data
  const canonical = await page.evaluate(() =>
    document.querySelector('link[rel="canonical"]')?.href ?? null)
  check('Cambio giorno: il canonical resta pulito senza ?data=',
    canonical === 'https://www.turnifarmacieumbria.it/turni/foligno/')

  await browser.close()
} finally {
  if (server) server.kill()
  console.log('Ripristino build senza PRERENDER_DATA...')
  try {
    build(null)
  } catch (e) {
    console.error(`ATTENZIONE: ripristino build fallito: ${e.message}`)
    falliti++
  }
}

console.log(falliti === 0 ? '\nTEST CAMBIO GIORNO SUPERATO' : `\n${falliti} CONTROLLI FALLITI`)
process.exit(falliti === 0 ? 0 : 1)
