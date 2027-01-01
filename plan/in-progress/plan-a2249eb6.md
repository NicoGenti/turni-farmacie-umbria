---
memory: a2249eb6576047fb
created: 2027-01-01T14:42:04Z
---

## Goal

Resume and execute revised plan-9f94d324 (revision 2, branch `kit/plan-9f94d324`) on the real architecture: React 18 SPA + Vite 5 with custom pre-rendering (`vite build` + `vite build --ssr src/entry-server.jsx` + `node scripts/prerender.mjs`), routes in `src/percorsi.js`, canonical data in `data/turni.json`. The prior run failed because it assumed a Next.js pages-router that does not exist; this plan realigns every phase to the actual paths and honors the binding constraints in `PROJECT_PROFILE.md` (metadata-only public dataset per PR 4, strict `openingHoursSpecification` per PR 3, no automatic PDF import per PR 5, lastmod override of PR 2 to be recorded).

## Phase 1: Baseline inspection and constraint lockdown (XS)
- Read `package.json`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `PROJECT_PROFILE.md` before any apply; record PR 2/3/4/5 constraints as binding notes in the plan body.
- Read `src/percorsi.js`, `src/entry-server.jsx`, `scripts/prerender.mjs` to confirm the real route list and prerender entry points; explicitly drop all Next.js assumptions.
- Verify `data/turni.json` schema (zones, comuni, shift metadata) to derive slug and `aaaa-mm` enumerations.

## Phase 2: Comune landing pages `/comune/<slug>/` (S)
- Add the `/comune/:slug` route in `src/percorsi.js` and its page component; derive the slug set only from `data/turni.json`.
- Wire the route into the SSR render path (`src/entry-server.jsx`) and into the prerender route list in `scripts/prerender.mjs` so each comune page emits static HTML.

## Phase 3: Monthly archive `/archivio/<zona>/<aaaa-mm>/` (S)
- Add the `/archivio/:zona/:aaaa-mm` route in `src/percorsi.js` plus page component; enumerate `(zona, aaaa-mm)` pairs solely from `data/turni.json` — no monthly files, no PDF-derived data.
- Prerender every archive page via `scripts/prerender.mjs`; validate `aaaa-mm` format and reject unknown zones with a 404-style fallback route.

## Phase 4: JSON-LD builder and test validation (S)
- Extend `src/jsonld.js` with builders for the new pages (pharmacy/LocalBusiness, breadcrumb, archive ItemList) enforcing the strict `openingHoursSpecification` rule (PR 3) and metadata-only fields (PR 4).
- Add `tests/*.mjs` cases run by `node --test tests/*.mjs` that parse the emitted JSON-LD from prerendered HTML and assert schema shape, opening hours structure, and absence of non-metadata fields.

## Phase 5: SEO, sitemap lastmod + IndexNow, footer, llms.txt (S)
- Update `src/seo.js` so canonical URLs and meta tags cover `/comune/<slug>/` and `/archivio/<zona>/<aaaa-mm>/`.
- Generate the sitemap with `lastmod` per URL, applying and recording the PR 2 lastmod override; add IndexNow notification (key file hosted at site root) triggered from `.github/workflows/pages.yml` after deploy.
- Add the `/dati-e-fonti` page/link in the footer and publish `public/llms.txt` describing the public dataset.

## Phase 6: Read-only PDF monitoring gate + integrate and verify (XS–S)
- Add a read-only source-PDF monitoring step to `.github/workflows/pages.yml` that gates deploy on upstream PDF changes without importing anything automatically (PR 5); `data/turni.json` stays untouched by automation.
- Integrate all phases: run `npm run build`, `npm run build:ssr`, `node scripts/prerender.mjs`, `npm test`; confirm CI (`ci.yml`) and Pages (`pages.yml`) workflows are green.

## Success Criteria
- `/comune/<slug>/` and `/archivio/<zona>/<aaaa-mm>/` render in the SPA and exist as prerendered static HTML in `dist/`.
- `node --test tests/*.mjs` passes, including JSON-LD validation against the strict `openingHoursSpecification` rule and metadata-only dataset (PR 3, PR 4).
- Sitemap entries carry correct `lastmod` with the PR 2 override recorded; IndexNow ping fires on Pages deploy.
- Footer links to `/dati-e-fonti`; `public/llms.txt` is served.
- PDF monitoring gates deploy read-only; no automatic PDF import path exists (PR 5); `data/turni.json` unmodified by any workflow.

## Scope
- src/percorsi.js
- src/seo.js
- src/jsonld.js
- src/entry-server.jsx
- src/App.jsx
- src/turni.js
- src/contenuti.js
- src/pagine/
- src/components/
- scripts/prerender.mjs
- scripts/
- tests/
- public/
- .github/workflows/ci.yml
- .github/workflows/pages.yml
- PROJECT_PROFILE.md
- README.md
- package.json

## Safety
- `data/turni.json` and `PROJECT_PROFILE.md` are read-only inputs; no workflow may write them (PR 4, PR 5).
- No automatic PDF import: PDF monitoring is detection-only and gates deploy; humans curate `data/turni.json`.
- Public dataset is metadata-only; never emit personal or non-metadata fields into JSON-LD, sitemap, or `llms.txt`.
- `openingHoursSpecification` must follow the strict PR 3 shape; tests fail on deviation.
- IndexNow key file is public by design; no other secrets in workflows. Rollback = revert branch `kit/plan-9f94d324`.

## Inputs
- `package.json` (scripts: dev, build, build:ssr, preview, test, prerender; react/react-dom/vite deps)
- `src/percorsi.js` (SPA route definitions), `src/entry-server.jsx` (Vite 5 SSR entry), `scripts/prerender.mjs` (post-build static HTML)
- `src/jsonld.js`, `src/seo.js`, `data/turni.json` (canonical shift data, no monthly files)
- `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `tests/*.mjs` (`node --test`)
- `PROJECT_PROFILE.md` (PR 2 lastmod override, PR 3 openingHoursSpecification, PR 4 metadata-only, PR 5 no auto PDF import)
- `public/llms.txt`; `.context/DESIGN-RULES.md` if present; prior lessons in `.context/decisions.md`, `.context/issues.md`, `plan/complete/`

## Outputs
- Modified route/SEO/JSON-LD modules and new page components under `src/`
- New/extended tests in `tests/*.mjs`; updated prerender route list in `scripts/prerender.mjs`
- Updated workflows (CI checks, Pages deploy with IndexNow + PDF-monitoring gate)
- Generated artifacts: `dist/` prerendered HTML for all `/comune/` and `/archivio/` routes, `public/sitemap.xml` with lastmod, `public/llms.txt`, `/dati-e-fonti` page
- Plan body at `.context/plan-body-plan-a2249eb6.md`

## Test Plan
- Seam 1 — public HTTP routes: prerendered HTML exists and contains expected content for sampled `/comune/<slug>/` and `/archivio/<zona>/<aaaa-mm>/` paths (tests + manual `dist/` inspection).
- Seam 2 — JSON-LD script tags in rendered HTML: `tests/*.mjs` parse and validate structure, strict `openingHoursSpecification`, metadata-only fields.
- Seam 3 — sitemap surface: `public/sitemap.xml` entries, URL set matches enumerated routes, `lastmod` values honor the PR 2 override.
- Seam 4 — data derivation: slug and month enumerations in tests are generated from `data/turni.json` only; unknown zone/month rejected.
- All run via `node --test tests/*.mjs` plus full build pipeline (`build`, `build:ssr`, `prerender`).

## Verification
- `npm run build` && `npm run build:ssr` && `node scripts/prerender.mjs` complete without error; `dist/` contains static HTML for every enumerated comune and archive route.
- `npm test` green, including JSON-LD validation tests.
- Inspect generated `sitemap.xml` lastmod values and IndexNow key file presence; confirm footer `/dati-e-fonti` link and `llms.txt` in `dist/`.
- CI (`ci.yml`) and Pages (`pages.yml`) workflows pass on the branch; PDF-monitor step demonstrably gates deploy without touching `data/turni.json`.

## Edge Cases
- Zones or months with no data in `data/turni.json` → no route emitted, no sitemap entry, no prerender failure.
- Malformed `aaaa-mm` or unknown zona/slug → fallback 404 route, excluded from sitemap.
- PR 2 lastmod override precedence over data-derived dates must be explicit and tested.
- IndexNow key file must be served at site root with correct content-type or pings fail silently.
- Large route counts (many comuni × months) may slow prerender; keep per-phase builds green before the single integrate-and-verify ticket in Phase 6.
