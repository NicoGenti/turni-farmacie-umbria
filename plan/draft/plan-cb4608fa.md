---
memory: cb4608fa440d4232
created: 2027-01-01T16:35:56Z
---

## Goal
Close the SEO/GEO gaps on the real architecture (React 18 SPA + Vite 5, custom prerender via `vite build` + `vite build --ssr src/entry-server.jsx` + `node scripts/prerender.mjs`) by shipping seven ordered, independently verifiable phases. Each phase is a tracer bullet demonstrable on its own.

## Phase 1: Pre-rendered `/comune/<slug>/` pages
- Add `/comune/<slug>/` routes in `src/percorsi.js` for every Umbrian comune mapped in `data/turni.json` — S
- New page component in `src/pagine/` rendering today+tomorrow turni, month calendar, coverage window, source PDF links, unique generated content — S
- Self canonical via `src/seo.js` plus comune<->zone cross-links — XS
- Prerender entries in `scripts/prerender.mjs` writing `dist/comune/<slug>/index.html` — XS
- Demo when landed: `npm run build` produces one valid HTML page per comune with canonical and cross-links

## Phase 2: `/archivio/<zona>/<aaaa-mm>/` archive pages
- Add archive routes in `src/percorsi.js` derived only from `data/turni.json` — XS
- New archive page in `src/pagine/` with month view and links back to zone page — S
- Prerender entries in `scripts/prerender.mjs` writing `dist/archivio/<zona>/<aaaa-mm>/index.html` — XS
- Demo: archive HTML exists for every zone-month present in the dataset

## Phase 3: JSON-LD blocks
- Extend the single builder `src/jsonld.js` with BreadcrumbList on all pages, Pharmacy on zone/comune pages, FAQPage where derivable — S
- Wire blocks into prerendered HTML through `src/entry-server.jsx` / `scripts/prerender.mjs` — XS
- Tests in `tests/` validating JSON-LD presence and structure in built HTML — XS
- Demo: `node --test tests/*.mjs` green with JSON-LD assertions

## Phase 4: Sitemap lastmod + IndexNow
- Emit `lastmod` for all pages in the sitemap writer inside `scripts/prerender.mjs` — XS
- Add IndexNow ping step at the end of the daily build in `.github/workflows/pages.yml`, key via GitHub secret, warn (not fail) if absent — XS
- Record the lastmod override of PR 2 in the plan notes / decisions — XS
- Demo: `dist/sitemap.xml` carries lastmod on every URL; workflow log shows ping or warning

## Phase 5: `/dati-e-fonti` page + footer link
- New page in `src/pagine/` single-sourced with `/fonti-e-metodo/` so both routes share one content module — XS
- Route + prerender entry; link added in `src/components/Footer.jsx` — XS
- Demo: both URLs render identical sourced content and footer links the new page

## Phase 6: Read-only source PDF monitoring gating deploy
- New script in `scripts/` that checks source PDFs (HTTP 200, checksum, structure) without writing anything — S
- Gate the deploy job in `.github/workflows/pages.yml` on its exit code; fail loud on 404/checksum/structure change — XS
- Demo: workflow run blocked with clear error when a PDF check fails; passes when healthy

## Phase 7: `public/llms.txt`
- Add `public/llms.txt` describing the site and data sources for LLM crawlers — XS
- Demo: `dist/llms.txt` exists after build and is served at `/llms.txt`

## Success Criteria
- `npm test` (`node --test tests/*.mjs`) green, including new JSON-LD and page-content assertions
- `npm run build` green and produces `dist/comune/<slug>/index.html` for every mapped comune and `dist/archivio/<zona>/<aaaa-mm>/index.html` for every dataset month
- Every prerendered page has a self canonical, unique generated content, and comune<->zone cross-links where applicable
- `dist/sitemap.xml` contains all pages with `lastmod`; `robots.txt` and `dist/dati/v1/indice.json` still generated
- Daily `pages.yml` run performs IndexNow ping (or warns when the key secret is absent) and is gated by the PDF monitor
- `dist/llms.txt` present; footer links `/dati-e-fonti`
- All PROJECT_PROFILE.md constraints hold: dataset metadata-only (PR 4), openingHoursSpecification only under the strict rule (PR 3), no automatic PDF import (PR 5), lastmod override of PR 2 recorded

## Scope
- package.json
- PROJECT_PROFILE.md
- .github/workflows/ci.yml
- .github/workflows/pages.yml
- data/turni.json
- src/percorsi.js
- src/seo.js
- src/jsonld.js
- src/turni.js
- src/entry-server.jsx
- src/pagine/
- src/components/
- src/components/Footer.jsx
- scripts/
- scripts/prerender.mjs
- tests/
- public/
- public/llms.txt
- dist/

### Structural Impact
- Primary modules: `src/percorsi.js` (route table consumed by both client and prerender), `src/pagine/` (new page components), `scripts/prerender.mjs` (HTML/sitemap/robots/indice writer), `src/jsonld.js` + `src/seo.js` (metadata), `src/turni.js` + `data/turni.json` (read-only coverage data), `src/components/Footer.jsx`, `.github/workflows/pages.yml`
- Affected callers: `src/entry-server.jsx` renders the extended route list; `scripts/prerender.mjs` consumes routes and emits new dist paths; Footer gains one link
- Likely test surface: `tests/*.mjs` against prerendered dist HTML, sitemap.xml, and JSON-LD blocks
- Phase order minimizes churn: data-driven pages (1–2) first, metadata (3), build/workflow (4, 6), content/static (5, 7)

## Safety
- PR 4: public dataset stays metadata-only; no personal data added to `data/turni.json` or emitted pages
- PR 3: `openingHoursSpecification` emitted only under the strict rule from PROJECT_PROFILE.md
- PR 5: no automatic PDF import; the Phase 6 monitor is strictly read-only and never writes or imports
- PR 2: the lastmod override is recorded in notes/decisions, not silently applied
- IndexNow key only via GitHub secret; missing key warns and never fails the build
- PDF monitor exits non-zero on 404/checksum/structure change so `pages.yml` fails loud; architecture (React 18 + Vite 5 + custom prerender) unchanged, no new runtime dependencies

## Inputs
- `package.json` — scripts: build, build:ssr, prerender, test, preview; React 18 / Vite 5 dependency set
- `PROJECT_PROFILE.md` — binding constraints PR 2 (lastmod override to record), PR 3 (openingHoursSpecification strict rule), PR 4 (metadata-only dataset), PR 5 (no automatic PDF import)
- `.github/workflows/ci.yml` — test + build CI; `.github/workflows/pages.yml` — daily scheduled build/deploy
- `src/percorsi.js` — route definitions incl. `/turni/<zona>/`; `src/entry-server.jsx` — SSR entry; `scripts/prerender.mjs` — writes dist HTML, sitemap.xml, robots.txt, `dist/dati/v1/indice.json`
- `src/jsonld.js` — single JSON-LD builder; `src/seo.js` — metadata; `src/turni.js` — coverage helpers; `data/turni.json` — canonical data (no monthly files)
- `src/components/Footer.jsx`, `tests/`, `public/` — existing homes for new files
- `README.md` — not present in the repository

## Outputs
- `dist/comune/<slug>/index.html` per mapped comune and `dist/archivio/<zona>/<aaaa-mm>/index.html` per dataset month
- Updated `dist/sitemap.xml` with `lastmod` on all pages, plus unchanged `robots.txt` and `dist/dati/v1/indice.json`
- JSON-LD BreadcrumbList/Pharmacy/FAQPage blocks embedded in prerendered HTML
- `public/llms.txt` copied to `dist/llms.txt`
- New tests in `tests/*.mjs`; new read-only PDF monitor in `scripts/`; IndexNow step and deploy gate in `.github/workflows/pages.yml`; footer link to `/dati-e-fonti`

## Test Plan
- Seam: `node --test tests/*.mjs` exit code — covers JSON-LD validity, comune/archive page content, canonical and cross-links, single-sourcing of `/dati-e-fonti`
- Seam: files on disk after `npm run build` — presence and shape of `dist/comune/...`, `dist/archivio/...`, `dist/llms.txt`
- Seam: `dist/sitemap.xml` — every URL present with `lastmod`
- Seam: `script type="application/ld+json"` blocks in dist HTML — parse and assert types
- Seam: workflow run status in `.github/workflows/pages.yml` — deploy blocked when the PDF monitor fails, IndexNow warn/ping logged

## Verification
- Run `npm test` and `npm run build` locally; both green
- Spot-check generated dist pages: self canonical, unique content, month calendar, coverage window, PDF links, BreadcrumbList
- Confirm CI workflow green on the branch and a daily `pages.yml` run showing the PDF gate and IndexNow behavior
- Confirm constraints: no dataset content changes, no automatic PDF import, openingHoursSpecification only per PR 3 rule, PR 2 lastmod override recorded

## Edge Cases
- Comune in `data/turni.json` without a zone mapping: skip with a logged warning, never emit a broken page
- Zone-month with no turni: archive page renders a valid empty state, still in sitemap
- IndexNow key secret absent: warn and continue; never fail the daily build
- Source PDF 404/checksum/structure change: `pages.yml` deploy fails loud with the failing URL
- Non-ASCII or colliding comune names: slugify consistently with existing `/turni/<zona>/` slugs; record the PR 2 lastmod override in notes
