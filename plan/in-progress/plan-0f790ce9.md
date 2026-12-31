---
memory: 0f790ce9386748e1
created: 2026-12-31T17:39:27Z
---

# Goal
Implement the FINAL, COMPLETE, VALID plan card `plan/in-progress/plan-ad0532fc.md` (claimed by kit session `ad0532fcd4a44405`) exactly as written: build the React SPA + Vite + custom prerender-into-`dist/` architecture for NicoGenti/turni-farmacie-umbria across 10 phases, in order, ending with tests, PR, review rounds until approval, and green CI. Do NOT create a new plan card, do NOT re-plan, do NOT revise the card.

## Phase 1 — Data foundations (S)
- Create `data/comuni-istat.json`: canonical ISTAT comune list for Umbria — target `data/comuni-istat.json` — S
- Create `data/fonti-checksum.json`: pinned checksums of upstream data sources — target `data/fonti-checksum.json` — S
- Add `tests/comuni.mjs` (comuni data integrity) and `tests/fonti.mjs` (checksum format/coverage) — targets `tests/comuni.mjs`, `tests/fonti.mjs` — XS

## Phase 2 — Routing (S)
- Create `src/percorsi.js`: route table for comune/archivio/informativa pages — target `src/percorsi.js` — S
- Extend `tests/percorsi.mjs` to cover the new routes — target `tests/percorsi.mjs` — XS

## Phase 3 — Comune page (S)
- Create `src/pagine/PaginaComune.jsx` — target `src/pagine/PaginaComune.jsx` — S
- Add `tests/pagine-comune.mjs` — target `tests/pagine-comune.mjs` — XS

## Phase 4 — Archivio page (S)
- Create `src/pagine/PaginaArchivio.jsx` — target `src/pagine/PaginaArchivio.jsx` — S
- Add `tests/archivio.mjs` — target `tests/archivio.mjs` — XS

## Phase 5 — Informativa page (S)
- Create `src/pagine/PaginaInformativa.jsx` — target `src/pagine/PaginaInformativa.jsx` — S
- Extend `tests/seo.mjs` for informativa-page SEO surface — target `tests/seo.mjs` — XS

## Phase 6 — JSON-LD (S)
- Create `src/jsonld.js`: JSON-LD builders injected into pages — target `src/jsonld.js` — S
- Extend `tests/jsonld.mjs` — target `tests/jsonld.mjs` — XS

## Phase 7 — Prerender into dist/ only (S)
- Create `scripts/prerender.mjs`: custom prerender step emitting static HTML into `dist/` and nowhere else — target `scripts/prerender.mjs` — S
- Extend `tests/prerender.mjs` — target `tests/prerender.mjs` — XS

## Phase 8 — Public SEO files (XS)
- Create `public/llms.txt` — target `public/llms.txt` — XS
- Create `robots.txt` — target `robots.txt` — XS
- Extend `tests/seo.mjs` to assert served bytes — target `tests/seo.mjs` — XS

## Phase 9 — Source monitoring (S)
- Create `scripts/controlla_fonti.mjs`: verifies upstream sources against `data/fonti-checksum.json`, fails loudly on drift — target `scripts/controlla_fonti.mjs` — S
- Wire coverage in `tests/fonti.mjs` — target `tests/fonti.mjs` — XS

## Phase 10 — Wiring, tests, PR, CI green (S)
- Wire scripts/dependencies in `package.json` — target `package.json` — XS
- Wire test/build/prerender jobs in `.github/workflows/ci.yml` — target `.github/workflows/ci.yml` — XS
- Wire deploy of prerendered `dist/` in `.github/workflows/pages.yml` — target `.github/workflows/pages.yml` — XS
- Run full suite (`tests/comuni.mjs`, `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/fonti.mjs`, `tests/percorsi.mjs`, `tests/prerender.mjs`, `tests/seo.mjs`, `tests/jsonld.mjs`), open PR, iterate review rounds until approval and CI green — targets all files in Scope — S

## Success Criteria
- All files listed in Scope exist on the kit work branch created from `main`; no other files modified.
- `plan/in-progress/plan-ad0532fc.md` is untouched; no new plan card created.
- `npm test` (per `package.json`) runs all eight test files green.
- Build + `scripts/prerender.mjs` produces prerendered HTML under `dist/` only.
- `public/llms.txt` and `robots.txt` served as static bytes; JSON-LD present in prerendered pages via `src/jsonld.js`.
- PR approved after review rounds; `ci.yml` and `pages.yml` workflows green.

## Scope
- data/comuni-istat.json
- data/fonti-checksum.json
- src/percorsi.js
- src/pagine/PaginaComune.jsx
- src/pagine/PaginaArchivio.jsx
- src/pagine/PaginaInformativa.jsx
- src/jsonld.js
- scripts/prerender.mjs
- dist/
- public/llms.txt
- robots.txt
- scripts/controlla_fonti.mjs
- tests/comuni.mjs
- tests/pagine-comune.mjs
- tests/archivio.mjs
- tests/fonti.mjs
- tests/percorsi.mjs
- tests/prerender.mjs
- tests/seo.mjs
- tests/jsonld.mjs
- package.json
- .github/workflows/ci.yml
- .github/workflows/pages.yml

## Safety
- `plan/in-progress/plan-ad0532fc.md` is read-only input: never edit, move, or normalize it; `plan-writer` owns the board.
- `scripts/prerender.mjs` may write only into `dist/`; any write outside `dist/` is a failure.
- `scripts/controlla_fonti.mjs` is read-only against upstream sources; no credentials or secrets in `data/fonti-checksum.json`, `public/llms.txt`, or `robots.txt`.
- CI workflows (`ci.yml`, `pages.yml`) use least-privilege permissions; no secrets beyond standard `GITHUB_TOKEN` for Pages deploy.
- No scope beyond the Scope list; no new dependencies without a `package.json` entry reviewed in the PR.

## Inputs
- `plan/in-progress/plan-ad0532fc.md` — FINAL/COMPLETE/VALID card, 10 phases, claimed by kit session `ad0532fcd4a44405` (authoritative source for phase content).
- Explorer findings (medium depth) for NicoGenti/turni-farmacie-umbria: all target files listed above currently "Not found" (to be created) except `package.json`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml` (found, require wiring).
- `package.json` — existing scripts/dependencies to extend.
- `.github/workflows/ci.yml`, `.github/workflows/pages.yml` — existing workflows to wire.
- `.context/DESIGN-RULES.md` — if present, binding on all phases; not confirmed by findings.

## Outputs
- Kit work branch from `main` containing exactly the Scope files.
- Green test suite: `tests/comuni.mjs`, `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/fonti.mjs`, plus extensions to `tests/percorsi.mjs`, `tests/prerender.mjs`, `tests/seo.mjs`, `tests/jsonld.mjs`.
- Prerendered static site under `dist/` via `scripts/prerender.mjs`.
- Merged PR with approval and green `ci.yml` / `pages.yml` runs.

## Test Plan
- Seam: route table exported from `src/percorsi.js` — observed by `tests/percorsi.mjs`.
- Seam: rendered page output of `src/pagine/PaginaComune.jsx`, `PaginaArchivio.jsx`, `PaginaInformativa.jsx` — observed by `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/seo.mjs`.
- Seam: JSON-LD blocks emitted through `src/jsonld.js` — observed by `tests/jsonld.mjs`.
- Seam: prerendered HTML tree under `dist/` — observed by `tests/prerender.mjs` (asserts nothing is written outside `dist/`).
- Seam: data contracts of `data/comuni-istat.json` and `data/fonti-checksum.json` — observed by `tests/comuni.mjs`, `tests/fonti.mjs`.
- Seam: served static bytes of `public/llms.txt` and `robots.txt` — observed by `tests/seo.mjs`.
- Seam: `scripts/controlla_fonti.mjs` exit code/stdout on checksum match vs drift — observed by `tests/fonti.mjs`.
- Seam: `package.json` script entry points — observed by running the suite and by `ci.yml`.

## Verification
- `npm test` (wired in `package.json`) executes all eight test files green locally and in `ci.yml`.
- `npm run build` + prerender produces `dist/` with prerendered pages; spot-check JSON-LD and routes in the emitted HTML.
- PR opened from the kit work branch; review rounds resolved; `ci.yml` and `pages.yml` both green on the final commit before merge.

## Edge Cases
- Upstream source drift: `controlla_fonti.mjs` must exit non-zero and name the mismatched checksum in `data/fonti-checksum.json`.
- Prerender must be idempotent and confined to `dist/`; clean `dist/` before each run.
- `robots.txt` placement follows the path listed in findings (`robots.txt`); if Vite serving requires `public/robots.txt`, resolve in Phase 8 without touching other files.
- This planner role produces the plan only; implementation is delegated per the card to kit session `ad0532fcd4a44405` / `developer-fixer` — no code is written here.
- If any Scope file already exists on the work branch (race with another session), stop and escalate rather than overwriting.
