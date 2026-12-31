---
memory: 8ca2b66d38804756
created: 2026-12-31T17:31:58Z
---

# Goal

## Phase 1 — Comune registry, route, and page (S)
- Create `data/comuni-istat.json`: registry of all 92 Umbrian comuni with ISTAT code + slug — XS
- Extend `coperturaTurni` in `src/turni.js` with comune-level coverage-window helper — XS
- Add `/comune/<slug>` route expansion (92 routes from the registry) in `src/percorsi.js` — XS
- Create `src/pagine/PaginaComune.jsx`: today+tomorrow turni, monthly calendar, comuni of the zone, coverage window, source PDF link, unique copy per comune, stale-data warning — S
- Extend `scripts/prerender.mjs` to emit `dist/comune/<slug>/index.html` — XS

## Phase 2 — Comune SEO (XS–S)
- `src/seo.js`: dynamic title `Farmacia di turno a <Comune> oggi | Turni Farmacie Umbria` within the 70-char limit; meta description 120–155 chars — XS
- Self-canonical + comune↔zone cross-links in `src/pagine/PaginaComune.jsx`; hydration/metadata wiring in `src/App.jsx` — XS

## Phase 3 — JSON-LD (S)
- `src/jsonld.js`: BreadcrumbList for comune and archive pages — XS
- Pharmacy nodes with `openingHoursSpecification` only for strict single-day `HH:MM-HH:MM` turns (PR 3 rule; never fabricated from free text) — XS
- FAQPage with 3–5 Q&A derived from page data — XS

## Phase 4 — Archive routes (S)
- Add `/archivio/<zone-slug>/<yyyy-mm>/` routes in `src/percorsi.js` only for months with structured records — XS
- Create `src/pagine/PaginaArchivio.jsx`; render 404 for months without records — XS
- `scripts/prerender.mjs`: emit `dist/archivio/<zone>/<yyyy-mm>/index.html` plus `dist/404.html` fallback — XS

## Phase 5 — Sitemap, IndexNow, llms.txt (S)
- `scripts/prerender.mjs`: `sitemap.xml` with `lastmod` for all enumerated routes; `robots.txt` — XS
- Create `public/llms.txt` with dataset metadata — XS
- `.github/workflows/pages.yml`: write IndexNow key file into `dist/` from `INDEXNOW_KEY` env (warn if absent) + ping step at end of the daily build — XS

## Phase 6 — Informativa dati-e-fonti (XS–S)
- Add `/informativa-dati-e-fonti/` route in `src/percorsi.js` + create `src/pagine/PaginaInformativa.jsx`: methodology, attribution, precedence rule "in caso di dubbio fa sempre fede il PDF ufficiale", JSON index docs — XS
- Footer link on every page via `src/App.jsx` — XS

## Phase 7 — Source PDF monitoring (S)
- Create `scripts/controlla_fonti.mjs`: HTTP status, structure check, SHA-256 vs `data/fonti-checksum.json` baseline, non-zero exit + `::error` annotations; never marks stale data current — S
- Create `data/fonti-checksum.json` baseline — XS
- Wire into `.github/workflows/ci.yml` and `.github/workflows/pages.yml` before deploy — XS

## Phase 8 — Tests, wiring, profile (S)
- Create `tests/comuni.mjs`, `tests/pagine-comune.mjs` (raw HTML turni, canonical, JSON-LD, no-thin-pages), `tests/archivio.mjs`, `tests/fonti.mjs` — XS each
- Extend `tests/percorsi.mjs`, `tests/prerender.mjs`, `tests/seo.mjs`, `tests/jsonld.mjs` — XS each
- `package.json`: `node --test tests/*.mjs` wiring — XS
- `PROJECT_PROFILE.md`: record superseded decisions (sitemap now has lastmod; FAQPage now allowed) — XS

# Success Criteria
- Build chain green: `vite build` + `vite build --ssr src/entry-server.jsx` + `node scripts/prerender.mjs`
- 92 prerendered `dist/comune/<slug>/index.html` pages, each with unique copy, self-canonical, title ≤70 chars in the exact format, meta description 120–155 chars
- Valid JSON-LD on comune pages: BreadcrumbList, Pharmacy (with `openingHoursSpecification` only for strict single-day turns), FAQPage with 3–5 Q&A
- Archive routes exist only for months with structured records; all other `/archivio/...` requests 404
- `dist/sitemap.xml` carries `lastmod` for every route; `dist/robots.txt` and `dist/dati/v1/indice.json` present
- IndexNow key file written to `dist/` when `INDEXNOW_KEY` is set, ping executed after the daily build, warn-only when absent
- `public/llms.txt` committed; informativa page linked in the footer of every page
- `scripts/controlla_fonti.mjs` exits non-zero with `::error` annotations on source drift and is wired into `ci.yml` and `pages.yml` before deploy
- `node --test tests/*.mjs` green; CI and daily pages workflow green
- No generated page HTML under `public/`; no runtime third-party requests; dataset stays metadata-only

# Scope
- src/percorsi.js
- src/App.jsx
- src/seo.js
- src/jsonld.js
- src/turni.js
- src/pagine/PaginaComune.jsx
- src/pagine/PaginaArchivio.jsx
- src/pagine/PaginaInformativa.jsx
- scripts/prerender.mjs
- scripts/controlla_fonti.mjs
- data/turni.json
- data/comuni-istat.json
- data/fonti-checksum.json
- public/robots.txt
- public/sitemap.xml
- public/llms.txt
- tests/percorsi.mjs
- tests/prerender.mjs
- tests/seo.mjs
- tests/jsonld.mjs
- tests/comuni.mjs
- tests/pagine-comune.mjs
- tests/archivio.mjs
- tests/fonti.mjs
- package.json
- .github/workflows/ci.yml
- .github/workflows/pages.yml
- PROJECT_PROFILE.md

# Safety
- Never write generated page HTML into `public/` — Vite copies it verbatim into `dist/`; prerender output goes only to `dist/`
- Never fabricate `openingHoursSpecification` from free-text turni (PR 3 rule): strict single-day `HH:MM-HH:MM` only
- Never mark stale data as current: the stale-data warning stays visible and `controlla_fonti.mjs` fails closed (non-zero exit) on HTTP/structure/checksum mismatch
- Keep the public dataset metadata-only: no automatic PDF import, no runtime third-party requests
- Respect metadata limits: title ≤70 chars (`src/seo.js`), meta description 120–155 chars
- IndexNow key handling is env-gated: warn, never fail the build, when `INDEXNOW_KEY` is absent

# Inputs
- `plan/in-progress/plan-5907044c.md` on main — authoritative plan body this card is re-based on
- Task spec for slug `plan-8ca2b66d` with the binding architecture facts (React SPA + Vite custom prerender, build chain, route enumeration from `src/percorsi.js`, gitignored `data/indice.json` + `data/ambiti/`)
- Explorer findings at medium depth (file list above; `data/ambiti/`, `public/` contents, `dist/`, `PROJECT_PROFILE.md` not checked)
- `.context/DESIGN-RULES.md` when present, plus recalled lessons from `.context/decisions.md`, `.context/issues.md`, `plan/complete/`
- Note: this port exposes no tools, so `plan/in-progress/plan-5907044c.md` could not be re-read here; the spec-embedded authoritative content was used verbatim

# Outputs
- `dist/comune/<slug>/index.html` ×92, `dist/archivio/<zone-slug>/<yyyy-mm>/index.html` for valid months, `dist/404.html`, `dist/robots.txt`, `dist/sitemap.xml` with lastmod, `dist/dati/v1/indice.json`, IndexNow key file in `dist/` (env-gated)
- Committed source: `data/comuni-istat.json`, `data/fonti-checksum.json`, `public/llms.txt`, the three new `src/pagine/` components, `scripts/controlla_fonti.mjs`, four new test files plus extended tests, `package.json` and both workflow updates, `PROJECT_PROFILE.md` superseded-decision entries
- Generated and gitignored (not committed, not in Scope): `data/indice.json`, `data/ambiti/`

# Test Plan
- Phase 1 seams: `tests/comuni.mjs` (92 ISTAT codes, unique slugs, route expansion in `src/percorsi.js`); `tests/pagine-comune.mjs` against prerendered raw HTML — today+tomorrow turni present, coverage window, source PDF link, unique copy per comune (no-thin-pages), stale-data warning; `tests/prerender.mjs` for `dist/comune/<slug>/index.html` emission
- Phase 2 seams: `tests/seo.mjs` — exact title format ≤70 chars, description 120–155 chars, self-canonical link, comune↔zone cross-links in raw HTML
- Phase 3 seams: `tests/jsonld.mjs` — BreadcrumbList present; Pharmacy `openingHoursSpecification` emitted only for strict single-day `HH:MM-HH:MM` turns and absent for free text; FAQPage has 3–5 Q&A derived from page data
- Phase 4 seams: `tests/archivio.mjs` — routes only for months with structured records; 404 for all other `/archivio/<zone>/<yyyy-mm>/`
- Phase 5 seams: `tests/prerender.mjs` — sitemap `lastmod` covers every enumerated route; workflow-level check that IndexNow ping runs post-deploy and warns when the key is absent
- Phase 7 seams: `tests/fonti.mjs` — tampered checksum / bad HTTP status / structure change ⇒ non-zero exit and `::error` annotations
- All phases: `node --test tests/*.mjs` via `package.json`, exercised in `.github/workflows/ci.yml` (with `controlla_fonti.mjs` before tests) and `.github/workflows/pages.yml` (with `controlla_fonti.mjs` before deploy)

# Verification
- Run the full build chain and inspect `dist/`: 92 comune pages, archive pages, 404, robots, sitemap, `dati/v1/indice.json`
- Parse the JSON-LD blocks from raw HTML and validate types/counts; confirm canonical and meta tags in the same HTML
- Request an invalid archive month and confirm the 404 page; confirm sitemap `lastmod` on every route
- Tamper a checksum fixture and confirm `controlla_fonti.mjs` exits non-zero with `::error` annotations in CI logs
- `git status` check that no generated page HTML landed under `public/`
- CI green on `ci.yml` and the daily cron on `pages.yml`, including the IndexNow warn-if-absent path

# Edge Cases
- Months without structured records → archive route 404s; never render an empty archive page
- `INDEXNOW_KEY` absent → warn only, build and deploy continue
- Free-text turni → no `openingHoursSpecification` emitted (PR 3 rule)
- Stale source data → warning rendered, never marked current; `controlla_fonti.mjs` never downgrades a failure
- This port has no tools: `plan/in-progress/plan-5907044c.md` was not re-read; orchestrator should diff this card against that file once tools are available
