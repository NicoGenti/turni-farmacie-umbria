// Smoke test di rendering: avvia vite preview in locale e verifica i flussi principali.
// Uso: npm run build && node tests/smoke.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { openSync, readFileSync, readdirSync } from 'node:fs'

const PORTA = 4173
const BASE = `http://127.0.0.1:${PORTA}`
const LOG_SERVER = '/tmp/vite-preview.log'
const MAX_PAYLOAD = 500 * 1000

// Bind esplicito su IPv4 di loopback: 'localhost' puo' risolversi in ::1 sulla CI
const logFd = openSync(LOG_SERVER, 'w')
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORTA), '--strictPort'], {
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

let falliti = 0
function check(nome, cond) {
  console.log((cond ? 'OK  ' : 'FAIL') + ' ' + nome)
  if (!cond) falliti++
}

async function apriPannelloSeChiuso(page) {
  const toggle = page.locator('button[aria-controls="pannello-ricerca"]')
  if (await toggle.getAttribute('aria-expanded') === 'false') {
    await toggle.click()
    await page.waitForTimeout(150)
  }
}

async function apriSenzaDatiIniziali(page, percorso) {
  await page.route(`**${percorso}`, async (route) => {
    const risposta = await route.fetch()
    const html = (await risposta.text()).replace(/<script id="dati-iniziali"[\s\S]*?<\/script>/, '')
    await route.fulfill({ response: risposta, body: html })
  })
}

async function verificaFooter(page, stato, conFonte) {
  const footer = page.locator('footer')
  check(`Footer ${stato}: presente`, await footer.count() === 1)
  const privacy = footer.getByRole('link', { name: 'Privacy policy', exact: true })
  const cookie = footer.getByRole('link', { name: 'Cookie policy', exact: true })
  check(`Footer ${stato}: Privacy policy con URL assoluta dalla radice`,
    await privacy.count() === 1 && await privacy.getAttribute('href') === '/privacy.html')
  check(`Footer ${stato}: Cookie policy con URL assoluta dalla radice`,
    await cookie.count() === 1 && await cookie.getAttribute('href') === '/cookie-policy.html')
  check(`Footer ${stato}: fonte Federfarma ${conFonte ? 'presente' : 'assente'}`,
    await footer.getByRole('link', { name: 'Federfarma Umbria', exact: true }).count() === (conFonte ? 1 : 0))
}

async function verificaStorageVuoto(context, stato) {
  const storage = await context.storageState()
  check(`Privacy ${stato}: nessun cookie o storage persistente`,
    storage.cookies.length === 0 && storage.origins.every((origin) => origin.localStorage.length === 0))
}

async function payloadByte(risposte) {
  let totale = 0
  for (const risposta of risposte) {
    try { totale += (await risposta.body()).length } catch (e) { console.warn(`body non leggibile per ${risposta.url()}: ${e.message}`) }
  }
  return totale
}

function luminanza(rgb) {
  const canali = rgb.slice(0, 3).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return canali[0] * 0.2126 + canali[1] * 0.7152 + canali[2] * 0.0722
}

function rapportoContrasto(a, b) {
  const [chiaro, scuro] = [luminanza(a), luminanza(b)].sort((x, y) => y - x)
  return (chiaro + 0.05) / (scuro + 0.05)
}

async function verificaContrasto(page, stato) {
  const coppie = await page.evaluate(() => {
    const colore = (valore) => {
      const parti = valore.match(/[\d.]+/g)?.map(Number)
      return parti?.length >= 3 ? [parti[0], parti[1], parti[2], parti[3] ?? 1] : null
    }
    const sovrapponi = (davanti, dietro) => {
      const alpha = davanti[3] + dietro[3] * (1 - davanti[3])
      return [0, 1, 2].map((i) =>
        (davanti[i] * davanti[3] + dietro[i] * dietro[3] * (1 - davanti[3])) / alpha
      ).concat(alpha)
    }
    const sfondo = (el) => {
      const livelli = []
      for (let node = el; node; node = node.parentElement) {
        const c = colore(getComputedStyle(node).backgroundColor)
        if (c && c[3] > 0) livelli.unshift(c)
      }
      return livelli.reduce((dietro, davanti) => sovrapponi(davanti, dietro), [255, 255, 255, 1])
    }
    return [...document.querySelectorAll('body *')].filter((el) => {
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      const testoDiretto = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
      const controllo = el.matches('input, select, textarea')
      return (testoDiretto || controllo) && style.display !== 'none' && style.visibility !== 'hidden'
        && Number(style.opacity) > 0 && rect.width > 1 && rect.height > 1
    }).map((el) => {
      const style = getComputedStyle(el)
      const placeholder = el.matches('input[placeholder]') && !el.value
      const primoPiano = colore(placeholder ? getComputedStyle(el, '::placeholder').color : style.color)
      const secondoPiano = sfondo(el)
      const size = parseFloat(style.fontSize)
      const weight = Number(style.fontWeight) || 400
      return {
        elemento: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''),
        testo: (placeholder ? el.placeholder : el.textContent).trim().replace(/\s+/g, ' ').slice(0, 100),
        primoPiano: sovrapponi(primoPiano, secondoPiano).slice(0, 3),
        secondoPiano: secondoPiano.slice(0, 3),
        richiesto: size >= 24 || (size >= 18.66 && weight >= 700) ? 4.5 : 7,
      }
    })
  })
  const errori = coppie.map((c) => ({ ...c, ratio: rapportoContrasto(c.primoPiano, c.secondoPiano) }))
    .filter((c) => c.ratio + 0.01 < c.richiesto)
  check(`Contrasto ${stato}: ${coppie.length} coppie testo/sfondo`, errori.length === 0)
  if (errori.length > 0) console.log(JSON.stringify(errori, null, 2))
}

try {
  await attendiServer()
  for (const pagina of ['privacy.html', 'cookie-policy.html']) {
    const risposta = await fetch(`${BASE}/${pagina}`)
    check(`Informativa ${pagina}: raggiungibile (HTTP ${risposta.status})`, risposta.ok)
  }
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()

  const richiesteEsterne = []
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname
    if (host !== '127.0.0.1' && host !== 'localhost') richiesteEsterne.push(host)
  })
  const risposteLocali = []
  page.on('response', (r) => {
    const host = new URL(r.url()).hostname
    if (host === '127.0.0.1' || host === 'localhost') risposteLocali.push(r)
  })
  const erroriJS = []
  page.on('pageerror', (e) => erroriJS.push(e.message))

  await page.goto(BASE, { waitUntil: 'networkidle' })
  check('Titolo visibile', await page.locator('h1').innerText() === 'Farmacie di turno in Umbria')
  await verificaStorageVuoto(context, 'prima dell’interazione')
  check('Privacy prima dell’interazione: nessuna richiesta a terzi', richiesteEsterne.length === 0)
  await verificaFooter(page, 'normale', true)
  const manifestHref = await page.evaluate(() =>
    document.querySelector('link[rel="manifest"]')?.getAttribute('href') ?? null)
  check('Manifest: collegato dalla pagina con URL dalla radice',
    manifestHref === '/manifest.webmanifest')
  if (manifestHref) {
    const manifestUrl = new URL(manifestHref, page.url()).href
    const manifestResponse = await page.request.get(manifestUrl)
    check('Manifest: risposta locale valida', manifestResponse.ok())
    const manifest = await manifestResponse.json()
    check('Manifest: metadati di installazione italiani',
      manifest.name === 'Farmacie di turno in Umbria'
        && manifest.short_name === 'Farmacie Umbria'
        && manifest.lang === 'it'
        && manifest.start_url === './'
        && manifest.scope === './'
        && manifest.display === 'standalone')
    check('Manifest: colori coordinati con il design system',
      manifest.theme_color === '#144233' && manifest.background_color === '#f7f8f6')
    const icons = Array.isArray(manifest.icons) ? manifest.icons : []
    check('Manifest: icone PNG 192×192 e 512×512',
      icons.length === 2 && ['192x192', '512x512'].every((size) =>
        icons.some((icon) => icon.sizes === size && icon.type === 'image/png')))
    let iconeValide = icons.length === 2
    for (const icon of icons) {
      const response = await page.request.get(new URL(icon.src, manifestUrl).href)
      if (!response.ok() || response.headers()['content-type'] !== 'image/png') {
        iconeValide = false
        continue
      }
      const body = await response.body()
      const [width, height] = icon.sizes.split('x').map(Number)
      if (body.length < 24 || body.readUInt32BE(16) !== width || body.readUInt32BE(20) !== height) {
        iconeValide = false
      }
    }
    check('Manifest: icone locali servite con dimensioni reali', iconeValide)
  }
  const payloadIniziale = await payloadByte(risposteLocali)
  check(`Payload iniziale < 500 KB (${payloadIniziale} byte)`, payloadIniziale < MAX_PAYLOAD)
  check('Dataset monolitico non richiesto', !risposteLocali.some((r) =>
    /\/assets\/turni-.*\.js$/.test(new URL(r.url()).pathname)))
  const indiceDataset = JSON.parse(readFileSync(new URL('../data/indice.json', import.meta.url), 'utf8'))
  const idsAmbiti = indiceDataset.ambiti.map((a) => a.id)
  const nomiAmbiti = indiceDataset.ambiti.map((a) => a.nome)
  const chunkDataset = readdirSync(new URL('../dist/assets/', import.meta.url))
    .filter((file) => file.endsWith('.js') && idsAmbiti.some((id) => file.startsWith(`${id}-`)))
  const payloadMassimo = Math.max(...chunkDataset.map((file) =>
    readFileSync(new URL(`../dist/assets/${file}`, import.meta.url)).length))
  check(`Build: chunk dataset più grande < 500 KB (${payloadMassimo} byte)`,
    chunkDataset.length > 0 && payloadMassimo < MAX_PAYLOAD)

  const skipLink = page.getByRole('link', { name: 'Vai ai risultati' })
  await page.keyboard.press('Tab')
  check('Skip-link: primo elemento raggiungibile da tastiera e visibile al focus',
    await skipLink.count() === 1 && await skipLink.isVisible()
      && await page.evaluate(() => document.activeElement?.textContent === 'Vai ai risultati'))
  await verificaContrasto(page, 'skip-link')
  await page.keyboard.press('Enter')
  check('Skip-link: sposta il focus al titolo dei risultati',
    await page.evaluate(() => document.activeElement?.id === 'risultati-titolo'))

  // Issue #31 — pannello di ricerca compatto su mobile: la risposta è subito visibile
  const toggleRicerca = page.locator('button[aria-controls="pannello-ricerca"]')
  check('Mobile: pannello di ricerca compatto all’avvio',
    await page.locator('#ambito').count() === 0)
  check('Mobile: toggle con aria-expanded=false',
    await toggleRicerca.getAttribute('aria-expanded') === 'false')
  check('Mobile: risultati visibili senza espandere la ricerca',
    await page.locator('#risultati-titolo').isVisible())
  const testoPannelloCompatto = await page.locator('section[aria-labelledby="ricerca-titolo"]').innerText()
  check('Mobile: riepilogo compatto con zona e data',
    testoPannelloCompatto.includes('·') && !testoPannelloCompatto.includes('oppure scegli la zona'))
  await toggleRicerca.click()
  await page.waitForTimeout(200)
  check('Mobile: il toggle espande il pannello di ricerca',
    await page.locator('#ambito').isVisible()
      && await toggleRicerca.getAttribute('aria-expanded') === 'true')

  // Issue #43 — su mobile il pannello si richude dopo la selezione di una zona
  await page.selectOption('#ambito', 'gubbio')
  await page.waitForTimeout(300)
  check('Mobile: pannello richuso dopo la selezione di una zona',
    await page.locator('#ambito').count() === 0
      && await toggleRicerca.getAttribute('aria-expanded') === 'false')
  const testoDopoSelezione = await page.locator('section[aria-labelledby="ricerca-titolo"]').innerText()
  check('Mobile: riepilogo compatto visibile dopo il richiusura',
    testoDopoSelezione.includes('·') && !testoDopoSelezione.includes('oppure scegli la zona'))

  // Seleziona Foligno e imposta una data nota
  risposteLocali.length = 0
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'foligno')
  await page.waitForTimeout(200)
  const metadataFoligno = await page.evaluate(() => ({
    titolo: document.title,
    descrizioni: [...document.querySelectorAll('meta[name="description"]')].map((tag) => tag.content),
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((tag) => tag.href),
    ogTitolo: document.querySelector('meta[property="og:title"]')?.content,
    ogDescrizione: document.querySelector('meta[property="og:description"]')?.content,
    ogUrl: document.querySelector('meta[property="og:url"]')?.content,
  }))
  check('Metadata client: il cambio zona aggiorna title, description, canonical e Open Graph',
    metadataFoligno.titolo === 'Farmacie di turno: Foligno'
      && metadataFoligno.descrizioni.length === 1
      && metadataFoligno.descrizioni[0].includes('Foligno')
      && metadataFoligno.canonical.length === 1
      && metadataFoligno.canonical[0] === 'https://www.turnifarmacieumbria.it/turni/foligno/'
      && metadataFoligno.ogTitolo === metadataFoligno.titolo
      && metadataFoligno.ogDescrizione === metadataFoligno.descrizioni[0]
      && metadataFoligno.ogUrl === metadataFoligno.canonical[0])
  const jsonLdFoligno = await page.evaluate(() => {
    const script = document.querySelector('script[type="application/ld+json"]')
    return script ? JSON.parse(script.textContent) : null
  })
  check('JSON-LD client: il cambio zona aggiorna il grafo senza resti della zona precedente',
    Boolean(jsonLdFoligno)
      && jsonLdFoligno['@graph'].some((n) => n['@type'] === 'WebPage'
        && n.url === 'https://www.turnifarmacieumbria.it/turni/foligno/')
      && !JSON.stringify(jsonLdFoligno).includes('/turni/gubbio/')
      && await page.evaluate(() => document.querySelectorAll('script[type="application/ld+json"]').length === 1))
  const scriptCambioZona = risposteLocali.filter((r) => r.request().resourceType() === 'script')
  check('Cambio zona: un solo chunk script caricato', scriptCambioZona.length === 1)
  const payloadCambioZona = await payloadByte(scriptCambioZona)
  check(`Chunk della zona < 500 KB (${payloadCambioZona} byte)`,
    payloadCambioZona > 0 && payloadCambioZona < MAX_PAYLOAD)
  check('Focus: il cambio zona sposta il focus ai risultati',
    await page.evaluate(() => document.activeElement?.id === 'risultati-titolo'))
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  check('Metadata client: la data resta nell’URL ma non nel canonical né in og:url',
    new URL(page.url()).search === '?data=2026-12-27'
      && await page.evaluate(() => document.querySelector('link[rel="canonical"]')?.href
        === 'https://www.turnifarmacieumbria.it/turni/foligno/'
        && document.querySelector('meta[property="og:url"]')?.content
        === 'https://www.turnifarmacieumbria.it/turni/foligno/'))
  check('Focus: il cambio data sposta il focus ai risultati',
    await page.evaluate(() => document.activeElement?.id === 'risultati-titolo'))
  await verificaStorageVuoto(context, 'dopo ricerca e cambio zona')
  check('Privacy dopo ricerca e cambio zona: nessuna richiesta a terzi', richiesteEsterne.length === 0)

  const corpo = await page.locator('main').innerText()
  check('Foligno 27/12: compare La Paciana', corpo.includes('La Paciana'))
  check('Foligno 27/12: compare Bartoli (notturno)', corpo.includes('Bartoli'))
  const farmacieJsonLd = await page.evaluate(() => {
    const script = document.querySelector('script[type="application/ld+json"]')
    if (!script) return []
    return JSON.parse(script.textContent)['@graph']
      .filter((n) => n['@type'] === 'Pharmacy').map((n) => n.name)
  })
  check('JSON-LD client: il cambio data aggiorna le farmacie del grafo come nel contenuto visibile',
    farmacieJsonLd.some((n) => n.includes('Paciana')) && farmacieJsonLd.some((n) => n.includes('Bartoli')))
  check('Contenuti locali: comuni serviti, copertura e giorno successivo visibili',
    corpo.includes('Comuni serviti') && corpo.includes('Copertura temporale')
      && corpo.includes('Turni del giorno successivo'))
  check('Sezione calendario presente', corpo.includes('Calendario dei turni'))
  const giornoConDueTurni = page.locator('button[aria-label="27: 2 turni"]')
  check('Calendario: aria-label esistente mantenuta', await giornoConDueTurni.count() === 1)
  check('Calendario: numero di turni visibile oltre al colore',
    /(?:^|\s)2(?:\s|$)/.test(await giornoConDueTurni.innerText()))
  check('Fonti PDF presenti', corpo.includes('Fonti ufficiali'))
  const fontIntestazioniGiorni = await page.locator('div.grid[aria-hidden="true"] > div')
    .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)))
  check('Calendario: intestazioni dei giorni a 14px',
    fontIntestazioniGiorni.length === 7 && fontIntestazioniGiorni.every((size) => size >= 14))
  const fontBadge = await page.locator('span.rounded-full')
    .evaluateAll((els) => els.filter((el) => el.textContent.trim()).map((el) => parseFloat(getComputedStyle(el).fontSize)))
  check('Badge: testo a 14px',
    fontBadge.length > 0 && fontBadge.every((size) => size >= 14))
  await verificaContrasto(page, 'vista principale')

  // Issue #31 — Condividi: navigator.share assente su desktop, fallback negli appunti
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const btnCondividi = page.locator('button', { hasText: 'Condividi' })
  check('Condividi: pulsante presente vicino ai risultati', await btnCondividi.count() === 1)
  await btnCondividi.click()
  await page.waitForTimeout(300)
  check('Condividi: feedback «Link copiato»',
    await page.locator('button', { hasText: 'Link copiato' }).count() === 1)
  const appunti = await page.evaluate(() => navigator.clipboard.readText())
  check('Condividi: negli appunti l’URL pulita della zona con la data',
    appunti.includes('/turni/foligno/') && /data=\d{4}-\d{2}-\d{2}/.test(appunti))

  // Gubbio: dati strutturati estratti con OCR assistito dai PDF scannerizzati
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'gubbio')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoGubbio = await page.locator('main').innerText()
  check('Gubbio 27/12/2026: turno notturno Ceccarelli', corpoGubbio.includes('Ceccarelli'))
  check('Gubbio 27/12/2026: diurno festivo Ceccarelli',
    corpoGubbio.match(/Ceccarelli/g)?.length >= 2)

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'umbertide')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoUmbertide = await page.locator('main').innerText()
  check('Umbertide 27/12/2026: turno notturno Comunale 1', corpoUmbertide.includes('Comunale 1'))
  check('Umbertide 27/12/2026: diurno e notturno Comunale 1',
    corpoUmbertide.match(/Comunale 1/g)?.length >= 2)

  // Fascia Appenninica: dati strutturati estratti con OCR assistito
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'fascia-appenninica')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoFasciaAppenninica = await page.locator('main').innerText()
  check('Fascia Appenninica 27/12/2026: turno Del Sagittario',
    corpoFasciaAppenninica.includes('Del Sagittario'))
  check('Fascia Appenninica 27/12/2026: diurno e notturno Del Sagittario',
    corpoFasciaAppenninica.match(/Del Sagittario/g)?.length >= 2)

  // Fascia Appenninica 24/12/2026: vigilia di Natale, diurno e notturno divergenti
  await page.fill('#data', '2026-12-24')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoFasciaVigilia = await page.locator('main').innerText()
  check('Fascia Appenninica 24/12/2026: diurno Renzi', corpoFasciaVigilia.includes('Renzi'))
  check('Fascia Appenninica 24/12/2026: notturno Del Sagittario',
    corpoFasciaVigilia.includes('Del Sagittario'))

  // Città di Castello urbane: dati strutturati estratti con OCR assistito
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'citta-di-castello-urbane')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoCittaDiCastello = await page.locator('main').innerText()
  check('Città di Castello urbane 27/12/2026: turno Ducci',
    corpoCittaDiCastello.includes('Ducci'))
  check('Città di Castello urbane 27/12/2026: diurno e notturno Ducci',
    corpoCittaDiCastello.match(/Ducci/g)?.length >= 2)

  // Città di Castello zona nord: solo diurno, senza notturni inventati
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'citta-di-castello-nord')
  await page.fill('#data', '2027-03-30')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoCittaDiCastelloNord = await page.locator('main').innerText()
  check('Città di Castello zona nord 30/03/2027: diurno Rosati',
    corpoCittaDiCastelloNord.includes('Rosati'))

  // Città di Castello zona sud: solo diurno, deviazioni stampate mantenute
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'citta-di-castello-sud')
  await page.fill('#data', '2027-12-25')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoCittaDiCastelloSud = await page.locator('main').innerText()
  check('Città di Castello zona sud 25/12/2027: diurno Cima',
    corpoCittaDiCastelloSud.includes('Cima'))
  check('Città di Castello zona sud: dati strutturati presenti',
    !corpoCittaDiCastelloSud.includes('Nessun turno in dati strutturati'))

  // Gualdo Tadino 2027: diurno e notturno divergenti come nel PDF
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'gualdo-tadino')
  await page.fill('#data', '2027-12-24')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoGualdoTadino = await page.locator('main').innerText()
  check('Gualdo Tadino 24/12/2027: diurno Capeci e notturno Comunale',
    corpoGualdoTadino.includes('Capeci') && corpoGualdoTadino.includes('Comunale'))
  check('Gualdo Tadino 24/12/2027: entrambi i turni presenti',
    corpoGualdoTadino.includes('Turno diurno') && corpoGualdoTadino.includes('Turno notturno'))

  // San Terenziano: il turno settimanale è visibile anche di mercoledì
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'san-terenziano-et-altri')
  await page.fill('#data', '2027-07-07')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoSanTerenziano = await page.locator('main').innerText()
  check('San Terenziano 07/07/2027: turno settimanale Farchioni Bastardo',
    corpoSanTerenziano.includes('Farchioni Bastardo'))
  check('San Terenziano 07/07/2027: orario notturno e festivo',
    corpoSanTerenziano.includes('Turno settimanale')
      && corpoSanTerenziano.includes('Notturno 20:00-24:00'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'porano')
  await page.fill('#data', '2026-01-14')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoPorano = await page.locator('main').innerText()
  check('Porano 14/01/2026: turno settimanale Dragoni',
    corpoPorano.includes('Dragoni') && corpoPorano.includes('Turno settimanale'))
  await page.fill('#data', '2026-01-17')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoPoranoFineEsclusa = await page.locator('main').innerText()
  check('Porano 17/01/2026: fine settimana esclusa e nessun dato interpolato',
    corpoPoranoFineEsclusa.includes('Nessun turno in dati strutturati'))
  await verificaContrasto(page, 'assenza dati')

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'narni')
  await page.fill('#data', '2026-05-09')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoNarniSabato = await page.locator('main').innerText()
  check('Narni 09/05/2026: settimanale Carducci e seconda farmacia Pallotta',
    corpoNarniSabato.includes('Carducci') && corpoNarniSabato.includes('Pallotta')
      && corpoNarniSabato.includes('Turno settimanale')
      && corpoNarniSabato.includes('Turno diurno'))
  await page.fill('#data', '2027-05-03')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoNarniFestivo = await page.locator('main').innerText()
  check('Narni 03/05/2027: due farmacie festive separate e settimanale Carducci',
    corpoNarniFestivo.includes('Alberti') && corpoNarniFestivo.includes('Comunale')
      && corpoNarniFestivo.includes('Carducci')
      && corpoNarniFestivo.includes('Apertura festiva'))
  await page.fill('#data', '2027-12-25')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoNarniSabatoVuoto = await page.locator('main').innerText()
  check('Narni 25/12/2027: cella seconda farmacia vuota non interpolata',
    !corpoNarniSabatoVuoto.includes('Turno diurno'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'amelia')
  await page.fill('#data', '2026-01-06')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoAmelia = await page.locator('main').innerText()
  check('Amelia 06/01/2026: settimanale Bonanni Alta e festività Bonanni diurna/notturna',
    corpoAmelia.includes('Bonanni Alta') && corpoAmelia.includes('Via della Repubblica 11')
      && corpoAmelia.includes('Apertura festiva') && corpoAmelia.includes('Turno notturno')
      && corpoAmelia.includes('20:00-09:00 (fino al giorno successivo)'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'acquasparta-et-altri')
  await page.fill('#data', '2026-01-01')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoAcquasparta = await page.locator('main').innerText()
  check('Acquasparta 01/01/2026: turno settimanale e festivo Carini',
    corpoAcquasparta.includes('Carini') && corpoAcquasparta.includes('Apertura festiva')
      && corpoAcquasparta.includes('Turno settimanale')
      && corpoAcquasparta.includes('09:00-09:00 (da sabato a sabato)')
      && corpoAcquasparta.includes('09:00-20:00'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'arrone-et-altri')
  await page.fill('#data', '2026-04-25')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoArrone = await page.locator('main').innerText()
  check('Arrone 25/04/2026: festivo Montefranco e settimanale Marchetti',
    corpoArrone.includes('Montefranco') && corpoArrone.includes('Marchetti')
      && corpoArrone.includes('Apertura festiva') && corpoArrone.includes('Turno settimanale')
      && corpoArrone.includes('09:00-20:00'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'baschi-et-altri')
  await page.fill('#data', '2027-01-01')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoBaschi = await page.locator('main').innerText()
  check('Baschi 01/01/2027: solo settimanale Bartella, nessun festivo inventato',
    corpoBaschi.includes('Bartella') && corpoBaschi.includes('Turno settimanale')
      && !corpoBaschi.includes('Apertura festiva')
      && corpoBaschi.includes('09:00-09:00 (da sabato a sabato)'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'alviano-et-altri')
  await page.fill('#data', '2027-01-01')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoAlviano = await page.locator('main').innerText()
  check('Alviano 01/01/2027: festivo Del Castello e settimanale Farmapubblisanitaria',
    corpoAlviano.includes('Del Castello')
      && corpoAlviano.includes('Farmapubblisanitaria Lugnano In Teverina')
      && corpoAlviano.includes('Apertura festiva') && corpoAlviano.includes('Turno settimanale')
      && corpoAlviano.includes('09:00-20:00')
      && corpoAlviano.includes('09:00-09:00 (da sabato a sabato)'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'fabro-et-altri')
  await page.fill('#data', '2026-04-25')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoFabro = await page.locator('main').innerText()
  check('Fabro 25/04/2026: settimanale Comunale e festivo diurno/notturno Prosperini',
    corpoFabro.includes('Comunale') && corpoFabro.includes('Prosperini')
      && corpoFabro.includes('Apertura festiva') && corpoFabro.includes('Turno notturno')
      && corpoFabro.includes('Turno settimanale') && corpoFabro.includes('20:00-20:00')
      && corpoFabro.includes('09:00-20:00') && corpoFabro.includes('20:00-09:00'))

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'collescipoli-et-altri')
  await page.fill('#data', '2027-06-02')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoCollescipoli = await page.locator('main').innerText()
  check('Collescipoli 02/06/2027: notturno Brancali e festivo Grilli',
    corpoCollescipoli.includes('Brancali') && corpoCollescipoli.includes('Grilli')
      && corpoCollescipoli.includes('Turno notturno')
      && corpoCollescipoli.includes('Apertura festiva')
      && corpoCollescipoli.includes('20:00-09:00')
      && corpoCollescipoli.includes('09:00-20:00'))

  // Fornole · Nera Montoro: PDF senza calendario, nessun turno promesso o inventato
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'fornole-nera-montoro')
  await page.waitForTimeout(300)
  const corpoFornole = await page.locator('main').innerText()
  check('Fornole · Nera Montoro: avviso dati solo PDF',
    corpoFornole.includes('Nessun turno in dati strutturati'))
  check('Fornole · Nera Montoro: nessun turno promesso nel PDF',
    !corpoFornole.includes('i turni sono pubblicati solo in PDF'))
  check('Fornole · Nera Montoro: link Apri PDF presente',
    await page.locator('a', { hasText: 'Apri PDF' }).count() > 0)
  await page.click('summary:has-text("Informazioni sul turno in questa zona")')
  const corpoFornoleNota = await page.locator('main').innerText()
  check('Fornole · Nera Montoro: assenza del calendario documentata',
    corpoFornoleNota.includes('non è presente alcuna tabella dei turni'))
  await verificaContrasto(page, 'badge solo PDF')

  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'orvieto')
  await page.fill('#data', '2025-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  check('Orvieto 27/12/2025: badge in appoggio presente',
    await page.getByText('In appoggio', { exact: true }).count() > 0)
  await verificaContrasto(page, 'badge in appoggio')

  // Ricerca per comune
  await apriPannelloSeChiuso(page)
  await page.fill('#comune', 'Norcia')
  await apriPannelloSeChiuso(page)
  await page.click('button:has-text("Trova")')
  await page.waitForTimeout(300)
  check('Ricerca per comune seleziona Norcia',
    (await page.locator('main').innerText()).includes('Norcia'))
  await apriPannelloSeChiuso(page)
  await page.fill('#comune', 'localitainesistente')
  await apriPannelloSeChiuso(page)
  await page.click('button:has-text("Trova")')
  await page.waitForTimeout(200)
  check('Ricerca: assenza di risultati annunciata',
    await page.getByRole('status').filter({ hasText: 'Nessun comune trovato' }).count() === 1)
  await verificaContrasto(page, 'nessun risultato')

  // Accessibilita di base: label associate, contrasto del focus, aria-live
  check('Label campo data associata', await page.locator('label[for="data"]').count() === 1)
  check('Area risultati aria-live', await page.locator('[aria-live="polite"]').count() === 1)

  // Regressione fix 4: svuotare il campo data non deve crashare la vista
  await page.fill('#data', '')
  await page.waitForTimeout(300)
  check('Data vuota: nessun crash', await page.locator('h1').isVisible()
    && (await page.locator('main').innerText()).includes('Cerca la farmacia aperta'))

  // Regressione fix 3: nessuna richiesta a servizi esterni a runtime (font self-hosted)
  check('Nessuna richiesta esterna a runtime', richiesteEsterne.length === 0)

  // Calendario: navigazione tra mesi e selezione di un giorno
  const meseIniziale = await page.locator('#calendario-titolo + div span').innerText()
  await page.click('button[aria-label="Mese successivo"]')
  await page.waitForTimeout(200)
  const meseSuccessivo = await page.locator('#calendario-titolo + div span').innerText()
  check('Calendario: il mese successivo cambia', meseIniziale !== meseSuccessivo)
  await page.click('button[aria-label="Mese precedente"]')
  await page.waitForTimeout(200)
  const giorno15 = page.locator('button[aria-label^="15:"]')
  await giorno15.click()
  await page.waitForTimeout(200)
  check('Calendario: selezione giorno aggiorna i risultati',
    (await page.locator('#risultati-titolo + p').innerText()).includes('15'))

  // Issue #28 — fix 1: nessun overflow orizzontale a 320px
  const page320 = await browser.newPage({ viewport: { width: 320, height: 800 } })
  await page320.goto(BASE, { waitUntil: 'networkidle' })
  check('320px: nessun overflow orizzontale',
    await page320.evaluate(() =>
      document.documentElement.scrollWidth <= document.documentElement.clientWidth))
  const geometrieCelle320 = await page320.locator('div[role="group"][aria-label^="Giorni"] button')
    .evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect()
      return { width: r.width, height: r.height, left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    }))
  check('320px: celle calendario almeno 44×44px',
    geometrieCelle320.length > 0 && geometrieCelle320.every((r) => r.width >= 44 && r.height >= 44))
  check('320px: celle calendario senza sovrapposizioni',
    geometrieCelle320.every((a, i) => geometrieCelle320.slice(i + 1).every((b) =>
      a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top)))
  await page320.close()

  const page360 = await browser.newPage({ viewport: { width: 360, height: 800 } })
  await page360.goto(`${BASE}/?zona=fornole-nera-montoro&data=2026-12-27`, { waitUntil: 'networkidle' })
  const urlLegacy = new URL(page360.url())
  check('Legacy ?zona=: reindirizzato all’URL pulita della zona',
    urlLegacy.pathname === '/turni/fornole-nera-montoro/' && urlLegacy.search === '?data=2026-12-27')
  check('360px: summary delle note presente per il touch audit', await page360.locator('summary').count() === 1)
  const controlliSotto44 = await page360.locator('button, input, select, summary, a.inline-flex')
    .evaluateAll((els) => els.filter((el) => el.getClientRects().length > 0).map((el) => {
      const rect = el.getBoundingClientRect()
      return {
        elemento: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''),
        testo: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 60),
        width: rect.width,
        height: rect.height,
      }
    }).filter((rect) => rect.width < 44 || rect.height < 44))
  check('360px: controlli interattivi almeno 44×44px', controlliSotto44.length === 0)
  if (controlliSotto44.length > 0) console.log(JSON.stringify(controlliSotto44, null, 2))
  await page360.close()

  // Issue #31 — su desktop il pannello di ricerca resta esteso di default
  const pageDesktop = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await pageDesktop.goto(BASE, { waitUntil: 'networkidle' })
  check('Desktop: pannello di ricerca esteso di default',
    await pageDesktop.locator('#ambito').isVisible())
  await pageDesktop.close()

  // Issue #28 — fix 2: il calendario segue la data selezionata via input
  await page.fill('#data', '2026-03-15')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const meseSincronizzato = await page.locator('#calendario-titolo + div span').innerText()
  check('Calendario: mostra il mese della data scelta via input',
    meseSincronizzato.toLowerCase().includes('marzo 2026'))
  check('Calendario: giorno scelto marcato aria-pressed',
    await page.locator('button[aria-pressed="true"][aria-label^="15:"]').count() === 1)

  // Issue #28 — fix 3: la scorciatoia attiva è evidenziata e marcata
  check('Scorciatoie: nessuna attiva con data libera',
    await page.locator('button[aria-pressed="true"]:has-text("Oggi")').count() === 0)
  await page.click('button:has-text("Oggi")')
  await page.waitForTimeout(200)
  check('Scorciatoie: Oggi attivo dopo il click',
    await page.locator('button[aria-pressed="true"]:has-text("Oggi")').count() === 1)

  // Issue #28 — fix 4: suggerimenti live durante la digitazione
  const combobox = page.locator('#comune')
  await apriPannelloSeChiuso(page)
  await page.fill('#comune', 'castello')
  await page.waitForTimeout(200)
  const opzioni = page.locator('#suggerimenti-comune [role="option"]')
  check('Combobox: semantica e lista associata',
    await combobox.getAttribute('role') === 'combobox'
      && await combobox.getAttribute('aria-expanded') === 'true'
      && await combobox.getAttribute('aria-haspopup') === 'listbox'
      && await combobox.getAttribute('aria-controls') === 'suggerimenti-comune'
      && await page.locator('#suggerimenti-comune[role="listbox"]').count() === 1)
  check('Combobox: tre opzioni e annuncio del conteggio',
    await opzioni.count() === 3
      && await page.getByRole('status').filter({ hasText: '3 suggerimenti' }).count() === 1)
  // Issue #41 — l'annuncio non si riattiva a ogni tasto: resta fermo finché la lista è aperta
  await page.fill('#comune', 'castell')
  await page.waitForTimeout(200)
  check('Combobox: annuncio non ripetuto mentre la lista resta aperta',
    await page.getByRole('status').filter({ hasText: '3 suggerimenti' }).count() === 1)
  await page.fill('#comune', 'castello')
  await page.waitForTimeout(200)
  await combobox.press('ArrowDown')
  check('Combobox: freccia giù attiva la prima opzione',
    await combobox.getAttribute('aria-activedescendant') === await opzioni.nth(0).getAttribute('id')
      && await opzioni.nth(0).getAttribute('aria-selected') === 'true')
  await verificaContrasto(page, 'combobox')
  await combobox.press('ArrowDown')
  check('Combobox: freccia giù attiva la seconda opzione',
    await combobox.getAttribute('aria-activedescendant') === await opzioni.nth(1).getAttribute('id')
      && await opzioni.nth(1).getAttribute('aria-selected') === 'true')
  await combobox.press('ArrowUp')
  check('Combobox: freccia su torna alla prima opzione',
    await combobox.getAttribute('aria-activedescendant') === await opzioni.nth(0).getAttribute('id'))
  await combobox.press('Escape')
  check('Combobox: Esc chiude la lista e reimposta il discendente attivo',
    await combobox.getAttribute('aria-expanded') === 'false'
      && await combobox.getAttribute('aria-activedescendant') === null
      && await page.getByRole('listbox').count() === 0)
  await combobox.press('ArrowDown')
  await combobox.press('Enter')
  await page.waitForTimeout(200)
  await apriPannelloSeChiuso(page)
  check('Combobox: Invio seleziona l’opzione attiva',
    (await page.locator('#risultati-titolo').innerText()).includes('farmacie urbane')
      && await combobox.inputValue() === ''
      && await page.getByRole('listbox').count() === 0)

  // Issue #41 — Invio con lista aperta e nessuna opzione attiva seleziona la prima
  await apriPannelloSeChiuso(page)
  await page.fill('#comune', 'castello')
  await page.waitForTimeout(200)
  await combobox.press('Enter')
  await page.waitForTimeout(200)
  await apriPannelloSeChiuso(page)
  check('Combobox: Invio senza opzione attiva seleziona la prima',
    (await page.locator('#risultati-titolo').innerText()).includes('farmacie urbane')
      && await combobox.inputValue() === ''
      && await page.getByRole('listbox').count() === 0)

  await apriPannelloSeChiuso(page)
  await page.fill('#comune', 'foli')
  await page.waitForTimeout(200)
  const listaSuggerimenti = page.locator('#suggerimenti-comune [role="option"]')
  check('Ricerca: suggerimenti live presenti', await listaSuggerimenti.count() > 0)
  await listaSuggerimenti.first().click()
  await page.waitForTimeout(200)
  check('Ricerca: click sul suggerimento seleziona la zona',
    (await page.locator('#risultati-titolo').innerText()).includes('Foligno'))
  check('Ricerca: suggerimenti chiusi dopo la selezione',
    await listaSuggerimenti.count() === 0)
  await apriPannelloSeChiuso(page)
  check('Ricerca: campo comune svuotato dopo la selezione',
    await page.locator('#comune').inputValue() === '')

  // Deep linking: lo stato è nell'URL e un'apertura diretta lo ripristina
  const urlCorrente = new URL(page.url())
  check('Deep link: URL pulita della zona, data solo se diversa da oggi',
    urlCorrente.pathname === '/turni/foligno/'
      && (urlCorrente.search === '' || /^\?data=\d{4}-\d{2}-\d{2}$/.test(urlCorrente.search)))
  const pageDeep = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await pageDeep.goto(`${BASE}/turni/narni/?data=2026-05-09`, { waitUntil: 'networkidle' })
  const corpoDeep = await pageDeep.locator('main').innerText()
  check('Deep link: apertura diretta ripristina zona e data',
    corpoDeep.includes('Carducci') && corpoDeep.includes('9 maggio 2026'))
  await pageDeep.goto(`${BASE}/?zona=narni&data=2026-05-09`, { waitUntil: 'networkidle' })
  check('Legacy ?zona=: apertura diretta ripristina zona e data',
    (await pageDeep.locator('main').innerText()).includes('Carducci')
      && new URL(pageDeep.url()).pathname === '/turni/narni/')
  await pageDeep.goto(BASE, { waitUntil: 'networkidle' })
  const urlSenzaParametri = new URL(pageDeep.url())
  check('URL: senza parametri la home resta l’indirizzo canonico',
    urlSenzaParametri.pathname === '/' && urlSenzaParametri.search === '')
  check('Privacy: senza parametri riparte dalla zona predefinita',
    await pageDeep.locator('#risultati-titolo').innerText() === nomiAmbiti[0])
  await verificaStorageVuoto(pageDeep.context(), 'dopo deep link e ritorno senza parametri')
  await pageDeep.close()

  const pageLegacy = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await pageLegacy.addInitScript(() => window.localStorage.setItem('ultimaZona', 'narni'))
  await pageLegacy.goto(BASE, { waitUntil: 'networkidle' })
  check('Privacy: la chiave legacy ultimaZona viene rimossa senza essere usata',
    await pageLegacy.evaluate(() => window.localStorage.getItem('ultimaZona')) === null
      && new URL(pageLegacy.url()).pathname === '/'
      && new URL(pageLegacy.url()).search === '')
  await pageLegacy.close()

  // Fallback SPA: senza dati pre-renderizzati indice e chunk si caricano dal browser
  const pageLoading = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await apriSenzaDatiIniziali(pageLoading, '/')
  await pageLoading.route('**/assets/indice-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    await route.continue()
  })
  await pageLoading.goto(BASE, { waitUntil: 'domcontentloaded' })
  await pageLoading.getByRole('status').filter({ hasText: 'Caricamento dei turni in corso' }).waitFor()
  await verificaFooter(pageLoading, 'caricamento senza indice', false)
  await pageLoading.close()

  const pageErrIndice = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await apriSenzaDatiIniziali(pageErrIndice, '/')
  await pageErrIndice.route('**/assets/indice-*.js', (route) => route.abort())
  await pageErrIndice.goto(BASE, { waitUntil: 'networkidle' })
  check('Caricamento: errore dell’indice mostra il messaggio di errore',
    (await pageErrIndice.locator('main').innerText()).includes('Impossibile caricare'))
  await verificaFooter(pageErrIndice, 'errore senza indice', false)
  await pageErrIndice.close()

  // Caricamento dataset: un errore di rete mostra un messaggio, non uno skeleton eterno
  const pageErr = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await pageErr.goto(`${BASE}/turni/foligno/`, { waitUntil: 'networkidle' })
  await pageErr.route('**/gubbio-*.js', (route) => route.abort())
  await apriPannelloSeChiuso(pageErr)
  await pageErr.selectOption('#ambito', 'gubbio')
  await pageErr.waitForTimeout(500)
  check('Caricamento: errore di rete mostra messaggio di errore',
    (await pageErr.locator('main').innerText()).includes('Impossibile caricare'))
  await verificaFooter(pageErr, 'errore chunk', true)
  await verificaContrasto(pageErr, 'errore caricamento')

  // Issue #42 — dopo un retry fallito il pulsante diventa «Ricarica» (reload completo)
  check('Retry: primo errore mostra il pulsante «Riprova»',
    await pageErr.locator('button', { hasText: 'Riprova' }).count() === 1)
  await pageErr.locator('button', { hasText: 'Riprova' }).click()
  await pageErr.waitForTimeout(300)
  check('Retry: dopo il retry fallito il pulsante diventa «Ricarica»',
    await pageErr.locator('button', { hasText: 'Ricarica' }).count() === 1
      && await pageErr.locator('button', { hasText: 'Riprova' }).count() === 0)
  check('Retry: il messaggio suggerisce il reload della pagina',
    (await pageErr.locator('main').innerText()).includes('Ricarica la pagina'))
  await pageErr.close()

  // Issue #55 — pagine pre-renderizzate e URL pulite
  const pageGubbio = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const erroriGubbio = []
  pageGubbio.on('pageerror', (e) => erroriGubbio.push(e.message))
  const rispostaGubbio = await pageGubbio.goto(`${BASE}/turni/gubbio/`, { waitUntil: 'networkidle' })
  check('URL pulita /turni/gubbio/: risponde 200', rispostaGubbio?.status() === 200)
  check('URL pulita /turni/gubbio/: H1 della zona',
    await pageGubbio.locator('h1').innerText() === 'Farmacie di turno: Gubbio')
  check('URL pulita /turni/gubbio/: idratazione senza errori JS', erroriGubbio.length === 0)
  check('URL pulita: provincia e zone collegate dall’indice',
    await pageGubbio.getByRole('link', { name: 'Provincia di Perugia' }).count() === 1
      && await pageGubbio.getByRole('link', { name: 'Foligno', exact: true }).count() === 1)
  check('URL pulita: dati iniziali usati al posto del primo chunk',
    await pageGubbio.evaluate(() => (document.getElementById('dati-iniziali')?.textContent ?? '').length) > 1000)
  await pageGubbio.close()

  const contextSenzaJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  const pageSenzaJs = await contextSenzaJs.newPage()
  await pageSenzaJs.goto(`${BASE}/turni/foligno/`, { waitUntil: 'domcontentloaded' })
  const testoNoJs = await pageSenzaJs.locator('body').innerText()
  check('Senza JavaScript: turni, fonti e aggiornamento nel HTML',
    testoNoJs.includes('Farmacie di turno: Foligno')
      && testoNoJs.includes('Fonti ufficiali (PDF Federfarma Umbria)')
      && testoNoJs.includes('aggiornati al'))
  check('Senza JavaScript: link alle zone e alle informative presenti',
    await pageSenzaJs.locator('a[href="/turni/gubbio/"]').count() === 1
      && await pageSenzaJs.locator('a[href="/guida-dati/"]').count() === 1)
  await pageSenzaJs.goto(`${BASE}/turni/perugia/`, { waitUntil: 'domcontentloaded' })
  const testoNoJsProvincia = await pageSenzaJs.locator('body').innerText()
  check('Senza JavaScript: pagina provincia con le sue zone',
    testoNoJsProvincia.includes('provincia di Perugia')
      && await pageSenzaJs.locator('a[href="/turni/perugia-et-altri/"]').count() === 1)
  await contextSenzaJs.close()

  // Sicurezza DOM: ogni link esterno ha rel=noreferrer
  const linkSenzaRel = await page.locator('a[target="_blank"]:not([rel*="noreferrer"])').count()
  check('DOM: nessun link _blank senza rel=noreferrer', linkSenzaRel === 0)

  // Nessun errore JavaScript non catturato in tutti i flussi sopra
  check('Nessun errore JS non catturato', erroriJS.length === 0)

  // Screenshot per revisione visiva
  await apriPannelloSeChiuso(page)
  await page.selectOption('#ambito', 'foligno')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  await page.screenshot({ path: '/tmp/turni/screenshot-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.waitForTimeout(200)
  const larghezzaCella = await page.locator('div[role="group"][aria-label^="Giorni"] button').first()
    .evaluate((el) => el.getBoundingClientRect().width)
  check('Calendario desktop: celle non stirate (<= 56px)', larghezzaCella <= 56)
  await page.screenshot({ path: '/tmp/turni/screenshot-desktop.png', fullPage: true })

  await browser.close()
} finally {
  server.kill()
}

console.log(falliti === 0 ? '\nSMOKE TEST SUPERATO' : `\n${falliti} CONTROLLI FALLITI`)
process.exit(falliti === 0 ? 0 : 1)
