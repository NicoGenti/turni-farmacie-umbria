---
memory: 2103de8ea4a64503
created: 2027-01-01T16:19:23Z
---

## Goal
Close the SEO/GEO gaps for turnifarmacieumbria.it on the real architecture (React 18 SPA + Vite 5, custom prerender, no Next.js) by shipping seven verifiable increments, each a tracer bullet demonstrable on its own.

## Phase 1 — Comune pages
Add `/comune/<slug>/` routes for every Umbrian comune mapped in `data/turni.json`: register slugs in `src/percorsi.js`, create the page component under `src/pagine/`, extend `scripts/prerender.mjs` to emit one HTML per comune with today+tomorrow turni, month calendar, coverage window, source PDF links, unique generated copy, self canonical via `src/seo.js`, and comune↔zone cross-links. Size: S.

## Phase 2 — Archive pages
Add `/archivio/<zona>/<aaaa-mm>/` routes derived exclusively from `data/turni.json` (no monthly files): zone+month params in `src/percorsi.js`, archive page under `src/pagine/`, prerender emission in `scripts/prerender.mjs`, canonical + cross-links to `/turni/<zona>/`. Size: S.

## Phase 3 — JSON-LD graph
Wire `src/jsonld.js` to emit BreadcrumbList, Pharmacy, and FAQPage JSON-LD only when derivable from `data/turni.json` and page context; add `tests/jsonld.test.mjs` validating every emitted graph against schema expectations. Size: XS.

## Phase 4 — Sitemap lastmod + IndexNow
Extend `scripts/prerender.mjs` to write `lastmod` for all generated pages in `dist/sitemap.xml` (recording the PR 2 lastmod override) and to ping IndexNow at the end of the daily build using the `INDEXNOW_KEY` secret, warning (not failing) when absent; adjust `.github/workflows/pages.yml` if the ping step needs to live there. Size: XS.

## Phase 5 — /dati-e-fonti page
Create the `/dati-e-fonti` page under `src/pagine/`, single-source its content with `/fonti-e-metodo/` via a shared module, and add the link in `src/components/Footer.jsx`. Size: XS.

## Phase 6 — Source PDF monitoring
Add read-only `scripts/pdf-monitor.mjs` that checks each source PDF URL in `data/turni.json` for 404, checksum drift, and structure change; gate deploy in `.github/workflows/pages.yml` so the workflow fails loud on any change; no automatic PDF import (PR 5). Size: S.

## Phase 7 — llms.txt
Author `public/llms.txt` describing the site, dataset, and license/method pointers so it is served verbatim from `public/`. Size: XS.

## Success Criteria
- `node --test tests/*.mjs` passes in `.github/workflows/ci.yml` on every PR, including new JSON-LD, SEO, prerender-output, and PDF-monitor tests.
- `vite build` + `vite build --ssr src/entry-server.jsx` + `node scripts/prerender.mjs` emits dist HTML for every `/comune/<slug>/` and `/archivio/<zona>/<aaaa-mm>/` route, plus `sitemap.xml` with `lastmod` on all entries, `robots.txt`, and `dist/dati/v1/indice.json`.
- Daily `.github/workflows/pages.yml` run deploys only when `scripts/pdf-monitor.mjs` exits 0; IndexNow ping executes with the secret and warns when absent.
- Each comune page has unique generated content, self canonical, and comune↔zone cross-links; `/dati-e-fonti` is linked from the footer and shares one content source with `/fonti-e-metodo/`; `public/llms.txt` is served.
- PROJECT_PROFILE.md constraints hold: dataset stays metadata-only (PR 4), `openingHoursSpecification` only under the strict rule (PR 3), no automatic PDF import (PR 5), PR 2 lastmod override recorded.

## Scope
- src/percorsi.js
- src/entry-server.jsx
- src/seo.js
- src/jsonld.js
- src/turni.js
- src/components/Footer.jsx
- src/pagine/
- src/components/
- scripts/prerender.mjs
- scripts/
- tests/
- public/
- .github/workflows/pages.yml
- .github/workflows/ci.yml
- package.json

## Safety
- No secrets in code or commits: IndexNow key only via the `INDEXNOW_KEY` GitHub secret; monitor script reads env, never writes keys.
- `data/turni.json` is read-only canonical input; no monthly files are introduced and no PDF content is auto-imported (PR 5).
- Public dataset remains metadata-only (PR 4); `openingHoursSpecification` emitted only under the strict rule (PR 3).
- PDF monitor is strictly read-only (HTTP HEAD/GET + checksum); it never mutates data and fails closed (non-zero exit) on 404/checksum/structure change.
- All writes stay inside the Scope list; no new top-level directories; prerender must never delete or overwrite `dist` outputs outside its contract.

## Inputs
- Task spec and explorer findings: architecture (React 18.2.0 + Vite 5.2.11, `vite build` + `vite build --ssr src/entry-server.jsx` + `node scripts/prerender.mjs`), routes in `src/percorsi.js`, JSON-LD builder `src/jsonld.js`, SEO metadata `src/seo.js`, canonical `data/turni.json`, coverage helpers `src/turni.js`, `src/components/Footer.jsx`, `public/dati/v1/indice.json`, workflows `.github/workflows/ci.yml` and `.github/workflows/pages.yml`, tests via `node --test tests/*.mjs`, static assets from `public/`.
- `PROJECT_PROFILE.md` binding constraints: PR 2 lastmod override (to be recorded), PR 3 openingHoursSpecification strict rule, PR 4 metadata-only public dataset, PR 5 no automatic PDF import.
- Not yet verified by explorer (must be read before implementation): `src/pagine/` contents, `src/turni.js` helper signatures, existing `tests/*.mjs`, `public/llms.txt` existence, `scripts/` contents beyond `prerender.mjs`.

## Outputs
- `.context/plan-body-plan-2103de8e.md` (this body) for `plan-writer`; proposed id `plan-2103de8e`, title "SEO/GEO gap closure for turni-farmacie-umbria (comune pages, archive, JSON-LD, sitemap/IndexNow, dati-e-fonti, PDF monitor, llms.txt)", owner/executor to be assigned by the orchestrator.
- Per phase: prerendered dist HTML for new routes, updated `dist/sitemap.xml` with lastmod, updated `dist/dati/v1/indice.json`, new/updated tests under `tests/`, `scripts/pdf-monitor.mjs`, `public/llms.txt`, footer link, and workflow changes in `pages.yml`.

## Test Plan
- Seams (public boundaries, never internals): prerendered HTML files in `dist/` per route; `dist/sitemap.xml` entries and lastmod values; JSON-LD `<script type="application/ld+json">` blocks parsed from rendered pages; canonical/meta tags in rendered `<head>`; exit codes of `scripts/prerender.mjs` and `scripts/pdf-monitor.mjs`; footer link presence in rendered HTML.
- `tests/jsonld.test.mjs`: every emitted graph type (BreadcrumbList, Pharmacy, FAQPage) is present only when derivable and schema-valid.
- `tests/seo.test.mjs`: canonical is self-referential per page, titles/descriptions unique per comune, cross-links present.
- `tests/prerender.test.mjs`: dist contains one HTML per comune slug and per archive month, sitemap lastmod populated, indice.json updated.
- `tests/pdf-monitor.test.mjs`: mocked 404, checksum drift, and structure change each produce non-zero exit; healthy sources exit 0.
- CI seam: `.github/workflows/ci.yml` runs `node --test tests/*.mjs`; pages seam: `pages.yml` fails when the monitor exits non-zero.

## Verification
- Run `npm test` (node --test tests/*.mjs) locally and confirm green in CI on the PR.
- Run the full build chain (`vite build`, `vite build --ssr src/entry-server.jsx`, `node scripts/prerender.mjs`) and inspect emitted dist HTML/sitemap/indice for the new routes.
- Trigger or dry-run the daily `pages.yml` schedule path: confirm IndexNow ping logs with secret present and warn-only without it; confirm deploy is blocked when `scripts/pdf-monitor.mjs` fails.
- Spot-check rendered `/comune/<slug>/` and `/archivio/<zona>/<aaaa-mm>/` pages for unique content, self canonical, cross-links, and JSON-LD; confirm `/dati-e-fonti` footer link and `llms.txt` served at `/llms.txt`.

## Edge Cases
- Comuni in `data/turni.json` missing zone mapping or coverage window: page still renders with available data, JSON-LD omitted when not derivable.
- Archive months with no turni data: emit page with explicit empty-state or skip route and exclude from sitemap — decide in Phase 2, record in decisions.
- IndexNow key absent in fork/PR builds: warn and continue, never fail the build.
- PDF monitor false positives on transient network errors: retry policy before failing; fail loud only on confirmed 404/checksum/structure change.
- Slug collisions or non-ASCII comune names: normalize slugs consistently between `src/percorsi.js`, prerender, and sitemap.
