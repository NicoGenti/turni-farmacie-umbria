---
memory: ac221b861564450f
created: 2026-12-31T16:24:38Z
---

# Goal

Continue the existing card `plan-5907044c` on branch `kit/plan-5907044c` (PR #63 open) — no new card, no new branch. Proposed plan id: `plan-ac221b86`. The card at `plan/in-progress/plan-5907044c.md` (synced on main and the kit branch, commits `74eb92b`/`f5e2bb8`/`334fb364`) carries the binding round 1–2 postmortem corrections and the clean Scope of valid paths; the current PR diff is only 2 files, so completion means implementing all 8 phases below.

## Phase 1 — Comune registry data + routes (XS)
- Create `data/comuni-istat.json`: one entry per comune (ISTAT code, slug, display name, zone slug) — target `data/comuni-istat.json` — XS.
- Generate `/comune/<slug>/` routes in `src/percorsi.js` from the registry; unknown slug resolves to 404 — target `src/percorsi.js` — XS.
- Demo when landed: route table emits exactly one page per registry slug; unknown slug rejected.

## Phase 2 — Comune page rendering + prerender (S)
- Implement `src/PaginaComune.jsx` (fill existing placeholders) rendering the comune turni page from registry + existing zone data — target `src/PaginaComune.jsx` — S.
- Wire prerendering so `dist/comune/<slug>/index.html` is emitted for every slug — target `src/percorsi.js` + build entry — S.
- Demo: `dist/comune/<slug>/index.html` exists per slug; spot-check one file's rendered content.

## Phase 3 — Canonicals + comune↔zone cross-links (XS)
- Canonical `<link rel="canonical">` per comune page — target `src/PaginaComune.jsx` — XS.
- Cross-links both directions: comune page → its zone page, zone → comune via the shared route shell — targets `src/PaginaComune.jsx`, `src/percorsi.js` — XS.
- Demo: prerendered HTML contains the canonical and both link directions.

## Phase 4 — JSON-LD schemas (XS)
- Add `BreadcrumbList`, `Pharmacy`, and `FAQPage` builders — target `src/jsonld.js` — XS.
- Inject `<script type="application/ld+json">` blocks into the comune page head — target `src/PaginaComune.jsx` — XS.
- Demo: prerendered HTML parses as valid JSON-LD containing all three types.

## Phase 5 — Archive pages (S)
- Add `/archivio/<zone-slug>/<yyyy-mm>/` routes in `src/percorsi.js` and a page component `src/PaginaArchivio.jsx` (new file inside existing `src/`) — XS.
- Prerender to `dist/archivio/<zone-slug>/<yyyy-mm>/index.html` — build entry — S.
- Demo: at least one archive month page prerendered and reachable from the zone page.

## Phase 6 — Sitemap lastmod + IndexNow (XS)
- Update `pages.yml`: sitemap generation with `lastmod` per URL plus a post-deploy IndexNow ping step — target `.github/workflows/pages.yml` — XS.
- Create `public/llms.txt` with IndexNow key/endpoint instructions — target `public/llms.txt` — XS.
- Demo: a workflow run yields `dist/sitemap.xml` with `lastmod` and fires the IndexNow ping; `llms.txt` is served.

## Phase 7 — dati-e-fonti informativa + source PDF monitoring (S)
- Complete the informativa page content — target `src/dati-e-fonti.md` — XS.
- Add the footer link to the dati-e-fonti page — target `src/footer/Footer.jsx` — XS.
- Implement `scripts/controlla_fonti.mjs` verifying source PDFs against `data/fonti-checksum.json` (bootstrap checksums on first run) — targets `scripts/controlla_fonti.mjs`, `data/fonti-checksum.json` — S.
- Demo: footer link present in prerendered HTML; script exits 0 on checksum match, non-zero on mismatch.

## Phase 8 — Tests + CI wiring (S)
- `tests/comuni.test.js`: registry validity + `/comune/<slug>/` route resolution — XS.
- `tests/pagine-comune.test.js`: prerendered `dist/comune/**` HTML, canonicals, cross-links, JSON-LD — S.
- `tests/archivio.test.js`: `/archivio/<zone-slug>/<yyyy-mm>/` routes + prerendered HTML — XS.
- `tests/fonti.test.js`: `controlla_fonti.mjs` behavior against `data/fonti-checksum.json` — XS.
- Wire all four suites plus `dist/` artifact handling into CI — target `.github/workflows/ci.yml` — S.
- Demo: CI green on PR #63 with all suites passing.

# Success Criteria
- All 8 phases land on `kit/plan-5907044c` via PR #63; no new card or branch is created.
- `dist/comune/<slug>/index.html` and `dist/archivio/<zone-slug>/<yyyy-mm>/index.html` are prerendered; no prerendered HTML is written under `public/`.
- Canonicals, comune↔zone cross-links, and JSON-LD (BreadcrumbList, Pharmacy, FAQPage) appear in emitted HTML.
- `dist/sitemap.xml` carries `lastmod`; `pages.yml` pings IndexNow after deploy; `public/llms.txt` exists.
- Footer links to the dati-e-fonti page; `scripts/controlla_fonti.mjs` + `data/fonti-checksum.json` are operational.
- All four test suites pass in CI (`.github/workflows/ci.yml`).
- Every new committed file lives inside an existing directory and matches the Scope paths below.

# Scope
- data/comuni-istat.json
- data/fonti-checksum.json
- src/percorsi.js
- src/PaginaComune.jsx
- src/PaginaArchivio.jsx
- src/jsonld.js
- src/dati-e-fonti.md
- src/footer/Footer.jsx
- scripts/controlla_fonti.mjs
- public/llms.txt
- .github/workflows/pages.yml
- .github/workflows/ci.yml
- tests/comuni.test.js
- tests/pagine-comune.test.js
- tests/archivio.test.js
- tests/fonti.test.js
- dist/comune/*/index.html
- dist/archivio/*/*/index.html
- dist/sitemap.xml

# Safety
- Work only on `kit/plan-5907044c` / PR #63; never create a branch or card; never create, move, or edit files under `plan/`.
- Prerendered HTML goes to `dist/` only — never `public/`; `public/` receives only `llms.txt` (plus the IndexNow key file if the protocol requires hosting it).
- IndexNow key is public-by-design; any API token goes in GitHub Actions secrets, never in committed files. Task is `security_sensitive: false`.
- Rollback: each phase is independently revertable as commits on the kit branch; phase order below keeps earlier phases green without later ones.
- Do not touch `developer-fixer` or bypass it; implementation happens only through the delegated phase tickets.

# Inputs
- Task spec (slug `plan-ac221b86`): continue card `plan-5907044c`, implement all 8 phases, dist-only prerender, new files only inside existing directories.
- Explorer findings (medium depth, quoted in the delegation): `src/percorsi.js` has `/comune/<slug>/` routes referencing `comuni-istat.json` but not prerender-integrated; `src/PaginaComune.jsx` has canonical/cross-link placeholders; `dist/` lacks comune and archivio pages; `src/jsonld.js` needs BreadcrumbList/Pharmacy/FAQPage; `pages.yml`, `public/llms.txt`, `src/dati-e-fonti.md`, `src/footer/Footer.jsx`, `scripts/controlla_fonti.mjs`, `data/fonti-checksum.json`, the four test files, and `.github/workflows/ci.yml` all require verification/implementation.
- Card `plan/in-progress/plan-5907044c.md` (commits `74eb92b`, `f5e2bb8`, `334fb364` on main and kit branch) — binding postmortem corrections and valid-path Scope.
- PR #63 (open), current diff only 2 files.
- `.context/DESIGN-RULES.md` — consult when present; rules touched: routing/prerender (Phases 1–2), metadata/SEO (Phases 3–4), workflow/CI (Phases 6, 8), content pages (Phase 7).
- Lessons slice (`.context/decisions.md`, `.context/issues.md`, `plan/complete/`) — none supplied in this port; recorded as a gap, not re-run.

# Outputs
- Modified: `src/percorsi.js`, `src/PaginaComune.jsx`, `src/jsonld.js`, `src/footer/Footer.jsx`, `.github/workflows/pages.yml`, `.github/workflows/ci.yml`.
- New (inside existing directories): `data/comuni-istat.json`, `data/fonti-checksum.json`, `src/PaginaArchivio.jsx`, `src/dati-e-fonti.md`, `scripts/controlla_fonti.mjs`, `public/llms.txt`, `tests/comuni.test.js`, `tests/pagine-comune.test.js`, `tests/archivio.test.js`, `tests/fonti.test.js`.
- Build artifacts: `dist/comune/<slug>/index.html`, `dist/archivio/<zone-slug>/<yyyy-mm>/index.html`, `dist/sitemap.xml` with `lastmod`.
- Plan body: `.context/plan-body-plan-ac221b86.md` (proposed id `plan-ac221b86`, title "Continue card plan-5907044c: comuni, JSON-LD, archivio, fonti (PR #63)", owner/executor per orchestrator dispatch).

# Test Plan
Seams are public boundaries only — routes, emitted HTML/XML, CLI exit codes, workflow behavior — never internals:
- Phase 1: `/comune/<slug>/` resolves for every registry slug; unknown slug 404s — observed via `tests/comuni.test.js`.
- Phase 2: `dist/comune/<slug>/index.html` exists per slug and contains the comune name/turni — `tests/pagine-comune.test.js`.
- Phase 3: canonical `link` and zone↔comune anchor hrefs present in emitted HTML — `tests/pagine-comune.test.js`.
- Phase 4: `application/ld+json` script blocks parse and include BreadcrumbList, Pharmacy, FAQPage — `tests/pagine-comune.test.js`.
- Phase 5: `/archivio/<zone-slug>/<yyyy-mm>/` routes resolve and `dist/archivio/.../index.html` is emitted — `tests/archivio.test.js`.
- Phase 6: `dist/sitemap.xml` has `lastmod` per URL; `pages.yml` contains the IndexNow step; `public/llms.txt` is fetchable — workflow-level check on PR runs.
- Phase 7: footer href to the dati-e-fonti page in emitted HTML; `node scripts/controlla_fonti.mjs` exits 0 on match and non-zero on a tampered checksum — `tests/fonti.test.js`.
- Phase 8: `ci.yml` runs all four suites and handles the `dist/` artifact; green on PR #63.

# Verification
- Each phase's executor demonstrates the tracer bullet above; the orchestrator verifies by reading emitted `dist/` files, running the test suites, and reviewing the `pages.yml`/`ci.yml` diffs on PR #63.
- Cross-check: grep one prerendered comune page and one archive page for canonical, JSON-LD, cross-links, and footer link.
- Final gate before closing the card: PR #63 diff covers every Scope path, CI is green, no committed file falls outside Scope, and no prerendered HTML exists under `public/`.

# Edge Cases
- Unknown comune slug → 404, no prerendered file; archive month with no data → empty-state page or skipped month (decide in Phase 5, keep consistent across zones).
- Registry slugs must be unique and collision-free with existing routes — enforced in `tests/comuni.test.js`.
- IndexNow key file must be publicly fetchable; keep it in `public/` only if the card Scope allows, otherwise document it in `llms.txt`.
- `data/fonti-checksum.json` bootstraps on first run; `tests/fonti.test.js` must pin a fixture, never live PDFs.
- Phase order minimizes cross-module churn (data/routes → page → links → JSON-LD → archive → infra → content → tests); rebase the kit branch onto main first if commits `74eb92b/f5e2bb8/334fb364` conflict.
