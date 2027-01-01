---
memory: 5dbafa45ed9d4d1b
created: 2027-01-01T16:07:11Z
---

## Goal
Close the SEO/GEO gaps on the real React 18 + Vite 5 custom-prerender architecture by shipping seven verifiable slices, each derived only from `data/turni.json` and the existing build pipeline.

## Phase 1
Comune pages: map every Umbrian comune in `data/turni.json` to a pre-rendered `/comune/<slug>/` route with today+tomorrow turni, month calendar, coverage window, source PDF links, unique generated copy, self canonical, and comune<->zone cross-links. Tracer bullet: `npm run build` emits one HTML file per comune under `dist/comune/<slug>/index.html` with correct canonical and cross-links.

## Phase 2
Archive pages: generate `/archivio/<zona>/<aaaa-mm>/` only from `data/turni.json` (no monthly files, no PDF import). Tracer bullet: `dist/archivio/<zona>/<aaaa-mm>/index.html` exists for every zone/month present in the dataset and 404s otherwise.

## Phase 3
JSON-LD: extend the single builder `src/jsonld.js` to emit BreadcrumbList, Pharmacy (only under the PR 3 strict rule for openingHoursSpecification), and FAQPage when derivable; validate shapes in `node --test`. Tracer bullet: prerendered HTML contains valid JSON-LD blocks asserted by tests.

## Phase 4
Sitemap + IndexNow: add lastmod for all pages in `scripts/prerender.mjs` (recording the PR 2 lastmod override), and ping IndexNow at the end of the daily build using `INDEXNOW_KEY` from secrets, warning (not failing) when absent. Tracer bullet: `dist/sitemap.xml` carries lastmod on every URL and the Pages workflow logs an IndexNow submission.

## Phase 5
`/dati-e-fonti` page: create the page, link it from `src/components/Footer.jsx`, and single-source its content with `/fonti-e-metodo/`. Tracer bullet: footer link resolves and both routes render the same sourced content block.

## Phase 6
Source PDF monitoring: add a read-only script under `scripts/` that checks source PDFs for 404/checksum/structure changes and gates deploy in `.github/workflows/pages.yml`, failing loud on any change. Tracer bullet: workflow step runs before deploy and exits non-zero on a simulated 404/checksum drift in tests.

## Phase 7
`public/llms.txt`: ship the static file so it is copied verbatim into `dist/`. Tracer bullet: `dist/llms.txt` exists after build and matches `public/llms.txt`.

## Success Criteria
- `npm run build` produces `dist/comune/<slug>/`, `dist/archivio/<zona>/<aaaa-mm>/`, `dist/dati-e-fonti/`, `dist/sitemap.xml` with lastmod on all URLs, `dist/robots.txt`, `dist/dati/v1/indice.json`, and `dist/llms.txt`.
- Every generated page has a self canonical, unique title/description via `src/seo.js`, and JSON-LD where derivable.
- `npm test` (`node --test tests/*.mjs`) validates JSON-LD shapes, sitemap lastmod, comune/archive coverage, and the PDF monitor failure modes.
- `npm run check` (types, lint, format) and CI stay green.
- PR 2 lastmod override is recorded in sitemap logic; PR 3 openingHoursSpecification appears only under the strict rule; PR 4 dataset stays metadata-only; PR 5 no automatic PDF import.

## Scope
- package.json
- .github/workflows/ci.yml
- .github/workflows/pages.yml
- scripts/prerender.mjs
- scripts/
- src/percorsi.js
- src/entry-server.jsx
- src/seo.js
- src/jsonld.js
- src/turni.js
- src/components/Footer.jsx
- src/components/
- src/pagine/
- tests/
- public/

## Safety
- PR 4: `data/turni.json` and `dist/dati/v1/indice.json` remain metadata-only; no raw turni dumps in `public/`.
- PR 5: no automatic PDF import; the monitor script is read-only and never writes into `data/`.
- PR 3: `openingHoursSpecification` only under the strict rule in `src/jsonld.js`; tests assert absence when the rule is not met.
- PR 2: lastmod override is explicitly recorded in `scripts/prerender.mjs` sitemap generation.
- IndexNow key comes only from `secrets.INDEXNOW_KEY`; missing key logs a warning and never fails the build.
- PDF monitor fails loud (non-zero exit) on 404, checksum change, or structure change, and gates deploy in `pages.yml`.
- No new runtime dependencies; only `package.json` script entries if needed.

## Inputs
- `package.json` — build/test/check scripts, dependency set (React 18, Vite 5, react-router-dom 6, dayjs, cheerio, fast-xml-parser, sharp).
- `PROJECT_PROFILE.md` — binding constraints PR 2–PR 5 and pipeline notes.
- `.github/workflows/ci.yml` — push/PR CI running `npm run check` and `npm test` on Node 20.
- `.github/workflows/pages.yml` — daily cron + manual dispatch build/deploy with `INDEXNOW_KEY` env.
- `src/percorsi.js` — `zoneSlugs` / `zoneNames` route source (note the stray leading space in `" Amelia"` to normalize).
- `src/entry-server.jsx` — SSR entry used by `vite build --ssr`.
- `scripts/prerender.mjs` — writes `dist` HTML, `sitemap.xml`, `robots.txt`, `dist/dati/v1/indice.json`.
- `src/jsonld.js` — single JSON-LD builder.
- `src/seo.js` — centralized SEO metadata.
- `src/turni.js` — coverage helpers.
- `data/turni.json` — canonical dataset, read-only (no monthly files).
- `src/components/Footer.jsx` — footer link target for `/dati-e-fonti`.
- `tests/` — `node --test tests/*.mjs` harness.
- `public/` — static assets copied to `dist/`.
- `.context/DESIGN-RULES.md` — not present in findings; no rules recalled from it.
- Lessons slice (`.context/decisions.md`, `.context/issues.md`, `plan/complete/`) — not supplied in this port; none re-run.

## Outputs
- Pre-rendered HTML: `dist/comune/<slug>/index.html`, `dist/archivio/<zona>/<aaaa-mm>/index.html`, `dist/dati-e-fonti/index.html`, plus existing zone pages.
- `dist/sitemap.xml` with lastmod on every URL and the PR 2 override recorded.
- `dist/robots.txt`, `dist/dati/v1/indice.json` (metadata-only).
- `dist/llms.txt` from `public/llms.txt`.
- JSON-LD blocks embedded in prerendered HTML via `src/jsonld.js`.
- New tests under `tests/` covering phases 1–6.
- Updated `pages.yml` with the PDF-monitor gate and IndexNow ping; updated `ci.yml` only if test wiring requires it.

## Test Plan
- Seam: `dist/**/index.html` — assert comune/archive/dati-e-fonti pages exist, canonical is self, cross-links present, unique copy per comune.
- Seam: `dist/sitemap.xml` — assert every URL has lastmod and the override value is recorded.
- Seam: JSON-LD in HTML — parse with `fast-xml-parser`/`cheerio` in tests; assert BreadcrumbList/Pharmacy/FAQPage shapes and PR 3 gating.
- Seam: `dist/llms.txt` — byte-equal to `public/llms.txt`.
- Seam: PDF monitor script — unit-test 404, checksum drift, and structure-change paths exit non-zero; happy path exits zero.
- Seam: `npm test`, `npm run check`, `npm run build` all green locally and in CI.

## Verification
- Run `npm ci`, `npm run check`, `npm test`, `npm run build` locally; inspect `dist/` for the new routes, sitemap lastmod, JSON-LD, and `llms.txt`.
- Confirm `pages.yml` daily run logs the IndexNow ping (or the warn-if-absent path) and the PDF monitor gate before deploy.
- Confirm CI on PR runs the same checks and stays green.

## Edge Cases
- `zoneSlugs` contains `" Amelia"` with a leading space; normalize before slug use or archive/comune mapping will miss Amelia.
- Archive months with no data in `data/turni.json` must not emit pages (avoid empty thin pages).
- Missing `INDEXNOW_KEY` must warn, not fail; PDF monitor must fail, not warn.
- Comune slugs must be unique and URL-safe; collisions with zone slugs need explicit cross-link handling.
- Prerender must stay deterministic so sitemap lastmod and checksums are stable across daily runs unless data changes.
