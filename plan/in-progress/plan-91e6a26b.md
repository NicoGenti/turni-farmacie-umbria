---
memory: 91e6a26b15494de5
created: 2027-01-01T09:55:42Z
---

## Goal
Completare il layer SEO/GEO di turnifarmacieumbria.it correggendo i difetti del PR #64 (branch kit/plan-0f790ce9): rotte `/comune/[slug]` per i 92 comuni ISTAT e `/archivio/[zone-slug]/[yyyy-mm]`, pagine SSR riscritte senza react-router, JSON-LD (BreadcrumbList, Pharmacy, FAQPage solo su comune), sitemap con lastmod, llms.txt, pagina `/dati-e-fonti`, IndexNow nel workflow di build — il tutto senza nuove dipendenze, con test in stile `tests/prerender.mjs`.

## Phase 1 — Rotte pure per /comune/[slug], /archivio/[zone]/[yyyy-mm], /dati-e-fonti (XS)
- Aggiungere in `src/percorsi.js` il parsing di `/comune/<slug>`: lookup dello slug in `data/comuni-istat.json` e mapping comune→ambito via `data/indice.json`; slug non valido → `null`. (XS)
- Aggiungere in `src/percorsi.js` il parsing di `/archivio/<zone-slug>/<yyyy-mm>`: zone-slug validato contro gli ambiti di `data/indice.json`, `yyyy-mm` formato valido e non futuro. (XS)
- Aggiungere la rotta statica `/dati-e-fonti` in `rottaDaPercorso`, `percorsoRotta`, `titoloPagina`. (XS)
- Test seam: funzioni pure — `tests/percorsi.mjs` verifica che ogni slug ISTAT risolva, slug ignoto → `null`, mese futuro → `null`. (XS)

## Phase 2 — Riscrittura delle pagine come componenti a props (S)
- Riscrivere `src/pagine/PaginaComune.jsx` come componente a props (pattern `src/pagine/PaginaProvincia.jsx`): niente react-router-dom, nessun hook dopo return condizionale; props: comune, ambito, turni, dati. (S)
- Riscrivere `src/pagine/PaginaArchivio.jsx` con la stessa struttura a props (zona, mese, turni archiviati). (S)
- Contenuto server-rendered: turni di oggi e domani della zona, calendario del mese, comuni della stessa rotazione, copertura temporale, link PDF, contenuto unico per comune (numero farmacie della zona, comuni serviti, sintesi "a [comune] il turno attivo oggi è…"). (S)
- Classi Tailwind solo con token del design system. Test seam: HTML SSR renderizzato via `src/vista.jsx` nel build di test.

## Phase 3 — Collegamento vista.jsx, seo.js, jsonld.js (S)
- Estendere `src/vista.jsx`: dispatch delle rotte comune/archivio/dati-e-fonti ai nuovi componenti a props. (XS)
- Estendere `src/seo.js`: title (max 70) e description per le nuove rotte. (XS)
- Estendere `src/jsonld.js`: BreadcrumbList su pagine comune e zona; `Pharmacy` con `openingHoursSpecification` derivato dal turno reale del giorno SOLO per turni single-day strict `HH:MM-HH:MM`; FAQPage con 3–5 domande le cui risposte sono derivabili dai dati in pagina, solo su pagine comune. (S)

## Phase 4 — Prerender, sitemap con lastmod, robots, llms.txt (S)
- Estendere l'array `rotte` in `scripts/prerender.mjs`: 92 comuni + archivi mensili + `/dati-e-fonti`, riutilizzando `renderRoute(dati)` → `dist/<percorso>/index.html`. (S)
- Generare `dist/sitemap.xml` con `<lastmod>` = data di build per ogni URL. (XS)
- Verificare `public/robots.txt` (riferimento sitemap, nessun blocco delle nuove rotte); mai scrivere HTML generato in `public/`. (XS)
- Creare `public/llms.txt` statico, servito alla radice del sito. (XS)

## Phase 5 — Pagina /dati-e-fonti e link nel footer (XS)
- Creare `src/pagine/PaginaDatiFonti.jsx`: metodo, fonti, precedenza del PDF ufficiale, documentazione dell'indice JSON (`dist/dati/v1/indice.json`). (XS)
- Aggiungere il link nel footer dal componente di layout renderizzato in `src/vista.jsx`. (XS)

## Phase 6 — IndexNow (XS)
- Aggiungere il key file `public/indexnow-key.txt` (la chiave IndexNow è pubblica per design, non è un segreto). (XS)
- Estendere `.github/workflows/pages.yml`: a fine build giornaliero, ping di `api.indexnow.org` con gli URL modificati (git diff); il fallimento del ping non deve bloccare il deploy. (XS)

## Phase 7 — Test in stile prerender e verifica completa (S)
- Aggiornare `TIPI_VIETATI` in `tests/prerender.mjs`: consentire FAQPage solo sulle pagine comune con risposte dai dati. (XS)
- Creare `tests/pagine-comune.mjs`: dopo build, ogni comune ha una pagina con i turni nell'HTML raw, contenuto unico (no thin pages), JSON-LD valido su un campione di pagine. (S)
- Creare `tests/archivio.mjs` e `tests/dati-fonti.mjs`: archivi mensili presenti, sitemap completa con lastmod, pagina dati-e-fonti renderizzata e linkata nel footer. (S)

## Success Criteria
- 92 pagine `dist/comune/<slug>/index.html` prerenderizzate, ognuna con turni nel HTML raw e contenuto unico per comune.
- Pagine `dist/archivio/<zone-slug>/<yyyy-mm>/index.html` per gli archivi mensili validi.
- JSON-LD valido: BreadcrumbList su comune e zona, Pharmacy con openingHoursSpecification solo per turni single-day strict, FAQPage solo su pagine comune.
- `dist/sitemap.xml` completa di tutte le nuove URL con `<lastmod>`; `llms.txt` servito alla radice; `/dati-e-fonti` presente e linkato nel footer.
- Workflow `pages.yml` con ping IndexNow degli URL cambiati a fine build.
- `node --test tests/*.mjs` verde dopo `npm run build`, con zero nuove dipendenze e nessun uso di react-router-dom.

## Scope
- src/percorsi.js
- src/vista.jsx
- src/seo.js
- src/jsonld.js
- src/pagine/PaginaComune.jsx
- src/pagine/PaginaArchivio.jsx
- src/pagine/PaginaDatiFonti.jsx
- scripts/prerender.mjs
- public/robots.txt
- public/sitemap.xml
- public/llms.txt
- public/indexnow-key.txt
- .github/workflows/pages.yml
- tests/prerender.mjs
- tests/percorsi.mjs
- tests/pagine-comune.mjs
- tests/archivio.mjs
- tests/dati-fonti.mjs

## Safety
- Nessuna nuova dipendenza: niente @testing-library, niente react-router, niente JSX nei file `.mjs`; test solo con `node --test tests/*.mjs`.
- Nessun hook dopo return condizionale nelle pagine; pattern a props come `PaginaProvincia.jsx`.
- Mai scrivere HTML generato in `public/`; la sitemap autoritativa è `dist/sitemap.xml` generata da `scripts/prerender.mjs` (se `public/sitemap.xml` statico esiste, non deve sovrascrivere quella generata).
- Classi Tailwind solo con token del design system (surface, content, line, action, warning, danger): vietate `gray-XXX`, `red-XXX`, `bg-white`, hex.
- Title max 70 caratteri in `src/seo.js`; `openingHoursSpecification` solo per turni single-day strict `HH:MM-HH:MM`.
- IndexNow: il key file è pubblico per specifica, ma nel repo non vanno inserite altre credenziali; ping solo degli URL cambiati e non bloccante per il deploy.
- Non toccare la semantica di `scripts/controlla_fonti.mjs` (`::error`/exit 1 su 404 o drift) e la baseline `data/fonti-checksum.json`.

## Inputs
- `.context/DESIGN-RULES.md` (quando presente) e relative regole per fase; `.context/decisions.md`, `.context/issues.md`, `plan/complete/` per le lezioni recuperate.
- `data/comuni-istat.json` (read-only): 92 comuni ISTAT reali, 59 PG + 33 TR.
- `data/indice.json` (read-only): ambiti e comuni serviti per zona, base per le rotte.
- `data/fonti-checksum.json` (read-only) + `scripts/controlla_fonti.mjs` + `tests/fonti.mjs` (validi, non modificare).
- `src/pagine/PaginaProvincia.jsx` (read-only): pattern di riferimento per SSR a props.
- `tests/prerender.mjs`: stile dei test di pagina (HTML di dist dopo build) e `TIPI_VIETATI` da aggiornare.
- `package.json` (read-only): React 18 + Vite 5, confermata assenza di react-router-dom.
- `tailwind.config.js` (read-only): verifica dei token del design system prima di usarli.

## Outputs
- `dist/comune/<slug>/index.html` × 92 e `dist/archivio/<zone-slug>/<yyyy-mm>/index.html` generati da `scripts/prerender.mjs`.
- `dist/sitemap.xml` con `<lastmod>` per tutte le URL; `dist/robots.txt`; `dist/dati/v1/indice.json` (pattern esistente).
- `public/llms.txt` e `public/indexnow-key.txt` serviti alla radice.
- `dist/dati-e-fonti/index.html` con link nel footer di tutte le pagine.
- `.github/workflows/pages.yml` con step IndexNow post-build.
- Test: `tests/percorsi.mjs`, `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/dati-fonti.mjs`, `tests/prerender.mjs` aggiornato.

## Test Plan
- Seam principale: HTML raw di `dist/` dopo `npm run build` + `node --test tests/*.mjs` (stile `tests/prerender.mjs`, nessuna libreria esterna).
- Fase 1: `tests/percorsi.mjs` — funzioni pure `rottaDaPercorso`/`percorsoRotta`/`titoloPagina` (92 slug validi, slug/mese invalidi → null).
- Fase 2–3: render SSR via `src/vista.jsx` — ogni comune produce turni nell'HTML, contenuto unico, JSON-LD valido a campione (comune/zona/archivio); FAQPage presente solo su pagine comune.
- Fase 4: `dist/sitemap.xml` completa con `<lastmod>`; `llms.txt` e robots serviti; archivi mensili presenti in dist.
- Fase 5: pagina `/dati-e-fonti` renderizzata e link presente nel footer dell'HTML.
- Fase 7: `tests/pagine-comune.mjs` (thin-page check su tutti i comuni), `tests/archivio.mjs`, `tests/dati-fonti.mjs`, `TIPI_VIETATI` in `tests/prerender.mjs` aggiornato per FAQPage.

## Verification
- Eseguire `npm run build` (prerender) e `node --test tests/*.mjs`: tutto verde, zero dipendenze aggiunte in `package.json`.
- Controllare su `dist/`: 92 pagine comune con turni nell'HTML raw, archivi mensili, sitemap con lastmod, JSON-LD valido (`JSON.parse` su ogni script `application/ld+json` di un campione).
- Verificare che FAQPage compaia solo nelle pagine comune e che `tests/prerender.mjs` non segnali tipi vietati.
- Verificare `public/llms.txt`, `public/indexnow-key.txt` copiati in dist e step IndexNow in `.github/workflows/pages.yml`.
- Confermare assenza di `react-router-dom` e di hook dopo return condizionale nei file delle pagine.

## Edge Cases
- Slug comune non presente in `data/comuni-istat.json` → rotta non risolta (404), mai pagina thin.
- Mese archivio futuro o formato errato → escluso da rotte e sitemap.
- Giorni senza turno single-day strict → nessun `openingHoursSpecification` in JSON-LD.
- Ping IndexNow fallito → warning nel workflow, deploy non bloccato.
- Fusi orari: "oggi/domani" calcolati in Europe/Rome, non UTC.
