---
memory: 9c589ecce3284f7a
created: 2027-01-01T16:27:31Z
---

## Goal
Close the SEO/GEO gaps for turnifarmacieumbria.it on the real architecture (React 18 SPA + Vite 5, custom prerender, no Next.js) via nine ordered, independently verifiable phases; each phase is a tracer bullet demonstrable on its own.

## Phase 1 — Comune page vertical slice (S)
- Register the `/comune/<slug>/` route pattern in src/percorsi.js, one entry per Umbrian comune mapped in data/turni.json — XS
- Create src/pagine/comune.jsx rendering today + tomorrow turni via the coverage helpers in src/turni.js — S
- Extend scripts/prerender.mjs to prerender every comune page through src/entry-server.jsx into dist — S
- Add per-comune title, description and self-canonical in src/seo.js — XS
- Add tests/comune.test.mjs asserting prerendered dist HTML contains today/tomorrow turni and a self canonical — XS

## Phase 2 — Comune page full content (S)
- Render the month calendar of turni for the comune in src/pagine/comune.jsx, derived only from data/turni.json — S
- Show the coverage window (first/last date available) using src/turni.js helpers — XS
- Link source PDFs per turno, metadata-only per PROJECT_PROFILE.md PR 4 — XS
- Generate unique per-comune content (comune name, zone, province) to avoid thin/duplicate pages — XS
- Add comune<->zone cross-links in src/pagine/comune.jsx and the existing zone page component under src/pagine/ — XS

## Phase 3 — Archive pages (S)
- Add `/archivio/<zona>/<aaaa-mm>/` routes in src/percorsi.js, one per zone per month present in data/turni.json — XS
- Create src/pagine/archivio.jsx rendering the monthly archive derived only from data/turni.json (no monthly files) — S
- Prerender archive pages in scripts/prerender.mjs and add metadata/canonical in src/seo.js — XS
- Add tests/archivio.test.mjs asserting one prerendered HTML per zone-month with correct canonical — XS

## Phase 4 — JSON-LD blocks (S)
- Extend the single builder src/jsonld.js with BreadcrumbList, Pharmacy and FAQPage, emitted only when derivable from page data — S
- Wire the blocks into prerendered pages via src/entry-server.jsx and scripts/prerender.mjs — XS
- Add tests/jsonld.test.mjs validating the structure of each emitted block — S

## Phase 5 — Sitemap lastmod + IndexNow (S)
- Emit lastmod for every page (zone, comune, archive, static) in the sitemap writer inside scripts/prerender.mjs — S
- Record the lastmod override of PROJECT_PROFILE.md PR 2 in PROJECT_PROFILE.md — XS
- Add an IndexNow ping at the end of the daily build (key file from secret; warn, never fail, if absent) in scripts/prerender.mjs or a new scripts/indexnow.mjs — S
- Wire the ping into the daily schedule job in .github/workflows/pages.yml — XS
- Add tests covering sitemap lastmod coverage and the IndexNow warn path — XS

## Phase 6 — /dati-e-fonti page (XS)
- Create src/pagine/dati-e-fonti.jsx single-sourced with the existing /fonti-e-fonti/ content — S
- Register the route in src/percorsi.js and prerender it in scripts/prerender.mjs — XS
- Add the footer link in src/components/Footer.jsx — XS
- Add a test asserting both routes render from the same content source — XS

## Phase 7 — Source PDF monitoring gate (S)
- Create scripts/monitor-fonti.mjs: read-only checks on source PDFs (HTTP 200, checksum, structure), no writes, no automatic import per PR 5 — S
- Store the baseline checksums in a new file under scripts/ — XS
- Gate deploy in .github/workflows/pages.yml: fail loud on 404, checksum or structure change — XS
- Add tests/monitor-fonti.test.mjs with fixture responses for pass/fail paths — XS

## Phase 8 — llms.txt (XS)
- Create public/llms.txt describing the metadata-only dataset and key routes — XS
- Add a test asserting the built dist serves /llms.txt — XS

## Phase 9 — Integrate and verify (S)
- Run the full build trio: vite build, vite build --ssr src/entry-server.jsx, node scripts/prerender.mjs — XS
- Run node --test tests/*.mjs and the checks in .github/workflows/ci.yml until green — XS
- Verify the daily .github/workflows/pages.yml run end-to-end, including the IndexNow warn path and the monitoring gate — S

## Success Criteria
- Every Umbrian comune in data/turni.json has a prerendered /comune/<slug>/ page with today+tomorrow turni, month calendar, coverage window, source PDF links, unique content, self canonical and zone cross-links
- /archivio/<zona>/<aaaa-mm>/ pages exist for every zone-month present in data/turni.json and no others
- BreadcrumbList, Pharmacy and FAQPage JSON-LD appear in prerendered HTML only when derivable and pass tests/jsonld.test.mjs
- sitemap.xml carries lastmod for all pages; the daily build pings IndexNow and warns (not fails) when the key secret is absent
- /dati-e-fonti renders from the same source as /fonti-e-fonti/ and is linked in src/components/Footer.jsx
- pages.yml fails loudly on source PDF 404/checksum/structure change before deploy
- public/llms.txt is served at /llms.txt
- node --test tests/*.mjs and ci.yml are green on the final integrate phase

## Scope
- package.json
- PROJECT_PROFILE.md
- .github/workflows/ci.yml
- .github/workflows/pages.yml
- src/percorsi.js
- src/seo.js
- src/jsonld.js
- src/turni.js
- src/entry-server.jsx
- src/components/Footer.jsx
- src/pagine/
- src/components/
- scripts/prerender.mjs
- scripts/
- tests/
- public/
- data/turni.json

## Safety
- security_sensitive: the IndexNow key must come only from a GitHub secret at build time; never commit the key file or log it; missing key means warn-and-continue, never a failed deploy
- scripts/monitor-fonti.mjs is strictly read-only: no writes to data/, no automatic PDF import (PROJECT_PROFILE.md PR 5)
- Dataset stays metadata-only (PR 4): pages link to source PDFs but never republish their content
- openingHoursSpecification is emitted only when the strict PR 3 rule is fully satisfied, otherwise omitted
- No PII anywhere; robots.txt and sitemap.xml must not expose unpublished routes; prerendered HTML must not inline secret values

## Inputs
- package.json (scripts, Vite 5 / React 18 versions)
- PROJECT_PROFILE.md (binding PR 2 lastmod override to record, PR 3 openingHours rule, PR 4 metadata-only, PR 5 no auto PDF import)
- .github/workflows/ci.yml and .github/workflows/pages.yml (daily schedule, secrets usage)
- src/percorsi.js (route table incl. /turni/<zona>/), src/entry-server.jsx, scripts/prerender.mjs (dist HTML, sitemap.xml, robots.txt, dist/dati/v1/indice.json)
- src/jsonld.js (single JSON-LD builder), src/seo.js (metadata), src/turni.js (coverage helpers), data/turni.json (sole canonical data source)
- src/components/Footer.jsx, public/, tests/

## Outputs
- Prerendered dist HTML for all /comune/<slug>/ and /archivio/<zona>/<aaaa-mm>/ pages
- Updated dist sitemap.xml with lastmod on every page, robots.txt, dist/dati/v1/indice.json
- JSON-LD BreadcrumbList/Pharmacy/FAQPage blocks inside prerendered HTML
- IndexNow ping at the end of the daily pages.yml build
- /dati-e-fonti page plus footer link in the built site
- scripts/monitor-fonti.mjs gate wired into pages.yml with baseline checksums
- public/llms.txt served at /llms.txt
- New tests under tests/ covering all of the above

## Test Plan
- Runner: node --test tests/*.mjs, exercised in ci.yml and locally
- Seams observed per phase: prerendered dist HTML (comune/archive content, self canonical, cross-links, unique content), JSON-LD script blocks inside dist HTML validated by tests/jsonld.test.mjs, sitemap.xml lastmod entries, dist/dati/v1/indice.json, /llms.txt present in dist, monitor script exit codes on 404/checksum/structure fixtures, IndexNow warn path when the key is absent
- Phase 9 re-runs the whole suite plus the full build trio as the integrate-and-verify gate

## Verification
- Local: vite build + vite build --ssr src/entry-server.jsx + node scripts/prerender.mjs, then inspect dist HTML, sitemap.xml, indice.json and llms.txt
- CI: .github/workflows/ci.yml green on tests; daily .github/workflows/pages.yml run verified including monitoring gate and IndexNow warn path
- Code graph not consulted: this port exposes no tools, so the plan is grounded solely in the verified findings and file paths cited above

## Edge Cases
- Comune with no turni today/tomorrow: render the coverage window and next available date instead of an empty block
- Archive month absent from data/turni.json: skip the route entirely, never emit an empty page
- IndexNow key secret absent: warn and continue; the daily build must not fail on the ping
- Source PDF 404, checksum or structure change: fail the pages.yml job before deploy, with no auto-import (PR 5)
- openingHoursSpecification emitted only when the strict PR 3 rule is fully met; otherwise omitted from JSON-LD
