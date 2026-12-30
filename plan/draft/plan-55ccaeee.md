---
memory: 55ccaeee52704620
created: 2026-12-30T13:28:28Z
---

## Goal

Implementare il piano di miglioramento SEO del sito prerenderizzato (issue #55), senza cambiare stack né aggiungere dipendenze, in cinque fasi ordinate e singolarmente verificabili.

### Phase 1 — Controllo post-deploy in CI e limite 2 MB in tests/seo.mjs
- Aggiungere in `.github/workflows/pages.yml` un job/step post-deploy che verifichi con retry limitati: HTTPS, redirect, status 200, canonical, robots, sitemap per home, `/turni/gubbio/` e una pagina `solo_pdf`.
- Aggiungere in `tests/seo.mjs` un limite di 2 MB per l'HTML con verifica che contenuto critico e JSON-LD siano presenti entro i primi 2 MB.
- Dimensione: S (1–2h). Tracer bullet: una volta landed, `npm run test:seo` impone il limite e il workflow mostra il controllo post-deploy verde su un deploy reale.

### Phase 2 — Allineamento title/description/H1/intro alla query "farmacie aperte a Gubbio"
- In `src/lib/seo.js`: title "Farmacie di turno a Gubbio: aperte oggi" solo per zone strutturate; H1 "Farmacie di turno a Gubbio"; metadata date-aware (passare `dataISO`, "oggi" solo se la data mostrata è oggi); nomi brevi per zone multi-comune senza troncare parole.
- In `src/pages/Turni/Gubbio.jsx` e `src/pages/Turni/only_pdf.jsx`: nessuna promessa di apertura per pagine solo_pdf, reperibilità o giorni senza turni.
- Intro visibile in `src/components/Results.jsx` coerente con title/description.
- Dimensione: S. Tracer bullet: le 42 pagine hanno title univoci ≤70 caratteri, un solo H1, description univoche e specifiche, dimostrabile via `npm run test:seo`.

### Phase 3 — Correzione JSON-LD
- In `src/lib/jsonld.js`: negli `ItemList` usare `item` invece di `url` nei `ListItem`; usare `specialOpeningHoursSpecification` per gli orari eccezionali dei turni invece di `openingHoursSpecification`; non strutturare turni notturni ambigui né orari in testo libero.
- Aggiornare `tests/jsonld.mjs` di conseguenza.
- Dimensione: S. Tracer bullet: `npm test` (suite jsonld) verde con gli schemi corretti.

### Phase 4 — Breadcrumb visibili coerenti con BreadcrumbList JSON-LD
- Aggiungere breadcrumb visibili (Home > Provincia > Zona) tramite componente condiviso (estendere/creare `src/components/Breadcrumb.jsx`, usato da `src/pages/Province.jsx`, `src/pages/Zones.jsx`, `src/pages/Turni/Gubbio.jsx`), coerente con il `BreadcrumbList` generato in `src/lib/breadcrumb.js`/`src/lib/jsonld.js`; in alternativa rimuovere il markup JSON-LD se l'interfaccia non viene modificata.
- Test di coerenza markup/visibile.
- Dimensione: XS–S. Tracer bullet: test che confronta breadcrumb visibile e JSON-LD passa in `npm test`.

### Phase 5 — Home prerenderizzata senza ambito predefinito
- In `src/pages/Home.jsx`: prerenderizzare la home senza ambito predefinito — nessun chunk, nessuna Pharmacy di Assisi nell'HTML statico e nel JSON-LD — mantenendo ricerca, province, elenco delle 36 zone e comportamento interattivo dopo idratazione.
- Aggiornare `tests/prerender.mjs`.
- Dimensione: S. Tracer bullet: `npm run test:prerender` verde e `npm run test:smoke` verde.

## Success Criteria
- `npm test`, `npm run test:prerender`, `npm run test:seo`, `npm run test:smoke` verdi.
- Controllo post-deploy in `.github/workflows/pages.yml` verde su deploy reale.
- Title univoci ≤70 caratteri, un solo H1 per pagina, description univoche e specifiche per tutte le 42 pagine.

## Scope
- File primari: `.github/workflows/pages.yml`, `tests/seo.mjs`, `tests/jsonld.mjs`, `tests/prerender.mjs`, `src/lib/seo.js`, `src/lib/jsonld.js`, `src/lib/breadcrumb.js` (se presente), `src/components/Results.jsx`, `src/components/Breadcrumb.jsx` (nuovo o esistente), `src/pages/Home.jsx`, `src/pages/Province.jsx`, `src/pages/Zones.jsx`, `src/pages/Turni/Gubbio.jsx`, `src/pages/Turni/only_pdf.jsx`, `src/data/zones.json`, `src/data/provinces.json`, `public/robots.txt`, `public/sitemap.xml`, `package.json` (solo se script esistenti necessitano wiring, nessuna nuova dipendenza).
- Nessuna modifica allo stack, nessuna nuova dipendenza, nessuna modifica a `developer-fixer`.
- Out of scope: ottimizzazioni runtime, CI secrets, Docker/hosting, pipeline asset, integrazioni terze oltre l'ambito SEO.

### Structural Impact
- Moduli primari: pipeline di prerender/SEO (`src/lib/seo.js`, `src/lib/jsonld.js`, `src/lib/breadcrumb.js`), componenti pagina (`src/pages/*`, `src/components/Results.jsx`, `src/components/Breadcrumb.jsx`), test (`tests/*.mjs`), CI (`.github/workflows/pages.yml`).
- Callers/dependents: `src/pages/Turni/Gubbio.jsx` e `only_pdf.jsx` consumano `seo.js`/`jsonld.js`; `Home.jsx` consuma l'elenco zone da `src/data/zones.json` e il prerender test ne verifica l'assenza di scope predefinito; le pagine Provincia/Zona consumano il breadcrumb condiviso.
- Superficie di test: `tests/seo.mjs`, `tests/jsonld.mjs`, `tests/prerender.mjs`, `npm test`, `npm run test:smoke`, controllo post-deploy nel workflow.
- Ordine delle fasi: 1→5 come da task; le fasi 2–4 condividono `seo.js`/`jsonld.js` ma restano verificabili indipendentemente; la fase 5 tocca solo Home e il suo test, minimizzando churn cross-module.

## Safety
- Nessuna nuova dipendenza; nessun cambio di stack; modifiche solo ai file elencati.
- Il controllo post-deploy usa retry limitati per evitare flakiness di rete.
- Nessuna promessa di apertura nei contenuti per pagine solo_pdf/reperibilità/giorni senza turni (rischio di claim ingannevoli).
- Non strutturare dati ambigui (turni notturni, orari in testo libero) nei JSON-LD.
- Rollback: ogni fase è un commit indipendente; rollback di una fase non invalida le altre.

## Inputs
- Findings di esplorazione medium-depth (file elencati sopra).
- Task spec con i cinque interventi in ordine e i criteri di accettazione.
- Script esistenti in `package.json`: `npm test`, `npm run test:prerender`, `npm run test:seo`, `npm run test:smoke`.
- Dati: `src/data/zones.json` (36 zone), `src/data/provinces.json`.
- `.context/DESIGN-RULES.md` (se presente) — da consultare prima di scrivere; regole toccate: nessuna nuova dipendenza, rispetto dei test existentes, coerenza SEO markup/visibile.
- Lezioni recallate: `.context/decisions.md`, `.context/issues.md`, `plan/complete/` (issue #55 già completata come riferimento).

## Outputs
- `.github/workflows/pages.yml` con controllo post-deploy (HTTPS, redirect, 200, canonical, robots, sitemap su home, `/turni/gubbio/`, pagina solo_pdf; retry limitati).
- `tests/seo.mjs` con limite 2 MB (contenuto critico + JSON-LD nei primi 2 MB).
- `src/lib/seo.js`, `src/pages/Turni/Gubbio.jsx`, `src/pages/Turni/only_pdf.jsx`, `src/components/Results.jsx` allineati alla query target con metadata date-aware.
- `src/lib/jsonld.js` corretto (`item` negli ItemList, `specialOpeningHoursSpecification`) e `tests/jsonld.mjs` aggiornato.
- Componente breadcrumb condiviso con breadcrumb visibili coerenti al JSON-LD (o rimozione del markup) + test di coerenza.
- `src/pages/Home.jsx` prerenderizzata senza ambito predefinito e `tests/prerender.mjs` aggiornato.
- Report di completamento: path del plan body + numero di fasi.

## Test Plan
- Seams (confini pubblici dove i test osservano il comportamento):
  - `tests/seo.mjs` → output statico servito: HTML entro 2 MB con contenuto critico e JSON-LD nei primi 2 MB; title/H1/description univoci per le 42 pagine; controllo post-deploy nel workflow.
  - `tests/jsonld.mjs` → JSON-LD emesso nelle pagine: `ItemList.item`, `specialOpeningHoursSpecification`, assenza di strutture ambigue.
  - `tests/prerender.mjs` → HTML statico della home: nessun chunk, nessuna Pharmacy di Assisi in HTML/JSON-LD, presenza di ricerca, province, 36 zone.
  - `npm test` → suite generale incl. coerenza breadcrumb visibile/JSON-LD.
  - `npm run test:smoke` → comportamento post-idratazione (interattività conservata).
  - Workflow Pages → controllo post-deploy verde su HTTPS/redirect/200/canonical/robots/sitemap.
- Ogni fase ha il proprio test verde prima di passare alla successiva.

## Verification
- Eseguire in ordine: `npm test`, `npm run test:prerender`, `npm run test:seo`, `npm run test:smoke` — tutti verdi.
- Verifica manuale/CI del job post-deploy in `.github/workflows/pages.yml` su un deploy reale.
- Verifica puntuale: title univoci ≤70 caratteri, un solo H1, description univoche e specifiche per tutte le 42 pagine (estratte dalle pagine prerenderizzate).
- Verifica che home prerenderizzata non contenga "Assisi" nell'HTML statico né nel JSON-LD.

## Edge Cases
- Date-aware: "oggi" solo quando la data mostrata è effettivamente oggi; otherwise usare `dataISO`.
- Zone multi-comune: nomi brevi senza troncare parole.
- Turni notturni ambigui e orari in testo libero: esclusi dalla strutturazione JSON-LD.
- Retry del controllo post-deploy: limitati per evitare flakiness; fallimento dopo retry = rosso.
- Breadcrumb: se l'interfaccia non viene modificata, rimuovere il markup JSON-LD invece di forzare il componente.
- Home: interattività post-idratazione deve restare intatta nonostante l'assenza di scope predefinito nello statico.
