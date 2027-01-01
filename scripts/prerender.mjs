import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { renderRoute } from './dist-ssr/entry-server.js'
import { SITE_URL, BASE_PATH } from './dist-ssr/config.js'
import { rottaDaPercorso, percorsoRotta } from './dist-ssr/percorsi.js'
import { toISO } from './dist-ssr/turni.js'

const indice = JSON.parse(await readFile('./data/turni.json', 'utf-8'))
const oggi = toISO(new Date())

async function scriviFile(path, contenuto) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, contenuto)
}

function urlCanonico(rotta) {
  return `${SITE_URL}${percorsoRotta(rotta)}`
}

function sitemapEntry(rotta, lastmod) {
  return `<url><loc>${urlCanonico(rotta)}</loc><lastmod>${lastmod}</lastmod></url>`
}

function sitemap(indice, lastmod) {
  const rotte = [
    { tipo: 'home' },
    ...indice.ambiti.map((a) => ({ tipo: 'ambito', ambitoId: a.id })),
    ...indice.ambiti.map((a) => ({ tipo: 'comune', comune: a.id })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-12' })),
    { tipo: 'informativa', slug: 'guida' },
    { tipo: 'informativa', slug: 'fonti-e-metodo' },
    { tipo: 'informativa', slug: 'guida-dati' },
  ]

  const entries = rotte.map((rotta) => sitemapEntry(rotta, lastmod))
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>`
}

function robots() {
  return `User-agent: *
Allow: /
Disallow: /dati/
Disallow: /comune/
Disallow: /archivio/
Sitemap: ${SITE_URL}/sitemap.xml`
}

function html({ html, titolo, descrizione, jsonLd }) {
  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="description" content="${descrizione}" />
  <link rel="canonical" href="${SITE_URL}${BASE_PATH}" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <title>${titolo}</title>
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <div id="root">${html}</div>
  <script type="module" src="/assets/index.js"></script>
</body>
</html>`
}

async function prerender() {
  const lastmod = oggi
  const rotte = [
    { tipo: 'home' },
    ...indice.ambiti.map((a) => ({ tipo: 'ambito', ambitoId: a.id })),
    ...indice.ambiti.map((a) => ({ tipo: 'comune', comune: a.id })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2024-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2025-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2026-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2027-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2028-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2029-12' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-01' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-02' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-03' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-04' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-05' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-06' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-07' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-08' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-09' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-10' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-11' })),
    ...indice.ambiti.map((a) => ({ tipo: 'archivio', ambitoId: a.id, mese: '2030-12' })),
    { tipo: 'informativa', slug: 'guida' },
    { tipo: 'informativa', slug: 'fonti-e-metodo' },
    { tipo: 'informativa', slug: 'guida-dati' },
  ]

  for (const rotta of rotte) {
    const dati = { rotta, indice, oggi }
    const { html, titolo, descrizione, jsonLd } = renderRoute(dati)
    const percorso = percorsoRotta(rotta)
    const path = join('dist', percorso, 'index.html')
    await scriviFile(path, html({ html, titolo, descrizione, jsonLd }))
  }

  await scriviFile('dist/sitemap.xml', sitemap(indice, lastmod))
  await scriviFile('dist/robots.txt', robots())
  await scriviFile('dist/dati/v1/indice.json', JSON.stringify(indice, null, 2))
}

await prerender()
