// Smoke test di rendering: avvia vite preview in locale e verifica i flussi principali.
// Uso: npm run build && node tests/smoke.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { openSync, readFileSync } from 'node:fs'

const PORTA = 4173
const BASE = `http://127.0.0.1:${PORTA}`
const LOG_SERVER = '/tmp/vite-preview.log'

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

try {
  await attendiServer()
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })

  const richiesteEsterne = []
  page.on('request', (r) => {
    const host = new URL(r.url()).hostname
    if (host !== '127.0.0.1' && host !== 'localhost') richiesteEsterne.push(host)
  })
  const erroriJS = []
  page.on('pageerror', (e) => erroriJS.push(e.message))

  await page.goto(BASE, { waitUntil: 'networkidle' })
  check('Titolo visibile', await page.locator('h1').innerText() === 'Farmacie di turno in Umbria')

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

  // Seleziona Foligno e imposta una data nota
  await page.selectOption('#ambito', 'foligno')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)

  const corpo = await page.locator('main').innerText()
  check('Foligno 27/12: compare La Paciana', corpo.includes('La Paciana'))
  check('Foligno 27/12: compare Bartoli (notturno)', corpo.includes('Bartoli'))
  check('Sezione calendario presente', corpo.includes('Calendario dei turni'))
  check('Fonti PDF presenti', corpo.includes('Fonti ufficiali'))

  // Issue #31 — Condividi: navigator.share assente su desktop, fallback negli appunti
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const btnCondividi = page.locator('button', { hasText: 'Condividi' })
  check('Condividi: pulsante presente vicino ai risultati', await btnCondividi.count() === 1)
  await btnCondividi.click()
  await page.waitForTimeout(300)
  check('Condividi: feedback «Link copiato»',
    await page.locator('button', { hasText: 'Link copiato' }).count() === 1)
  const appunti = await page.evaluate(() => navigator.clipboard.readText())
  check('Condividi: negli appunti l’URL con zona e data',
    appunti.includes('zona=foligno') && /data=\d{4}-\d{2}-\d{2}/.test(appunti))

  // Gubbio: dati strutturati estratti con OCR assistito dai PDF scannerizzati
  await page.selectOption('#ambito', 'gubbio')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoGubbio = await page.locator('main').innerText()
  check('Gubbio 27/12/2026: turno notturno Ceccarelli', corpoGubbio.includes('Ceccarelli'))
  check('Gubbio 27/12/2026: diurno festivo Ceccarelli',
    corpoGubbio.match(/Ceccarelli/g)?.length >= 2)

  await page.selectOption('#ambito', 'umbertide')
  await page.fill('#data', '2026-12-27')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoUmbertide = await page.locator('main').innerText()
  check('Umbertide 27/12/2026: turno notturno Comunale 1', corpoUmbertide.includes('Comunale 1'))
  check('Umbertide 27/12/2026: diurno e notturno Comunale 1',
    corpoUmbertide.match(/Comunale 1/g)?.length >= 2)

  // Fascia Appenninica: dati strutturati estratti con OCR assistito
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
  await page.selectOption('#ambito', 'citta-di-castello-nord')
  await page.fill('#data', '2027-03-30')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoCittaDiCastelloNord = await page.locator('main').innerText()
  check('Città di Castello zona nord 30/03/2027: diurno Rosati',
    corpoCittaDiCastelloNord.includes('Rosati'))

  // Città di Castello zona sud: solo diurno, deviazioni stampate mantenute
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

  await page.selectOption('#ambito', 'amelia')
  await page.fill('#data', '2026-01-06')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoAmelia = await page.locator('main').innerText()
  check('Amelia 06/01/2026: settimanale Bonanni Alta e festività Bonanni diurna/notturna',
    corpoAmelia.includes('Bonanni Alta') && corpoAmelia.includes('Via della Repubblica 11')
      && corpoAmelia.includes('Apertura festiva') && corpoAmelia.includes('Turno notturno')
      && corpoAmelia.includes('20:00-09:00 (fino al giorno successivo)'))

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

  await page.selectOption('#ambito', 'arrone-et-altri')
  await page.fill('#data', '2026-04-25')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoArrone = await page.locator('main').innerText()
  check('Arrone 25/04/2026: festivo Montefranco e settimanale Marchetti',
    corpoArrone.includes('Montefranco') && corpoArrone.includes('Marchetti')
      && corpoArrone.includes('Apertura festiva') && corpoArrone.includes('Turno settimanale')
      && corpoArrone.includes('09:00-20:00'))

  await page.selectOption('#ambito', 'baschi-et-altri')
  await page.fill('#data', '2027-01-01')
  await page.locator('#data').dispatchEvent('change')
  await page.waitForTimeout(300)
  const corpoBaschi = await page.locator('main').innerText()
  check('Baschi 01/01/2027: solo settimanale Bartella, nessun festivo inventato',
    corpoBaschi.includes('Bartella') && corpoBaschi.includes('Turno settimanale')
      && !corpoBaschi.includes('Apertura festiva')
      && corpoBaschi.includes('09:00-09:00 (da sabato a sabato)'))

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

  // Ricerca per comune
  await page.fill('#comune', 'Norcia')
  await page.click('button:has-text("Trova")')
  await page.waitForTimeout(300)
  check('Ricerca per comune seleziona Norcia',
    (await page.locator('main').innerText()).includes('Norcia'))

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
  await page320.close()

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
  await page.fill('#comune', 'foli')
  await page.waitForTimeout(200)
  const listaSuggerimenti = page.locator('[aria-label="Suggerimenti di ricerca"] button')
  check('Ricerca: suggerimenti live presenti', await listaSuggerimenti.count() > 0)
  await listaSuggerimenti.first().click()
  await page.waitForTimeout(200)
  check('Ricerca: click sul suggerimento seleziona la zona',
    (await page.locator('#risultati-titolo').innerText()).includes('Foligno'))
  check('Ricerca: suggerimenti chiusi dopo la selezione',
    await listaSuggerimenti.count() === 0)
  check('Ricerca: campo comune svuotato dopo la selezione',
    await page.locator('#comune').inputValue() === '')

  // Deep linking: lo stato è nell'URL e un apertura diretta lo ripristina
  check('Deep link: URL aggiornato con zona e data',
    page.url().includes('zona=foligno') && /data=\d{4}-\d{2}-\d{2}/.test(page.url()))
  const pageDeep = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await pageDeep.goto(`${BASE}/?zona=narni&data=2026-05-09`, { waitUntil: 'networkidle' })
  const corpoDeep = await pageDeep.locator('main').innerText()
  check('Deep link: apertura diretta ripristina zona e data',
    corpoDeep.includes('Carducci') && corpoDeep.includes('9 maggio 2026'))
  // Issue #31 — la zona vista viene ricordata: senza parametri URL riparte da lì
  await pageDeep.goto(BASE, { waitUntil: 'networkidle' })
  check('Ultima zona: senza parametri URL ripristina la zona salvata',
    (await pageDeep.locator('#risultati-titolo').innerText()).includes('Narni'))
  await pageDeep.close()

  // Caricamento dataset: un errore di rete mostra un messaggio, non uno skeleton eterno
  const pageErr = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await pageErr.route('**/turni-*.js', (route) => route.abort())
  await pageErr.goto(BASE, { waitUntil: 'networkidle' })
  check('Caricamento: errore di rete mostra messaggio di errore',
    (await pageErr.locator('main').innerText()).includes('Impossibile caricare'))
  await pageErr.close()

  // Sicurezza DOM: ogni link esterno ha rel=noreferrer
  const linkSenzaRel = await page.locator('a[target="_blank"]:not([rel*="noreferrer"])').count()
  check('DOM: nessun link _blank senza rel=noreferrer', linkSenzaRel === 0)

  // Nessun errore JavaScript non catturato in tutti i flussi sopra
  check('Nessun errore JS non catturato', erroriJS.length === 0)

  // Screenshot per revisione visiva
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
