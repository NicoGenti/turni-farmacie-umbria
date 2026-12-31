---
memory: ad0532fcd4a44405
created: 2026-12-31T17:36:45Z
---

## Goal
Ship the SEO/GEO layer for turnifarmacieumbria.it (React SPA + Vite + custom prerender into dist/, no Next.js). Authoritative plan body: `plan/in-progress/plan-5907044c.md` on main; this body phases it into independently verifiable tracer bullets.

## Phase 1 — Data foundation (S)
- Create `data/comuni-istat.json`: 92 ISTAT comuni with slug, name, zone-slug — S.
- Create `data/fonti-checksum.json` baseline: SHA-256 + structure markers per source PDF — S.
- Add `tests/comuni.mjs`: 92 entries, unique slugs, valid zone slugs, parseable JSON — XS.
- Demo: `node tests/comuni.mjs` green.

## Phase 2 — Route table (XS)
- Extend `src/percorsi.js`: `/comune/<slug>/` for all 92 comuni; `/archivio/<zone-slug>/<yyyy-mm>/` only for months with structured records — XS.
- Extend `tests/percorsi.mjs`: both patterns present, archive limited to recorded months, unknown slugs yield no route — XS.
- Demo: `tests/percorsi.mjs` green.

## Phase 3 — PaginaComune (S)
- Build `src/pagine/PaginaComune.jsx`: today+tomorrow turni, calendar, comuni of the zone, coverage window, PDF link, unique copy per comune, stale-data warning — S.
- Add `tests/pagine-comune.mjs` against rendered-HTML seams (turni blocks, calendar, zone list, coverage window, PDF href, per-comune unique copy, stale warning) — XS.
- Demo: one prerendered comune HTML contains every block.

## Phase 4 — PaginaArchivio (S)
- Build `src/pagine/PaginaArchivio.jsx` for `/archivio/<zone-slug>/<yyyy-mm>/`, rendering only months with structured records — S.
- Add `tests/archivio.mjs`: recorded month renders; unrecorded month has no route and no HTML — XS.
- Demo: archive HTML exists for a recorded month only.

## Phase 5 — SEO meta (XS)
- Self canonical on every page; comune↔zone cross-links; title `Farmacia di turno a <Comune> oggi | Turni Farmacie Umbria`; description 120–155 chars — set in page head via prerender — XS.
- Extend `tests/seo.mjs`: canonical self-link, cross-links present, exact title format, description length 120–155 for all 92 slugs — XS.
- Demo: `tests/seo.mjs` green across all comuni.

## Phase 6 — JSON-LD (S)
- Extend `src/jsonld.js`: BreadcrumbList + Pharmacy on all pages; `openingHoursSpecification` only for strict single-day `HH:MM-HH:MM` turns; FAQPage with 3–5 Q&A from page data — S.
- Extend `tests/jsonld.mjs`: required types present; openingHours omitted for multi-day/missing turns; FAQ count 3–5 — XS.
- Demo: `tests/jsonld.mjs` green; JSON-LD parses and validates.

## Phase 7 — Prerender into dist/ (S)
- Wire comune/archivio/informativa routes through `scripts/prerender.mjs`; HTML emitted to `dist/` only, never `public/`; emit `sitemap.xml` with lastmod for all routes — S.
- Extend `tests/prerender.mjs`: `dist/` contains HTML for every route, `public/` unchanged, sitemap lastmod present — XS.
- Demo: build produces `dist/comune/<slug>/index.html`; `git status` shows no `public/` changes.

## Phase 8 — Discovery & IndexNow (XS)
- Update `public/robots.txt` (sitemap URL + IndexNow key path); create `public/llms.txt` — XS.
- `.github/workflows/pages.yml`: write IndexNow key file into `dist/` from `INDEXNOW_KEY` env and add ping step before deploy — XS.
- Demo: deploy job produces `dist/<key>.txt`; robots.txt references sitemap + key.

## Phase 9 — Informativa & footer (XS)
- Create `src/pagine/PaginaInformativa.jsx` (informativa dati e fonti) and register its route in `src/percorsi.js` — XS.
- Add footer link to the informativa on every page via shared chrome `src/App.jsx` — XS.
- Demo: footer link present in every prerendered HTML.

## Phase 10 — Fonte monitoring & CI wiring (S)
- Create `scripts/controlla_fonti.mjs`: HTTP status, structure, SHA-256 vs `data/fonti-checksum.json`; non-zero exit + `::error` on any failure — S.
- Add `tests/fonti.mjs` with local fixtures: status/structure/hash match+mismatch, exit codes, `::error` output — XS.
- Wire into `.github/workflows/ci.yml` and `pages.yml` (before deploy); add `package.json` scripts (`test`, `controlla-fonti`) — XS.
- Demo: CI green; forced hash mismatch exits non-zero with `::error`.

- Dependencies: P3/P4 need P1+P2; P5–P6 need P3; P7 needs P2–P6; P8 needs P7; P9 needs P2; P10 needs P1; one final integrate-and-verify ticket closes the plan.

## Success Criteria
- All routes (`/comune/<slug>/` ×92, `/archivio/<zone-slug>/<yyyy-mm>/` for recorded months, informativa) prerendered into `dist/` only.
- All tests green via `npm test`: `tests/comuni.mjs`, `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/fonti.mjs`, `tests/percorsi.mjs`, `tests/prerender.mjs`, `tests/seo.mjs`, `tests/jsonld.mjs`.
- Every page: self canonical, comune pages titled `Farmacia di turno a <Comune> oggi | Turni Farmacie Umbria`, description 120–155 chars, comune↔zone cross-links.
- JSON-LD: BreadcrumbList + Pharmacy everywhere; `openingHoursSpecification` only for strict single-day `HH:MM-HH:MM`; FAQPage 3–5 Q&A.
- `sitemap.xml` with lastmod for all routes; `robots.txt` references sitemap + IndexNow key; `dist/<INDEXNOW_KEY>.txt` generated from env; IndexNow ping step in `pages.yml` before deploy; `public/llms.txt` served.
- Informativa dati-e-fonti page live + footer link on every page.
- `scripts/controlla_fonti.mjs` wired into `ci.yml` and `pages.yml` (pre-deploy), failing closed with non-zero exit + `::error` on drift; `data/fonti-checksum.json` baseline committed.

## Scope
- data/comuni-istat.json
- data/fonti-checksum.json
- src/percorsi.js
- src/pagine/PaginaComune.jsx
- src/pagine/PaginaArchivio.jsx
- src/pagine/PaginaInformativa.jsx
- src/jsonld.js
- src/App.jsx
- scripts/controlla_fonti.mjs
- scripts/prerender.mjs
- tests/comuni.mjs
- tests/pagine-comune.mjs
- tests/archivio.mjs
- tests/fonti.mjs
- tests/percorsi.mjs
- tests/prerender.mjs
- tests/seo.mjs
- tests/jsonld.mjs
- public/robots.txt
- public/llms.txt
- .github/workflows/ci.yml
- .github/workflows/pages.yml
- package.json

## Safety
- Generated page HTML goes to `dist/` only, never `public/` — enforced by `tests/prerender.mjs`.
- No new directories; new files only inside existing `src/pagine/`, `scripts/`, `tests/`, `data/`, `public/` root.
- `INDEXNOW_KEY` read from env/secrets only — never logged, never committed; key file written into `dist/` at deploy time.
- `data/fonti-checksum.json` is the trust anchor: changes only via reviewed PR; `controlla_fonti.mjs` fails closed (non-zero exit + `::error`) on HTTP/structure/SHA-256 mismatch and runs in `ci.yml` and `pages.yml` before deploy.
- No secrets in tests; `tests/fonti.mjs` uses local fixtures/mocks only.

## Inputs
- Task spec `plan-ad0532fc` (goal + 8 work items) and medium-depth exploration findings for NicoGenti/turni-farmacie-umbria.
- `plan/in-progress/plan-5907044c.md` on main — authoritative plan body and file list.
- `.mistral-kit/PROJECT-PROFILE.md` — React SPA + Vite + custom prerender into `dist/`, no Next.js.
- `.context/DESIGN-RULES.md` when present; recalled lessons from `.context/decisions.md`, `.context/issues.md`, `plan/complete/`.
- Existing files to modify: `src/percorsi.js`, `src/jsonld.js`, `tests/percorsi.mjs`, `tests/prerender.mjs`, `tests/seo.mjs`, `tests/jsonld.mjs`, `public/robots.txt`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `package.json`.
- Note: no tools available in this port, so paths are taken from findings/spec without read verification; `plan-5907044c.md` remains the source of truth on any conflict.

## Outputs
- New: `data/comuni-istat.json`, `data/fonti-checksum.json`, `src/pagine/PaginaComune.jsx`, `src/pagine/PaginaArchivio.jsx`, `src/pagine/PaginaInformativa.jsx`, `scripts/controlla_fonti.mjs`, `tests/comuni.mjs`, `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/fonti.mjs`, `public/llms.txt`.
- Modified: `src/percorsi.js`, `src/jsonld.js`, `src/App.jsx`, `scripts/prerender.mjs`, `tests/percorsi.mjs`, `tests/prerender.mjs`, `tests/seo.mjs`, `tests/jsonld.mjs`, `public/robots.txt`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `package.json`.
- Build artifacts in `dist/` only: prerendered HTML for all routes, `sitemap.xml` with lastmod, IndexNow key file, copy of `llms.txt`.

## Test Plan
- `tests/comuni.mjs` — seam: `data/comuni-istat.json`; asserts 92 comuni, unique slugs, valid zone slugs.
- `tests/percorsi.mjs` — seam: route table in `src/percorsi.js`; asserts `/comune/<slug>/` ×92 and `/archivio/<zone>/<yyyy-mm>/` only for recorded months.
- `tests/pagine-comune.mjs` — seam: rendered HTML of `PaginaComune`; asserts today+tomorrow turni, calendar, zone comuni, coverage window, PDF link, unique copy, stale-data warning.
- `tests/archivio.mjs` — seam: rendered archive HTML / route presence; asserts recorded months render, unrecorded months produce nothing.
- `tests/seo.mjs` — seam: `<head>` of prerendered pages; asserts self canonical, cross-links, title format, description 120–155 chars for all slugs.
- `tests/jsonld.mjs` — seam: JSON-LD blocks in rendered HTML; asserts BreadcrumbList/Pharmacy, openingHours only for strict single-day turns, FAQPage 3–5.
- `tests/prerender.mjs` — seam: `dist/` output vs `public/`; asserts HTML only in `dist/`, sitemap lastmod present.
- `tests/fonti.mjs` — seam: `scripts/controlla_fonti.mjs` exit code/stdout; asserts non-zero + `::error` on HTTP/structure/SHA-256 mismatch, zero on match.

## Verification
- `npm test` (package.json) runs all `tests/*.mjs` — must be green after each phase.
- Build + prerender, then inspect `dist/`: comune/archivio HTML present, `public/` untouched, `sitemap.xml` lastmod correct.
- `ci.yml` runs tests + `controlla_fonti.mjs`; `pages.yml` runs `controlla_fonti.mjs` before deploy, then IndexNow ping; both must be green.
- Spot checks: title/description lengths per comune, canonical self-links, JSON-LD via validator, archive 404/no-page for unrecorded months, stale-data warning when turni exceed coverage window.
- Final integrate-and-verify ticket confirms all phases together before close.

## Edge Cases
- Archive months without structured records must yield no route and no HTML (`tests/archivio.mjs` enforces).
- `openingHoursSpecification` only for strict single-day `HH:MM-HH:MM` turns; omit otherwise (`tests/jsonld.mjs`).
- Description must stay 120–155 chars for all 92 comuni (length test in `tests/seo.mjs`); stale-data warning must appear when turni exceed the coverage window, never silently.
- `INDEXNOW_KEY` from env/secrets only; key file generated into `dist/` at deploy, never committed; `controlla_fonti.mjs` fails closed on any drift.
- Footer host (`src/App.jsx`) and prerender entry (`scripts/prerender.mjs`) are expected paths not enumerated in medium-depth findings — confirm against `plan/in-progress/plan-5907044c.md` before Phases 7–9 and adjust Scope if different.
