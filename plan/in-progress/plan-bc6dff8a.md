---
memory: bc6dff8a500d416c
created: 2026-12-30T14:21:30Z
---

# Goal

Implementare il piano SEO concordato per `turni-farmacie-umbria` in cinque fasi ordinate, ciascuna una fetta verticale verificabile indipendentemente.

## Phase 1 — Controlli post-deploy e limite 2 MB (XS)
- Aggiungere step post-deploy in `.github/workflows/pages.yml` che verifichi HTTPS, redirect HTTP→HTTPS, status 200, canonical, `robots.txt` e `sitemap.xml` su home `/`, `/turni/gubbio/` e una pagina solo_pdf — XS
- In `tests/seo.mjs` aggiungere il limite di 2 MB per ogni HTML pre-renderizzato — XS
- In `tests/seo.mjs` aggiungere il controllo che contenuto principale e JSON-LD stiano nei primi 2 MB di ogni HTML (il prerender incorpora tutti i chunk riuniti; rif. `scripts/prerender.mjs`, `scripts/dividi_dataset.py`) — XS

## Phase 2 — Allineamento alla query «farmacie aperte a Gubbio» (S)
- In `src/percorsi.js` separare il title HTML (solo zone strutturate, es. «Farmacie di turno a Gubbio: aperte oggi», univoco, ≤70 caratteri) dal titolo visibile — S
- In `src/seo.js` scrivere description con orari, indirizzi, telefoni e fonte — S
- In `src/components/Results.jsx` intro date-aware allineata alla query — XS
- In `src/metadataPagina.js` accettare `dataISO` e impostare «oggi» solo se la data mostrata è oggi — XS
- Zone multi-comune con nome breve senza troncare parole; mai promettere «aperta» per solo_pdf, reperibilità o giorni senza turni — XS

## Phase 3 — Correzione ItemList JSON-LD (XS)
- In `src/jsonld.js` usare `item` invece di `url` nei `ListItem` — XS
- In `src/jsonld.js` usare `specialOpeningHoursSpecification` per gli orari eccezionali dei turni al posto di `openingHoursSpecification` — XS
- Mantenere l'omissione per turni notturni ambigui e orari in testo libero — XS
- Aggiornare `tests/jsonld.mjs` allo schema corretto — XS

## Phase 4 — Breadcrumb visibili coerenti con il JSON-LD (XS)
- In `src/components/Breadcrumb.jsx` rendere le briciole visibili coerenti con il `BreadcrumbList` JSON-LD (Home > provincia > zona), oppure rimuovere il markup se l'interfaccia non viene modificata — XS
- Aggiungere test di corrispondenza tra markup JSON-LD e briciole visibili — XS

## Phase 5 — Home statica regionale (S)
- In `scripts/prerender.mjs` prerenderizzare la home senza `ambitoId`/chunk della prima zona: nessuna Pharmacy di Assisi nell'HTML statico né nel JSON-LD — S
- Mantenere nell'HTML statico ricerca, province ed elenco delle 36 zone; comportamento interattivo post-idratazione invariato — XS
- Verificare l'integrazione con `scripts/dividi_dataset.py` (chunk riuniti nel prerender, relevance per il limite 2 MB della Fase 1) — XS

# Success Criteria
- `npm test`, `npm run test:prerender`, `npm run test:seo`, `npm run test:smoke` verdi
- Controllo post-deploy in `.github/workflows/pages.yml` verde su home, `/turni/gubbio/` e pagina solo_pdf
- Title univoci entro 70 caratteri; un solo H1 per pagina; description univoche
- JSON-LD valido e senza Pharmacy inventate (in particolare nessuna Assisi nella home statica)

# Scope
- In scope: `.github/workflows/pages.yml`, `tests/seo.mjs`, `tests/jsonld.mjs`, `src/percorsi.js`, `src/seo.js`, `src/metadataPagina.js`, `src/components/Results.jsx`, `src/jsonld.js`, `src/components/Breadcrumb.jsx`, `scripts/prerender.mjs`, `scripts/dividi_dataset.py`, verifica di `public/robots.txt` e `public/sitemap.xml`
- Out of scope: nuove dipendenze, migrazione di stack, modifica di GitHub Pages, invenzione di orari per zone solo_pdf, qualsiasi richiesta a servizi terzi durante la navigazione

### Structural Impact
- Moduli primari e file come sopra; `src/metadataPagina.js` consuma `src/percorsi.js`/`src/seo.js`; `src/components/Results.jsx` consuma i metadata; `scripts/prerender.mjs` serializza `src/jsonld.js` e il dataset diviso da `scripts/dividi_dataset.py`
- Superficie test: `tests/seo.mjs`, `tests/jsonld.mjs`, `npm run test:prerender`, `npm run test:smoke`, step post-deploy del workflow
- Ordine delle fasi minimizza il churn cross-module: JSON-LD (Fase 3) prima della home statica (Fase 5) che lo serializza; Fase 1 è indipendente e può girare in parallelo

# Safety
- Nessuna nuova dipendenza e nessuna migrazione di stack; GitHub Pages invariato
- Non inventare orari per le zone solo_pdf; omissione JSON-LD per turni notturni ambigui e testo libero
- Privacy preservata: zero richieste a servizi terzi durante la navigazione
- Rollback: una fase per commit; rollback = revert del commit di fase, ogni fase è verde da sola prima di passare alla successiva

# Inputs
- Task spec (slug `plan-bc6dff8a`) e findings explorer a profondità media sui file elencati sopra
- `.context/DESIGN-RULES.md` — non confermato presente dai findings; da leggere se esiste e da citare per regola nelle fasi che tocca
- `scripts/prerender.mjs` e `scripts/dividi_dataset.py` come riferimento concreto per il limite 2 MB e i chunk riuniti
- Lezioni recallate: `.context/decisions.md`, `.context/issues.md`, `plan/complete/` — elencate come sorgenti, non rieseguite (nessun tool disponibile in questo port)

# Outputs
- Questo body in `.context/plan-body-<id>.md` (unico target di scrittura di questo agente)
- Modifiche ai file elencati, una fase per commit, con test verdi per fase
- Report finale: path del plan + numero di fasi (5)

# Test Plan
Seams (confini pubblici dove i test osservano il comportamento, mai gli interni):
- `tests/seo.mjs` → HTML pre-renderizzato in output: limite 2 MB per file, main + JSON-LD entro i primi 2 MB, title univoci ≤70 caratteri, un H1, description univoche
- `tests/jsonld.mjs` → JSON-LD serializzato: `ListItem.item`, `specialOpeningHoursSpecification`, omissioni per casi ambigui
- `npm run test:prerender` / `npm run test:smoke` → home statica senza Pharmacy di Assisi, 36 zone presenti, idratazione invariata
- Step post-deploy in `.github/workflows/pages.yml` → seam HTTP pubblico su `/`, `/turni/gubbio/`, pagina solo_pdf (HTTPS, redirect, 200, canonical, robots, sitemap)
- Test breadcrumb → corrispondenza fra markup `BreadcrumbList` e briciole visibili in `src/components/Breadcrumb.jsx`

# Verification
- Per fase: suite specifica di fase + `npm test` verdi prima di sbloccare la fase successiva
- Finale: `npm test`, `npm run test:prerender`, `npm run test:seo`, `npm run test:smoke` tutti verdi + controllo post-deploy verde
- Verifica manuale su build deployata: title/description univoci, un H1, JSON-LD valido senza Pharmacy inventate, home statica regionale coerente

# Edge Cases
- Turni notturni ambigui / orari in testo libero: omissione JSON-LD, mai ore inventate
- Zone multi-comune: nome breve senza troncare parole; solo_pdf e reperibilità mai presentate come «aperta»
- `dataISO` diverso da oggi: il metadata non deve mai dire «oggi»
- Data mostrata non coincidente con `dataISO` in `metadataPagina`: test dedicated nel seam di `tests/seo.mjs`
- CRG non disponibile in questo port (nessun tool): piano completo lo stesso, basato sui findings; nessuna assunzione da grafo
