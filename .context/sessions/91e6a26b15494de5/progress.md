request: Completa il layer SEO/GEO di turnifarmacieumbria.it (pagine comune, archivi mensili, JSON-LD, sitemap con lastmod, llms.txt, pagina dati-e-fonti, IndexNow) correggendo i difetti dell'implementazione esistente nel PR #64 (branch kit/plan-0f790ce9).

STATO REALE DEL PR #64 (verificato):
- src/pagine/PaginaComune.jsx e PaginaArchivio.jsx sono CODICE MORTO: importano react-router-dom (NON e' una dipendenza del repo), violano le Rules of Hooks (useEffect dopo un return condizionale), e non sono referenziati da src/vista.jsx, src/percorsi.js, scripts/prerender.mjs né dalla sitemap.
- tests/pagine-comune.mjs e tests/archivio.mjs sono stati rimossi perche' importavano @testing-library/react (assente) e usavano JSX dentro .mjs.
- data/comuni-istat.json e' corretto (92 comuni ISTAT reali, 59 PG + 33 TR).
- scripts/controlla_fonti.mjs e data/fonti-checksum.json sono corretti (baseline null, --aggiorna-baseline, ::error/exit 1 su 404 o drift, tests/fonti.mjs con server HTTP locale).

ARCHITETTURA OBBLIGATORIA (repo reale, NON Next.js):
- React 18 SPA + Vite 5, NESSUN router esterno: le rotte sono funzioni pure in src/percorsi.js (rottaDaPercorso, percorsoRotta, titoloPagina) e il rendering SSR segue il pattern a props di src/pagine/PaginaProvincia.jsx via src/vista.jsx.
- Il pre-rendering e' scripts/prerender.mjs: array "rotte" -> renderRoute(dati) -> dist/<percorso>/index.html; genera anche sitemap.xml, robots.txt, dist/dati/v1/indice.json. MAI scrivere HTML generato in public/.
- Metadata in src/seo.js (title max 70), JSON-LD builder unico in src/jsonld.js.
- Test: node --test tests/*.mjs, NESSUNA nuova dipendenza (niente @testing-library, niente react-router, niente JSX nei file .mjs). I test di pagina si scrivono nel stile di tests/prerender.mjs che verifica l'HTML di dist dopo build.

LAVORO RICHIESTO:
1. Cablare le rotte /comune/[slug]/ per tutti i 92 comuni (lookup comune->ambito via data/comuni-istat.json + comuni serviti per ambito in data/indice.json) e /archivio/[zone-slug]/[yyyy-mm]/ in: src/percorsi.js, src/vista.jsx, src/seo.js, src/jsonld.js, scripts/prerender.mjs, sitemap con lastmod dalla data di build.
2. Riscrivere PaginaComune.jsx e PaginaArchivio.jsx senza react-router, pattern a props come PaginaProvincia.jsx, contenuto server-rendered: turni di oggi e domani della zona, calendario del mese, comuni della stessa rotazione, copertura temporale, link PDF, contenuto unico per comune (numero farmacie della zona, comuni serviti, sintesi "a [comune] il turno attivo oggi e'...").
3. JSON-LD: BreadcrumbList su comune e zona; Pharmacy con openingHoursSpecification derivato dal turno reale del giorno SOLO per turni single-day HH:MM-HH:MM strict; FAQPage 3-5 domande con risposte derivabili dai dati in pagina. ATTENZIONE: tests/prerender.mjs ha TIPI_VIETATI che attualmente vieta FAQPage: aggiornarlo per consentire FAQPage solo sulle pagine comune con risposte dai dati.
4. llms.txt alla radice, pagina /dati-e-fonti (metodo, fonti, precedenza del PDF ufficiale, documentazione indice JSON), link nel footer.
5. IndexNow: key file in public/, ping degli URL cambiati alla fine del build giornaliero (.github/workflows/pages.yml).
6. Test nel stile tests/prerender.mjs: ogni comune risolve una pagina con turni nel HTML raw, contenuto unico (no thin pages), JSON-LD valido per campione di pagine comune/zona/archivio, sitemap completa con lastmod.

REGOLE PER LA CARD: la sezione Scope DEVE essere un H2 ("## Scope", mai "# Scope") con percorsi file espliciti per riga, niente glob o directory. Codice in inglese, UI e test in italiano. Classi Tailwind solo con token del design system (surface, content, line, action, warning, danger): vietate gray-XXX, red-XXX, bg-white, hex.
