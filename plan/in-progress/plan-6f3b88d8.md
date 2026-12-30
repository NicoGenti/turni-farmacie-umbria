---
memory: 6f3b88d8fea44f00
created: 2026-12-30T13:30:57Z
---

## Goal

Implementare il piano di miglioramento SEO del sito prerenderizzato (issue #55 già completata) senza cambiare stack né aggiungere dipendenze, in cinque interventi ordinati e singolarmente verificabili.

## Phase 1 — Controllo post-deploy nel workflow + limite 2 MB in tests/seo.mjs

- `.github/workflows/pages.yml`: aggiungere un job/step post-deploy (dopo il deploy su Pages) che verifichi con retry limitati (es. `curl --retry 3 --retry-all-errors --retry-delay 5`): HTTPS attivo, redirect HTTP→HTTPS, status 200, tag canonical presente, `robots.txt` e `sitemap.xml` raggiungibili, per home, `/turni/gubbio/` e una pagina `solo_pdf`.
- `tests/seo.mjs`: aggiungere assert che ogni HTML prerenderizzato sia ≤ 2 MB e che contenuto critico e JSON-LD siano presenti entro i primi 2 MB.
- Taglia: S (1–2h). Verifica: `npm run test:seo` verde; job workflow verde al deploy successivo.

## Phase 2 — Allineamento di title, description, H1 e intro alla query "farmacie aperte a Gubbio"

- `src/components/SEO/Title.jsx`: formato `Farmacie di turno a Gubbio: aperte oggi` solo per le zone strutturate; logica date-aware (passare `dateISO`, "oggi" solo se la data mostrata è oggi).
- `src/components/Results.jsx`: H1 `Farmacie di turno a Gubbio` e intro visibile allineata alla query.
- `src/components/SEO/Description.jsx`: description univoche e specifiche per tutte le 42 pagine.
- `src/components/SEO/Metadata.jsx`: gestione dinamica della data (`dateISO`), nessuna promessa di apertura per pagine `solo_pdf`, reperibilità o giorni senza turni; nomi brevi per zone multi-comune senza troncare le parole.
- Taglia: S. Verifica: `npm test` + controllo che i 42 title siano univoci e ≤ 70 caratteri, un solo H1 per pagina.

## Phase 3 — Correzione dello JSON-LD

- `src/lib/jsonld.js`: negli `ItemList` usare `item` invece di `url` nei `ListItem`; usare `specialOpeningHoursSpecification` per gli orari eccezionali dei turni invece di `openingHoursSpecification`; non strutturare turni notturni ambigui né orari in testo libero.
- `tests/jsonld.mjs`: aggiornare i test alla struttura corretta.
- Taglia: XS–S. Verifica: `npm test` (suite jsonld) verde.

## Phase 4 — Breadcrumb visibili coerenti con il JSON-LD

- `src/components/SEO/Breadcrumb.jsx`: componente condiviso con breadcrumb visibile `Home > Provincia > Zona` coerente con il `BreadcrumbList` JSON-LD; in alternativa rimuovere il markup se l'interfaccia non viene modificata.
- Aggiungere test di coerenza tra markup JSON-LD e breadcrumb visibile.
- Taglia: XS–S. Verifica: `npm test` verde.

## Phase 5 — Prerender della home senza ambito predefinito

- `src/pages/Home.jsx`: prerenderizzare la home senza scope di default — nessun chunk, nessuna farmacia di Assisi nell'HTML statico né nel JSON-LD — mantenendo ricerca, province, elenco delle 36 zone e comportamento interattivo dopo idratazione.
- `tests/prerender.mjs`: aggiornare i test per validare l'assenza dello scope di default e l'exclusion della farmacia di Assisi da HTML/JSON-LD statici.
- Taglia: S. Verifica: `npm run test:prerender` verde.

## Success Criteria

- `npm test`, `npm run test:prerender`, `npm run test:seo`, `npm run test:smoke` tutti verdi.
- Controllo post-deploy nel workflow verde.
- Title univoci e ≤ 70 caratteri, un solo H1 per pagina, description univoche e specifiche per tutte le 42 pagine.

## Scope

- In scope: `.github/workflows/pages.yml`; `tests/seo.mjs`, `tests/jsonld.mjs`, `tests/prerender.mjs`; `src/components/Results.jsx`; `src/components/SEO/Title.jsx`, `Description.jsx`, `Metadata.jsx`, `Breadcrumb.jsx`; `src/lib/jsonld.js`; `src/pages/Home.jsx`.
- Out of scope: qualsiasi cambio di stack, nuove dipendenze, redesign dell'interfaccia oltre al breadcrumb, modifiche alla logica di deploy oltre all'aggiunta del controllo post-deploy.
- Structural impact: i moduli SEO (`src/components/SEO/*`) sono consumati da tutte le pagine di zona e dalla home; `src/lib/jsonld.js` alimenta sia l'HTML prerenderizzato sia i test; `src/pages/Home.jsx` è il seam del prerender. Ordine delle fasi come sopra minimizza il churn: prima i test/workflow (Phase 1), poi metadata (Phase 2), poi JSON-LD (Phase 3), breadcrumb (Phase 4), prerender home (Phase 5).

## Safety

- Nessuna nuova dipendenza e nessuno stack change: solo codice e test esistenti.
- Nel workflow usare solo `GITHUB_TOKEN` di default e nessun secret nei comandi di check; i retry sono limitati e il job fallisce dopo il numero massimo di tentativi (non maschera fallimenti reali).
- Ogni fase è revertibile indipendentemente (commit separati per fase).
- Nessuna modifica ai permessi del workflow oltre all'aggiunta del job di verifica.

## Inputs

- Exploration report (depth medium) su NicoGenti/turni-farmacie-umbria: file mancanti/da correggere elencati sopra.
- File sorgenti: `.github/workflows/pages.yml`, `tests/seo.mjs`, `tests/jsonld.mjs`, `tests/prerender.mjs`, `src/components/Results.jsx`, `src/components/SEO/{Title,Description,Metadata,Breadcrumb}.jsx`, `src/lib/jsonld.js`, `src/pages/Home.jsx`.
- `.context/DESIGN-RULES.md` (se presente) e lezioni recuperate da `.context/decisions.md`, `.context/issues.md`, `plan/complete/` — non rieseguire il recall.
- Issue #55 (completata) come riferimento di contesto.

## Outputs

- Workflow `pages.yml` con job post-deploy SEO verde.
- `tests/seo.mjs`, `tests/jsonld.mjs`, `tests/prerender.mjs` aggiornati e verdi.
- Componenti SEO e `Results.jsx` allineati alla query target; `src/lib/jsonld.js` corretto; `src/pages/Home.jsx` prerenderizzata senza scope di default.
- Body del piano in `.context/plan-body-plan-6f3b88d8.md` (id proposto: `plan-6f3b88d8`).

## Test Plan

- Phase 1: seam = output del job workflow e HTML in build; `npm run test:seo` valida limite 2 MB e JSON-LD nei primi 2 MB.
- Phase 2: seam = `<title>`, `<meta name="description">`, H1 e intro nel HTML prerenderizzato; test su unicità/lunghezza title (≤ 70) e unicità description sulle 42 pagine.
- Phase 3: seam = blocchi JSON-LD parsati dalle pagine renderizzate; `tests/jsonld.mjs` verifica `item` nei ListItem e `specialOpeningHoursSpecification`.
- Phase 4: seam = breadcrumb visibile vs `BreadcrumbList` JSON-LD; test di coerenza markup/visibile.
- Phase 5: seam = HTML statico della home; `npm run test:prerender` verifica assenza farmacia di Assisi, presenza di ricerca, province e 36 zone.
- Comandi: `npm test`, `npm run test:prerender`, `npm run test:seo`, `npm run test:smoke`.

## Verification

- Eseguire i quattro script npm e confermare tutti verdi.
- Confermare il job post-deploy verde al primo deploy dopo il merge.
- Spot check manuale su `/turni/gubbio/`: title `Farmacie di turno a Gubbio: aperte oggi` (solo se data odierna), H1 `Farmacie di turno a Gubbio`, description specifica.
- Verifica puntuale: 42 title univoci ≤ 70 caratteri, un solo H1 per pagina, 42 description univoche.

## Edge Cases

- "oggi" deve comparire solo quando la data mostrata coincide con la data odierna (`dateISO`, fuso Europe/Rome).
- Pagine `solo_pdf`, reperibilità e giorni senza turni: nessuna promessa di apertura in title/description/JSON-LD.
- Zone multi-comune: nomi brevi senza troncare parole.
- Turni notturni ambigui o orari in testo libero: lasciati non strutturati.
- I retry del controllo post-deploy devono essere limitati e fallire in modo netto dopo il massimo dei tentativi.
- Dopo la rimozione dello scope di default, il comportamento interattivo della home post-idratazione deve restare intatto.
