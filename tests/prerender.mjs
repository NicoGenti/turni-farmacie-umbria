// Verifica dell'HTML pre-renderizzato (issue #55): pagine previste presenti,
// contenuto leggibile senza JavaScript, canonical coerente, dati iniziali
// validi e link interni che risolvono a un file pubblicato.
// Uso: npm run build && npm run test:prerender
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  INFORMATIVE, PROVINCE, TITOLO_HOME,
  percorsoAmbito, percorsoInformativa, percorsoProvincia, percorsoComune, percorsoArchivio, percorsoDatiFonti,
} from '../src/percorsi.js'
import indice from '../data/indice.json' with { type: 'json' }
import comuniIstat from '../data/comuni-istat.json' with { type: 'json' }

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(RADICE, 'dist')
const BUNDLE_SSR = join(RADICE, 'dist-ssr', 'entry-server.js')

let falliti = 0
function check(nome, cond, dettaglio = '') {
  console.log((cond ? 'OK  ' : 'FAIL') + ' ' + nome)
  if (!cond) {
    falliti++
    if (dettaglio) console.log(`     ${dettaglio}`)
  }
}

if (!existsSync(join(DIST, 'index.html')) || !existsSync(BUNDLE_SSR)) {
  console.error('Build assente: eseguire prima `npm run build`.')
  process.exit(1)
}

const { renderRoute, SITE_URL } = await import(pathToFileURL(BUNDLE_SSR).href)

function htmlDi(percorso) {
  const file = percorso.endsWith('/') ? join(DIST, percorso, 'index.html') : join(DIST, percorso)
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}

function datiIniziali(html) {
  const trovato = html.match(/<script id="dati-iniziali" type="application\/json">([\s\S]*?)<\/script>/)
  if (!trovato) return null
  try {
    return JSON.parse(trovato[1])
  } catch {
    return null
  }
}

function radice(html) {
  const trovato = html.match(/<div id="root">([\s\S]*)<\/div>\s*<script id="dati-iniziali"/)
  return trovato ? trovato[1] : ''
}

function testo(markup) {
  return markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
}

function chunkDi(ambitoId) {
  const ambito = indice.ambiti.find((a) => a.id === ambitoId)
  return ambito.chunk.flatMap((nome) =>
    JSON.parse(readFileSync(join(RADICE, 'data', 'ambiti', `${nome}.json`), 'utf8')))
}

function archiviMensili(ambitoId) {
  const ambito = indice.ambiti.find(a => a.id === ambitoId)
  if (!ambito) return []
  const [inizioAnno, inizioMese] = ambito.copertura.inizio.split('-').map(Number)
  const [fineAnno, fineMese] = ambito.copertura.fine.split('-').map(Number)
  const archivi = []
  for (let anno = inizioAnno; anno <= fineAnno; anno++) {
    const meseInizio = anno === inizioAnno ? inizioMese : 1
    const meseFine = anno === fineAnno ? fineMese : 12
    for (let mese = meseInizio; mese <= meseFine; mese++) {
      const yyyyMm = `${anno}-${String(mese).padStart(2, '0')}`
      archivi.push({ ambitoId, yyyyMm })
    }
  }
  return archivi
}

const percorsi = [
  { percorso: '/', rotta: { tipo: 'home' } },
  ...PROVINCE.map((p) => ({ percorso: percorsoProvincia(p.sigla), rotta: { tipo: 'provincia', provincia: p.sigla } })),
  ...indice.ambiti.map((a) => ({ percorso: percorsoAmbito(a.id), rotta: { tipo: 'ambito', ambitoId: a.id } })),
  ...comuniIstat.map((c) => ({ percorso: percorsoComune(c.slug), rotta: { tipo: 'comune', slug: c.slug, ambitoId: c.ambitoId } })),
  ...indice.ambiti.flatMap(ambito =>
    archiviMensili(ambito.id).map(({ yyyyMm }) => ({
      percorso: percorsoArchivio(ambito.slug, yyyyMm),
      rotta: { tipo: 'archivio', zoneSlug: ambito.slug, yyyyMm, ambitoId: ambito.id }
    }))
  ),
  ...INFORMATIVE.map((i) => ({ percorso: percorsoInformativa(i.slug), rotta: { tipo: 'informativa', slug: i.slug } })),
  { percorso: percorsoDatiFonti(), rotta: { tipo: 'dati-fonti' } },
]

check('pagine previste generate', percorsi.every(({ percorso }) => htmlDi(percorso) !== null),
  percorsi.filter(({ percorso }) => htmlDi(percorso) === null).map((p) => p.percorso).join(', '))

const canonici = new Map()
for (const { percorso, rotta } of percorsi) {
  const html = htmlDi(percorso)
  if (!html) continue
  const canonico = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1]
  check(`${percorso}: canonical assoluto e coerente`,
    canonico === `${SITE_URL}${percorso}`, `trovato: ${canonico}`)
  canonici.set(canonico, (canonici.get(canonico) ?? 0) + 1)

  const titolo = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? ''
  check(`${percorso}: title presente e descrittivo`, titolo.length > 5 && !titolo.includes('<!--'), titolo)
  check(`${percorso}: un solo H1 con testo`, (html.match(/<h1[^>]*>/g) ?? []).length === 1)

  const dati = datiIniziali(html)
  check(`${percorso}: dati iniziali leggibili per l'idratazione`,
    Boolean(dati) && JSON.stringify(dati.rotta) === JSON.stringify(rotta),
    dati ? JSON.stringify(dati.rotta) : 'assenti')
  if (rotta.tipo === 'ambito' || rotta.tipo === 'home' || rotta.tipo === 'comune') {
    check(`${percorso}: turni iniziali e data di build presenti`,
      Array.isArray(dati?.chunk) && /^\d{4}-\d{2}-\d{2}$/.test(dati?.dataISO ?? '')
        && (rotta.tipo === 'home' || dati.chunk.length >= 0))
  }
  check(`${percorso}: nessun link con il vecchio parametro zona`, !html.includes('?zona='))
}

check('canonical distinti per ogni pagina', [...canonici.values()].every((n) => n === 1))

const home = htmlDi('/')
const testoHome = testo(radice(home))
check('home: HTML iniziale con H1, ricerca e indice delle zone',
  testoHome.includes(TITOLO_HOME) && testoHome.includes('Cerca la farmacia aperta')
    && testoHome.includes('Tutte le zone dell’Umbria'))
check('home: link a tutte le zone, province, comuni e informative',
  indice.ambiti.every((a) => home.includes(`href="${percorsoAmbito(a.id)}"`))
    && PROVINCE.every((p) => home.includes(`href="${percorsoProvincia(p.sigla)}"`))
    && comuniIstat.every((c) => home.includes(`href="${percorsoComune(c.slug)}"`))
    && INFORMATIVE.every((i) => home.includes(`href="${percorsoInformativa(i.slug)}"`)))

const foligno = htmlDi(percorsoAmbito('foligno'))
const testoFoligno = testo(radice(foligno))
check('ambito: contenuto di oggi nel HTML senza JavaScript',
  testoFoligno.includes('Farmacie di turno: Foligno')
    && testoFoligno.includes('Fonti ufficiali (PDF Federfarma Umbria)')
    && testoFoligno.includes('Calendario dei turni'))
check('ambito: indicato l’aggiornamento del dataset',
  testoFoligno.includes(`aggiornati al ${indice.meta.generatoIl}`))

const turni = { rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice, ambitoId: 'foligno', dataISO: '2026-12-27', chunk: chunkDi('foligno') }
const folignoNatale = renderRoute(turni).html
const testoNatale = testo(folignoNatale)
check('turni del giorno: diurno e notturno nel HTML statico (Foligno 27/12/2026)',
  testoNatale.includes('La Paciana') && testoNatale.includes('Bartoli')
    && testoNatale.includes('Turno notturno') && testoNatale.includes('Orario:'))
check('turni del giorno: nessuno script dentro il markup pre-renderizzato',
  !/<script/i.test(folignoNatale) && !/onclick=/i.test(folignoNatale))

const amelia = renderRoute({
  rotta: { tipo: 'ambito', ambitoId: 'amelia' }, indice, ambitoId: 'amelia', dataISO: '2026-01-06', chunk: chunkDi('amelia'),
}).html
check('turni notturni: orario del PDF riportato senza riformattazioni',
  testo(amelia).includes('20:00-09:00 (fino al giorno successivo)'))
check('turni notturni: festivo e settimanale convivono nello stesso giorno',
  testo(amelia).includes('Apertura festiva') && testo(amelia).includes('Turno settimanale'))

const fornole = renderRoute({
  rotta: { tipo: 'ambito', ambitoId: 'fornole-nera-montoro' }, indice, ambitoId: 'fornole-nera-montoro', dataISO: '2026-12-27', chunk: chunkDi('fornole-nera-montoro'),
}).html
const testoFornole = testo(fornole)
check('ambiti solo_pdf: assenza dei dati dichiarata e PDF indicato',
  testoFornole.includes('Nessun turno in dati strutturati') && testoFornole.includes('solo PDF')
    && testoFornole.includes('Apri PDF'))
check('ambiti solo_pdf: nessun turno inventato o interpolato',
  !testoFornole.includes('Turno diurno') && !testoFornole.includes('Orario:'))

const provinciaTerni = testo(radice(htmlDi(percorsoProvincia('TR'))))
check('provincia: introduzione, zone elencate e comuni serviti',
  provinciaTerni.includes('Farmacie di turno in provincia di Terni')
    && provinciaTerni.includes('Zone e comuni della provincia'))

const assisi = htmlDi(percorsoAmbito('assisi-et-altri'))
const testoAssisi = testo(radice(assisi))
const ambitoAssisi = indice.ambiti.find((a) => a.id === 'assisi-et-altri')
check('ambito: elenco dei comuni serviti visibile senza JavaScript',
  testoAssisi.includes('Comuni serviti')
    && ambitoAssisi.comuni.every((comune) => testoAssisi.includes(comune)))

check('ambito: copertura temporale dei dati strutturati dichiarata (Foligno 01/12/2026 → 31/01/2027)',
  testoFoligno.includes('Copertura temporale')
    && testoFoligno.includes('dal 1 dicembre 2026 al 31 gennaio 2027'))

check('ambiti solo_pdf: copertura dichiarata come non disponibile, senza date inventate',
  testoFornole.includes('Copertura temporale')
    && testoFornole.includes('Nessun dato strutturato disponibile')
    && !testoFornole.includes('dal 1 dicembre 2026'))

const folignoDomani = renderRoute({
  rotta: { tipo: 'ambito', ambitoId: 'foligno' }, indice, ambitoId: 'foligno',
  dataISO: '2026-12-27', chunk: chunkDi('foligno'),
}).html
const testoDomani = testo(folignoDomani)
check('ambito: turni del giorno successivo nel HTML senza JavaScript (Foligno 28/12/2026)',
  testoDomani.includes('Turni del giorno successivo')
    && testoDomani.includes('lunedì 28 dicembre 2026')
    && testoDomani.includes('San Magno') && testoDomani.includes('Bartoli'))

const fornoleDomani = renderRoute({
  rotta: { tipo: 'ambito', ambitoId: 'fornole-nera-montoro' }, indice,
  ambitoId: 'fornole-nera-montoro', dataISO: '2026-12-27', chunk: chunkDi('fornole-nera-montoro'),
}).html
const testoFornoleDomani = testo(fornoleDomani)
check('ambiti solo_pdf: giorno successivo dichiarato senza dati, nessun turno inventato',
  testoFornoleDomani.includes('Turni del giorno successivo')
    && testoFornoleDomani.includes('non sono disponibili turni in dati strutturati')
    && !testoFornoleDomani.includes('San Magno'))

const pagina404 = htmlDi('/404.html')
check('404: pagina dedicata con noindex e senza canonical',
  Boolean(pagina404) && pagina404.includes('<meta name="robots" content="noindex">')
    && !pagina404.includes('rel="canonical"'))

function jsonLdDi(html) {
  const trovati = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  if (trovati.length !== 1) return { errore: `trovati ${trovati.length} blocchi JSON-LD` }
  try {
    return { grafo: JSON.parse(trovati[0][1]) }
  } catch {
    return { errore: 'JSON-LD non parsabile' }
  }
}

function decodificaEntita(testoHtml) {
  return testoHtml
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&')
}

function raccogli(valore, chiave, trovati = []) {
  if (Array.isArray(valore)) {
    for (const v of valore) raccogli(v, chiave, trovati)
  } else if (valore && typeof valore === 'object') {
    for (const [k, v] of Object.entries(valore)) {
      if (k === chiave && typeof v === 'string') trovati.push(v)
      raccogli(v, chiave, trovati)
    }
  }
  return trovati
}

const TIPI_VIETATI = new Set(['Event', 'Review', 'AggregateRating', 'Organization', 'FAQPage'])
const erroriJsonLd = []
for (const { percorso } of percorsi) {
  const html = htmlDi(percorso)
  if (!html) continue
  const { grafo, errore } = jsonLdDi(html)
  if (errore) {
    erroriJsonLd.push(`${percorso}: ${errore}`)
    continue
  }
  if (grafo['@context'] !== 'https://schema.org') erroriJsonLd.push(`${percorso}: @context assente`)
  const pagina = (grafo['@graph'] ?? []).find((n) => n['@type'] === 'WebPage')
  if (!pagina || pagina.url !== `${SITE_URL}${percorso}`) {
    erroriJsonLd.push(`${percorso}: WebPage.url non coerente con la canonical`)
  }
  for (const url of [...raccogli(grafo, '@id'), ...raccogli(grafo, 'url'), ...raccogli(grafo, 'item')]) {
    if (!url.startsWith(SITE_URL)) erroriJsonLd.push(`${percorso}: URL non assoluta ${url}`)
  }
  for (const tipo of raccogli(grafo, '@type')) {
    if (TIPI_VIETATI.has(tipo)) erroriJsonLd.push(`${percorso}: tipo vietato ${tipo}`)
  }
}
check('JSON-LD statico: un blocco valido per pagina, WebPage coerente con la canonical, URL assolute, nessun tipo vietato',
  erroriJsonLd.length === 0, erroriJsonLd.slice(0, 12).join('\n     '))

check('404: nessun blocco JSON-LD', Boolean(jsonLdDi(pagina404).errore))

const jsonLdFornole = jsonLdDi(htmlDi(percorsoAmbito('fornole-nera-montoro')))
check('ambiti solo_pdf: JSON-LD senza Pharmacie inventate',
  Boolean(jsonLdFornole.grafo) && !raccogli(jsonLdFornole.grafo, '@type').includes('Pharmacy'))

const erroriCoerenzaFarmacie = []
for (const { percorso, rotta } of percorsi) {
  if (rotta.tipo !== 'ambito' && rotta.tipo !== 'home' && rotta.tipo !== 'comune') continue
  const html = htmlDi(percorso)
  if (!html) continue
  const { grafo } = jsonLdDi(html)
  if (!grafo) continue
  const nodiGrafo = grafo['@graph'] ?? []
  const nelJsonLd = new Set(
    nodiGrafo.filter((n) => n['@type'] === 'Pharmacy').map((n) => n.name),
  )
  const visibili = new Set([...radice(html).matchAll(/<h4[^>]*>([\s\S]*?)<\/h4>/g)]
    .map((m) => decodificaEntita(m[1].replace(/<[^>]+>/g, '').trim())))
  const soloLd = [...nelJsonLd].filter((n) => !visibili.has(n))
  const soloVisibili = [...visibili].filter((n) => !nelJsonLd.has(n))
  if (soloLd.length > 0 || soloVisibili.length > 0) {
    erroriCoerenzaFarmacie.push(`${percorso}: solo JSON-LD [${soloLd}] solo visibili [${soloVisibili}]`)
  }
}
check('JSON-LD e contenuto visibile: le stesse farmacie in ogni pagina home e ambito, senza JavaScript',
  erroriCoerenzaFarmacie.length === 0, erroriCoerenzaFarmacie.slice(0, 8).join('\n     '))

function pagineHtml(directory) {
  return readdirSync(directory).flatMap((nome) => {
    const percorso = join(directory, nome)
    if (statSync(percorso).isDirectory()) return pagineHtml(percorso)
    return /\.html$/.test(nome) ? [percorso] : []
  })
}

const fileHtml = pagineHtml(DIST)
const linkRotti = []
for (const file of fileHtml) {
  for (const [, href] of readFileSync(file, 'utf8').matchAll(/href="([^"]+)"/g)) {
    if (!href.startsWith('/') || href.startsWith('//')) continue
    const pulito = href.split('?')[0].split('#')[0]
    const bersaglio = pulito.endsWith('/')
      ? join(DIST, pulito, 'index.html')
      : join(DIST, pulito)
    if (!existsSync(bersaglio)) linkRotti.push(`${file.replace(`${DIST}/`, '')} -> ${href}`)
  }
}
check(`link interni: tutti risolvono a file pubblicati (${fileHtml.length} pagine HTML)`,
  linkRotti.length === 0, linkRotti.slice(0, 10).join('\n     '))

check('pre-rendering: nessuna pagina contiene richieste a servizi esterni',
  fileHtml.every((file) => !/<script[^>]*src="http/.test(readFileSync(file, 'utf8'))))

if (falliti > 0) {
  console.error(`\n${falliti} controlli falliti.`)
  process.exit(1)
}
console.log('\nTutti i controlli di pre-rendering sono passati.')
