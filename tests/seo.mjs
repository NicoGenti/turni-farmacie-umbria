import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  INFORMATIVE, PROVINCE,
  percorsoAmbito, percorsoInformativa, percorsoProvincia, percorsoComune, percorsoArchivio,
  percorsoDatiFonti, slugAmbito, titoloPagina,
} from '../src/percorsi.js'
import { mesiArchivio } from '../src/turni.js'
import { CONTENUTI } from '../src/contenuti.js'
import { SITE_URL } from '../src/config.js'
import indice from '../data/indice.json' with { type: 'json' }
import comuniIstat from '../data/comuni-istat.json' with { type: 'json' }

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(RADICE, 'dist')
let falliti = 0

function check(nome, cond, dettaglio = '') {
  console.log((cond ? 'OK  ' : 'FAIL') + ' ' + nome)
  if (!cond) {
    falliti++
    if (dettaglio) console.log(`     ${dettaglio}`)
  }
}

function decodifica(valore) {
  return valore
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function htmlDi(percorso) {
  const file = join(DIST, percorso, 'index.html')
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}

function tagMeta(html, attributo, nome) {
  return (html.match(/<meta\b[^>]*>/g) ?? [])
    .filter((tag) => tag.includes(`${attributo}="${nome}"`))
}

function contenuto(tag) {
  return decodifica(tag.match(/\bcontent="([^"]*)"/)?.[1] ?? '')
}

function tagCanonical(html) {
  return (html.match(/<link\b[^>]*>/g) ?? [])
    .filter((tag) => tag.includes('rel="canonical"'))
}

function href(tag) {
  return decodifica(tag.match(/\bhref="([^"]*)"/)?.[1] ?? '')
}

function chunkDi(ambitoId) {
  const ambito = indice.ambiti.find((a) => a.id === ambitoId)
  return ambito.chunk.flatMap((nome) =>
    JSON.parse(readFileSync(join(RADICE, 'data', 'ambiti', `${nome}.json`), 'utf8')))
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('Build assente: eseguire prima `npm run build`.')
  process.exit(1)
}

const rotte = [
  { percorso: '/', rotta: { tipo: 'home' }, entita: 'Umbria' },
  ...PROVINCE.map((provincia) => ({
    percorso: percorsoProvincia(provincia.sigla),
    rotta: { tipo: 'provincia', provincia: provincia.sigla },
    entita: provincia.nome,
  })),
  ...indice.ambiti.map((ambito) => ({
    percorso: percorsoAmbito(ambito.id),
    rotta: { tipo: 'ambito', ambitoId: ambito.id },
    entita: ambito.nome,
  })),
  ...comuniIstat.map((comune) => ({
    percorso: percorsoComune(comune.slug),
    rotta: { tipo: 'comune', slug: comune.slug, ambitoId: comune.ambitoId },
    entita: comune.nome,
    comune,
  })),
  ...indice.ambiti.flatMap((ambito) =>
    mesiArchivio(chunkDi(ambito.id)).map((yyyyMm) => ({
      percorso: percorsoArchivio(slugAmbito(ambito.id), yyyyMm),
      rotta: { tipo: 'archivio', zoneSlug: slugAmbito(ambito.id), yyyyMm, ambitoId: ambito.id },
      entita: ambito.nome,
    }))),
  ...INFORMATIVE.map((informativa) => ({
    percorso: percorsoInformativa(informativa.slug),
    rotta: { tipo: 'informativa', slug: informativa.slug },
    entita: CONTENUTI[informativa.slug].sommario,
  })),
  { percorso: percorsoDatiFonti(), rotta: { tipo: 'dati-fonti' }, entita: 'fonti ufficiali' },
]

const erroriDescription = []
const erroriComuni = []
const erroriSoloPdf = []
const descrizioni = new Map()
for (const { percorso, rotta, entita, comune } of rotte) {
  const html = htmlDi(percorso)
  if (!html) {
    erroriDescription.push(`${percorso}: HTML assente`)
    continue
  }
  const tag = tagMeta(html, 'name', 'description')
  if (tag.length !== 1) {
    erroriDescription.push(`${percorso}: ${tag.length} meta description`)
    continue
  }
  const descrizione = contenuto(tag[0])
  const attesa = rotta.tipo === 'informativa' ? entita : null
  if (rotta.tipo === 'comune') {
    // requisito: 120-155 caratteri, con "oggi", nome del comune e provincia
    if (descrizione.length < 120 || descrizione.length > 155) {
      erroriComuni.push(`${percorso}: lunghezza ${descrizione.length}: ${descrizione}`)
    }
    if (!descrizione.includes('oggi') || !descrizione.includes(comune.nome)
      || !descrizione.includes(`(${comune.provincia})`)) {
      erroriComuni.push(`${percorso}: description non specifica: ${descrizione}`)
    }
  } else if (descrizione.length < 40 || descrizione.length > 320) {
    erroriDescription.push(`${percorso}: lunghezza ${descrizione.length}`)
  }
  if (attesa ? descrizione !== attesa : !descrizione.includes(entita)) {
    erroriDescription.push(`${percorso}: description non specifica: ${descrizione}`)
  }
  if (rotta.tipo === 'ambito') {
    const ambito = indice.ambiti.find((a) => a.id === rotta.ambitoId)
    if (ambito.stato === 'solo_pdf'
      && (descrizione.includes('orari') || descrizione.includes('calendario') || !descrizione.includes('PDF'))) {
      erroriSoloPdf.push(`${percorso}: ${descrizione}`)
    }
  }
  if (descrizioni.has(descrizione)) {
    erroriDescription.push(`${percorso}: duplicata con ${descrizioni.get(descrizione)}`)
  }
  descrizioni.set(descrizione, percorso)
}
check(`meta description specifiche, univoche e leggibili per tutte le ${rotte.length} pagine`,
  erroriDescription.length === 0, erroriDescription.slice(0, 12).join('\n     '))
check('pagine comune: description 120-155 caratteri con oggi, nome e provincia',
  erroriComuni.length === 0, erroriComuni.slice(0, 12).join('\n     '))
check('ambiti solo_pdf: la description non promette orari o calendari non disponibili',
  erroriSoloPdf.length === 0, erroriSoloPdf.join('\n     '))

const erroriOpenGraph = []
for (const { percorso, rotta } of rotte) {
  const html = htmlDi(percorso)
  if (!html) continue
  const titolo = decodifica(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '')
  const descrizione = contenuto(tagMeta(html, 'name', 'description')[0] ?? '')
  const canonical = href(tagCanonical(html)[0] ?? '')
  const attesi = {
    'og:title': titolo,
    'og:description': descrizione,
    'og:url': `${SITE_URL}${percorso}`,
    'og:type': 'website',
    'og:locale': 'it_IT',
    'og:site_name': 'Farmacie di turno in Umbria',
    'og:image': `${SITE_URL}/icon-512.png`,
    'og:image:width': '512',
    'og:image:height': '512',
    'og:image:alt': titolo,
  }
  for (const [proprieta, valore] of Object.entries(attesi)) {
    const tag = tagMeta(html, 'property', proprieta)
    if (tag.length !== 1 || contenuto(tag[0]) !== valore) {
      erroriOpenGraph.push(`${percorso}: ${proprieta} atteso «${valore}», trovato ${tag.length}`)
    }
  }
  if (titolo !== titoloPagina(rotta, indice)) {
    erroriOpenGraph.push(`${percorso}: title non coerente con la rotta`)
  }
  if (canonical !== `${SITE_URL}${percorso}`) {
    erroriOpenGraph.push(`${percorso}: canonical non coerente: ${canonical}`)
  }
}
check('Open Graph completo e coerente con title, description e canonical',
  erroriOpenGraph.length === 0, erroriOpenGraph.slice(0, 12).join('\n     '))

const titoliLunghi = rotte
  .map(({ percorso, rotta }) => [percorso, titoloPagina(rotta, indice)])
  .filter(([, titolo]) => titolo.length > 70)
check('title di massimo 70 caratteri per tutte le pagine',
  titoliLunghi.length === 0, titoliLunghi.map(([percorso, titolo]) => `${percorso}: ${titolo.length}`).join('\n     '))

const fileRobots = join(DIST, 'robots.txt')
const robots = existsSync(fileRobots) ? readFileSync(fileRobots, 'utf8') : null
check('robots.txt pubblicato alla radice, crawl consentito e sitemap dichiarata',
  robots === `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
  robots ?? 'file assente')

const fileSitemap = join(DIST, 'sitemap.xml')
const sitemap = existsSync(fileSitemap) ? readFileSync(fileSitemap, 'utf8') : null
const urlSitemap = sitemap
  ? [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) => decodifica(match[1]))
  : []
const lastmod = sitemap
  ? [...sitemap.matchAll(/<lastmod>([\s\S]*?)<\/lastmod>/g)].map((match) => match[1])
  : []
const urlAttese = rotte.map(({ percorso }) => `${SITE_URL}${percorso}`)
check(`sitemap XML con tutte le ${urlAttese.length} URL canoniche, senza query o duplicati, e lastmod della build`,
  Boolean(sitemap?.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
    && sitemap.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    && urlSitemap.length === urlAttese.length
    && new Set(urlSitemap).size === urlAttese.length
    && urlAttese.every((url) => urlSitemap.includes(url))
    && urlSitemap.every((url) => new URL(url).origin === SITE_URL && new URL(url).search === '')
    && lastmod.length === urlSitemap.length
    && lastmod.every((data) => /^\d{4}-\d{2}-\d{2}$/.test(data)),
  sitemap ?? 'file assente')

const erroriDeepLink = []
for (const { percorso, rotta } of rotte) {
  const url = `${SITE_URL}${percorso}`
  if (!urlSitemap.includes(url)) {
    erroriDeepLink.push(`${percorso}: URL assente dalla sitemap`)
    continue
  }
  const html = htmlDi(percorso)
  if (!html) {
    erroriDeepLink.push(`${percorso}: deep link senza HTML pubblicato`)
    continue
  }
  const canonical = tagCanonical(html)
  const h1 = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) ?? []
  const root = html.match(/<div id="root">([\s\S]*)<\/div>\s*<script id="dati-iniziali"/)?.[1] ?? ''
  const testoIniziale = decodifica(root.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
  const robotsPagina = tagMeta(html, 'name', 'robots').map(contenuto).join(' ')
  // il title delle pagine comune può portare il suffisso del sito: l'H1 no
  const titoloAtteso = titoloPagina(rotta, indice).replace(' | Turni Farmacie Umbria', '')
  if (canonical.length !== 1 || href(canonical[0]) !== url) {
    erroriDeepLink.push(`${percorso}: canonical assente o diverso dalla URL in sitemap`)
  }
  if (robotsPagina.includes('noindex')) erroriDeepLink.push(`${percorso}: noindex in sitemap`)
  if (h1.length !== 1 || !testoIniziale.includes(titoloAtteso)) {
    erroriDeepLink.push(`${percorso}: H1 o contenuto iniziale assente (atteso «${titoloAtteso}»)`)
  }
}
check('deep link della sitemap: HTML pubblicato, canonical coerente, indicizzabile e contenuto senza JavaScript',
  erroriDeepLink.length === 0, erroriDeepLink.slice(0, 12).join('\n     '))

if (falliti > 0) {
  console.error(`\n${falliti} controlli SEO falliti.`)
  process.exit(1)
}
console.log('\nTutti i controlli SEO sono passati.')
