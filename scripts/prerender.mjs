import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderRoute } from './dist-ssr/entry-server.js'
import { SITE_URL, BASE_PATH } from './src/config.js'
import { rottaDaPercorso, percorsoRotta, percorsoAmbito, percorsoProvincia, INFORMATIVE } from './src/percorsi.js'
import { oggiISO } from './src/turni.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(__dirname, 'dist')
const INDICE = path.join(DIST, 'dati/v1/indice.json')
const SITEMAP = path.join(DIST, 'sitemap.xml')
const ROBOTS = path.join(DIST, 'robots.txt')
const LLMS = path.join(DIST, 'llms.txt')

function oggiARoma() {
  const ora = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' })
  return oggiISO(new Date(ora))
}

function leggiIndice() {
  try {
    return JSON.parse(fs.readFileSync(INDICE, 'utf8'))
  } catch (err) {
    console.error(`Errore lettura ${INDICE}:`, err)
    process.exit(1)
  }
}

function scriviFile(file, contenuto) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, contenuto)
  } catch (err) {
    console.error(`Errore scrittura ${file}:`, err)
    process.exit(1)
  }
}

function scriviHtml(file, html, jsonLd) {
  const script = jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''
  scriviFile(file, html.replace('</head>', `${script}</head>`))
}

function scriviSitemap(urls) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url.loc}</loc><lastmod>${url.lastmod}</lastmod></url>`).join('\n')}
</urlset>`
  scriviFile(SITEMAP, xml)
}

function scriviRobots() {
  scriviFile(ROBOTS, `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`)
}

function scriviLlms() {
  scriviFile(LLMS, `Nome sito: Farmacie di turno in Umbria
URL: ${SITE_URL}
Descrizione: Servizio di pubblica utilità che mostra i turni delle farmacie aperte in Umbria, con i dati estratti dai PDF ufficiali del sito Federfarma Umbria.
Fonti dati: ${SITE_URL}/fonti-e-metodo/
`)
}

function percorsoComune(comune) {
  return `/comune/${comune.slug}/`
}

function percorsoArchivio(ambito, dataISO) {
  return `/archivio/${ambito.id}/${dataISO.slice(0, 7)}/`
}

function generaPagine(indice) {
  const oggi = oggiARoma()
  const urls = []
  const comuni = indice.comuni || []
  const ambiti = indice.ambiti || []
  const lastmod = oggi

  // Home
  const home = renderRoute({ rotta: { tipo: 'home' }, indice, dataISO: oggi })
  scriviHtml(path.join(DIST, 'index.html'), home.html, home.jsonLd)
  urls.push({ loc: `${SITE_URL}/`, lastmod })

  // Comuni
  for (const comune of comuni) {
    const rotta = { tipo: 'comune', comuneId: comune.id }
    const percorso = percorsoComune(comune)
    const dati = { rotta, indice, comuneId: comune.id, dataISO: oggi }
    const { html, jsonLd } = renderRoute(dati)
    scriviHtml(path.join(DIST, percorso, 'index.html'), html, jsonLd)
    urls.push({ loc: `${SITE_URL}${percorso}`, lastmod })
  }

  // Province
  for (const provincia of indice.province || []) {
    const rotta = { tipo: 'provincia', provincia: provincia.sigla }
    const percorso = percorsoProvincia(provincia.sigla)
    const dati = { rotta, indice }
    const { html, jsonLd } = renderRoute(dati)
    scriviHtml(path.join(DIST, percorso, 'index.html'), html, jsonLd)
    urls.push({ loc: `${SITE_URL}${percorso}`, lastmod })
  }

  // Zone
  for (const ambito of ambiti) {
    const rotta = { tipo: 'ambito', ambitoId: ambito.id }
    const percorso = percorsoAmbito(ambito.id)
    const dati = { rotta, indice, ambitoId: ambito.id, dataISO: oggi }
    const { html, jsonLd } = renderRoute(dati)
    scriviHtml(path.join(DIST, percorso, 'index.html'), html, jsonLd)
    urls.push({ loc: `${SITE_URL}${percorso}`, lastmod })
  }

  // Informative
  for (const informativa of INFORMATIVE) {
    const rotta = { tipo: 'informativa', slug: informativa.slug }
    const percorso = percorsoRotta(rotta)
    const dati = { rotta, indice }
    const { html, jsonLd } = renderRoute(dati)
    scriviHtml(path.join(DIST, percorso, 'index.html'), html, jsonLd)
    urls.push({ loc: `${SITE_URL}${percorso}`, lastmod })
  }

  // Archivio
  const mesi = new Set()
  for (const ambito of ambiti) {
    for (const turno of indice.turni || []) {
      if (turno.ambito !== ambito.id) continue
      const mese = turno.inizio.slice(0, 7)
      if (mesi.has(mese)) continue
      mesi.add(mese)
      const rotta = { tipo: 'archivio', ambitoId: ambito.id, mese }
      const percorso = percorsoArchivio(ambito, turno.inizio)
      const dati = { rotta, indice, ambitoId: ambito.id, mese }
      const { html, jsonLd } = renderRoute(dati)
      scriviHtml(path.join(DIST, percorso, 'index.html'), html, jsonLd)
      urls.push({ loc: `${SITE_URL}${percorso}`, lastmod })
    }
  }

  // Pagina non trovata
  const nonTrovata = renderRoute({ rotta: { tipo: 'non_trovata' }, indice })
  scriviHtml(path.join(DIST, '404.html'), nonTrovata.html, nonTrovata.jsonLd)
  urls.push({ loc: `${SITE_URL}/404.html`, lastmod })

  scriviSitemap(urls)
  scriviRobots()
  scriviLlms()
}

function main() {
  const indice = leggiIndice()
  generaPagine(indice)
}

main()
