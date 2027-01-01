// Pre-rendering delle pagine statiche (issue #55): dopo la build client e SSR
// genera un HTML per ogni URL canonica, con contenuto, canonical e i dati
// iniziali usati dall'idratazione del browser.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  INFORMATIVE, PROVINCE,
  percorsoAmbito, percorsoInformativa, percorsoProvincia, percorsoComune, percorsoArchivio, percorsoDatiFonti,
} from '../src/percorsi.js'

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(RADICE, 'dist')
const BUNDLE_SSR = join(RADICE, 'dist-ssr', 'entry-server.js')

function oggiARoma() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}

function dataDiBuild() {
  const forzata = process.env.PRERENDER_DATA
  if (!forzata) return oggiARoma()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(forzata)) {
    throw new Error(`PRERENDER_DATA non valida: ${forzata}`)
  }
  return forzata
}

function leggiJson(percorso) {
  return JSON.parse(readFileSync(join(RADICE, percorso), 'utf8'))
}

function escapeHtml(testo) {
  return testo
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const MARCATORI_MODELLO = ['<div id="root"></div>', '</head>', '</body>']
const MODELLO_DESCRIPTION = /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/

function verificaModello(modello) {
  for (const marcatore of MARCATORI_MODELLO) {
    if (!modello.includes(marcatore)) {
      throw new Error(`Template della build cambiato: ${marcatore} non trovato in dist/index.html`)
    }
  }
  if (!/<title>[\s\S]*?<\/title>/.test(modello)) {
    throw new Error('Template della build cambiato: <title> non trovato in dist/index.html')
  }
  if (!MODELLO_DESCRIPTION.test(modello)) {
    throw new Error('Template della build cambiato: meta description non trovata in dist/index.html')
  }
}

function componiPagina(modello, { html, metadata, jsonLd, dati }) {
  const { titolo, descrizione, canonico, openGraph } = metadata
  const json = JSON.stringify(dati).replace(/</g, '\\u003c')
  const tagOpenGraph = Object.entries(openGraph)
    .filter(([, valore]) => valore !== null)
    .map(([proprieta, valore]) => `<meta property="${proprieta}" content="${escapeHtml(valore)}">`)
  const jsonLdTag = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`
    : null
  const tagHead = [
    canonico ? `<link rel="canonical" href="${canonico}">` : null,
    ...tagOpenGraph,
    jsonLdTag,
  ].filter(Boolean).join('\n    ')
  const description = `<meta name="description" content="${escapeHtml(descrizione)}" />`
  const pagina = modello
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(titolo)}</title>`)
    .replace(MODELLO_DESCRIPTION, description)
    .replace('</head>', `${tagHead ? `${tagHead}\n    ` : ''}</head>`)
    .replace('<div id="root"></div>', `<div id="root">${html}</div>`)
    .replace('</body>', `<script id="dati-iniziali" type="application/json">${json}</script>\n  </body>`)
  const openGraphPresente = Object.entries(openGraph).every(([proprieta, valore]) => valore === null
    || pagina.includes(`<meta property="${proprieta}" content="${escapeHtml(valore)}">`))
  if (!pagina.includes(html) || !pagina.includes('id="dati-iniziali"')
    || !pagina.includes(description) || !openGraphPresente
    || (jsonLdTag && !pagina.includes(jsonLdTag))
    || (canonico && !pagina.includes(`href="${canonico}"`))) {
    throw new Error(`Iniezione incompleta per ${canonico ?? '404.html'}: struttura del template inattesa`)
  }
  return pagina
}

const indice = leggiJson('data/indice.json')
const comuniIstat = leggiJson('data/comuni-istat.json')
const dataISO = dataDiBuild()
const modello = readFileSync(join(DIST, 'index.html'), 'utf8')
verificaModello(modello)
const { renderRoute, SITE_URL, BASE_PATH } = await import(pathToFileURL(BUNDLE_SSR).href)

if (BASE_PATH !== '/') {
  throw new Error(`BASE_PATH deve essere "/" per le URL pulite pre-renderizzate: ricevuto ${BASE_PATH}`)
}

const chunkPerAmbito = new Map()
function turniDi(ambitoId) {
  if (!chunkPerAmbito.has(ambitoId)) {
    const ambito = indice.ambiti.find((a) => a.id === ambitoId)
    chunkPerAmbito.set(ambitoId, ambito.chunk.flatMap((nome) => leggiJson(`data/ambiti/${nome}.json`)))
  }
  return chunkPerAmbito.get(ambitoId)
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

const rotte = [
  { rotta: { tipo: 'home' }, percorso: '/', ambitoId: indice.ambiti[0].id },
  ...PROVINCE.map((provincia) => {
    const percorso = percorsoProvincia(provincia.sigla)
    if (!percorso) throw new Error(`Provincia senza percorso: ${provincia.sigla}`)
    return { rotta: { tipo: 'provincia', provincia: provincia.sigla }, percorso }
  }),
  ...indice.ambiti.map((ambito) => ({
    rotta: { tipo: 'ambito', ambitoId: ambito.id },
    percorso: percorsoAmbito(ambito.id),
    ambitoId: ambito.id,
  })),
  ...comuniIstat.map((comune) => ({
    rotta: { tipo: 'comune', slug: comune.slug, ambitoId: comune.ambitoId },
    percorso: percorsoComune(comune.slug),
    ambitoId: comune.ambitoId,
  })),
  ...indice.ambiti.flatMap(ambito =>
    archiviMensili(ambito.id).map(({ yyyyMm }) => ({
      rotta: { tipo: 'archivio', zoneSlug: ambito.slug, yyyyMm, ambitoId: ambito.id },
      percorso: percorsoArchivio(ambito.slug, yyyyMm),
      ambitoId: ambito.id,
    }))
  ),
  ...INFORMATIVE.map((informativa) => ({
    rotta: { tipo: 'informativa', slug: informativa.slug },
    percorso: percorsoInformativa(informativa.slug),
  })),
  { rotta: { tipo: 'dati-fonti' }, percorso: percorsoDatiFonti() },
]

let scritti = 0
let byteTotali = 0
for (const { rotta, percorso, ambitoId } of rotte) {
  const dati = { rotta, indice }
  if (ambitoId) {
    dati.ambitoId = ambitoId
    dati.dataISO = dataISO
    dati.chunk = turniDi(ambitoId)
  }
  if (rotta.tipo === 'comune') {
    dati.comune = comuniIstat.find(c => c.slug === rotta.slug)
    dati.ambito = indice.ambiti.find(a => a.id === rotta.ambitoId)
  }
  if (rotta.tipo === 'archivio') {
    dati.zona = indice.ambiti.find(a => a.id === rotta.ambitoId)
    dati.mese = rotta.yyyyMm
  }
  const { html, jsonLd, ...metadata } = renderRoute(dati)
  const contenuto = componiPagina(modello, { html, metadata, jsonLd, dati })
  const file = join(DIST, percorso, 'index.html')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, contenuto)
  scritti += 1
  byteTotali += Buffer.byteLength(contenuto)
}

const datiNonTrovata = { rotta: { tipo: 'non_trovata' }, indice }
const { html: htmlNonTrovata, jsonLd: jsonLdNonTrovata, ...metadataNonTrovata } = renderRoute(datiNonTrovata)
writeFileSync(
  join(DIST, '404.html'),
  componiPagina(modello, {
    html: htmlNonTrovata, metadata: metadataNonTrovata, jsonLd: jsonLdNonTrovata, dati: datiNonTrovata,
  }).replace('</head>', '  <meta name="robots" content="noindex">\n  </head>'),
)
writeFileSync(
  join(DIST, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
)
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...rotte.map(({ percorso }) => `  <url><loc>${escapeHtml(`${SITE_URL}${percorso}`)}</loc><lastmod>${dataISO}</lastmod></url>`),
  '</urlset>',
].join('\n')
writeFileSync(join(DIST, 'sitemap.xml'), `${sitemap}\n`)

const indicePubblico = {
  meta: indice.meta,
  versione: 'v1',
  nota: 'Questo indice descrive le zone e le fonti ufficiali del dataset. I turni strutturati non sono pubblicati come file scaricabili: sono consultabili nelle pagine del sito (es. /turni/foligno/) e nei PDF ufficiali Federfarma Umbria elencati in fonti.',
  ambiti: indice.ambiti.map(({ chunk, ...ambito }) => ambito),
}
const dirDatiPubblici = join(DIST, 'dati', 'v1')
mkdirSync(dirDatiPubblici, { recursive: true })
writeFileSync(
  join(dirDatiPubblici, 'indice.json'),
  `${JSON.stringify(indicePubblico, null, 2)}\n`,
)

writeFileSync(
  join(DIST, 'llms.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
)

console.log(`Pre-rendering: ${scritti} pagine + 404.html (${Math.round(byteTotali / 1024)} KB) con dati al ${dataISO}`)
