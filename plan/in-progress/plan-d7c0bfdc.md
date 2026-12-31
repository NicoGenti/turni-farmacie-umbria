---
memory: d7c0bfdc6e7d44d0
created: 2026-12-31T14:44:38Z
---

# Goal
Continue the existing card `plan-5907044c` on branch `kit/plan-5907044c` (PR #63 open; current diff is only 2 files). Implement all 8 phases of the revised card (commits `74eb92b`, `f5e2bb8`; Scope now clean paths only). No new card, branch, or PR. Prerendered HTML goes into `dist/` only, never `public/`.

## Phase 1 — Comune routes and pages
- Complete `data/comuni-istat.json` (ISTAT code, slug, name per comune) as the single registry driving routes.
- Implement clean-path routes in `src/routes/comune/**` (e.g. `/comune/<slug>/`) resolving slug → registry entry; unknown slug → 404.
- Implement `src/pagine/PaginaComune.jsx` rendering from the registry.
- Extend `prerender.js` to emit `dist/comune/<slug>/index.html` for every registry entry, output only under `dist/`.
- Seam: one prerendered HTML file per registry entry in `dist/comune/`.

## Phase 2 — Canonicals and cross-links
- Implement canonical URL builder in `src/lib/seo.js` (absolute URL, clean path, consistent trailing slash).
- `PaginaComune.jsx` emits `<link rel="canonical">`; cross-links (home, archive, neighboring comuni) via `src/components/**`.
- Seam: canonical tag present in every `dist/comune/**` HTML.

## Phase 3 — JSON-LD FAQPage
- Implement FAQPage schema generator in `src/lib/json-ld.js`; inject `<script type="application/ld+json">` into the comune page head via `src/lib/seo.js`.
- Seam: parseable JSON-LD with `@type: FAQPage` in prerendered comune HTML.

## Phase 4 — Archive pages
- Implement `src/pages/archivio/**` (archive index + per-period pages) prerendered into `dist/archivio/**`.
- Cross-link each `PaginaComune` to its archive slice and back.
- Seam: `dist/archivio/**` pages exist and are linked from comune pages.

## Phase 5 — Sitemap lastmod + IndexNow + llms.txt
- Sitemap generation emits `sitemap.xml` with `lastmod` derived from data (registry/archive dates), covering comune + archive URLs.
- IndexNow submission logic (key via env/CI secret only) triggered on publish.
- Create `public/llms.txt` describing site structure for LLM discovery.
- Seam: `sitemap.xml` lastmod values, `public/llms.txt` content, IndexNow call (mocked in tests).

## Phase 6 — dati-e-fonti page + footer link
- Write `src/data/dati-e-fonti.md` (data sources, ISTAT attribution, licenses).
- Add link to `/dati-e-fonti/` in `src/layouts/Footer.jsx`; page prerendered into `dist/`.
- Seam: footer `href` to dati-e-fonti present in prerendered HTML.

## Phase 7 — Source PDF monitoring
- Wire `scripts/controlla_fonti.mjs` to fetch source PDFs, compute checksums, compare against `data/fonti-checksum.json` baseline; exit non-zero on drift, `--update` to refresh baseline explicitly.
- Seam: script exit code + drift report; `tests/fonti.mjs` with fixture checksums.

## Phase 8 — Tests + CI wiring
- Implement `tests/comuni.mjs`, `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/fonti.mjs`; extend existing suites; fold `tests/percorsi.test.mjs` into `tests/percorsi.mjs`, then delete the `.test.mjs`.
- Wire `package.json` scripts and `.github/workflows/**` to run tests, `controlla_fonti.mjs`, and a prerender/dist check on PR #63.
- Seam: `npm test` green; CI green on the PR.

# Success Criteria
- All 8 phases land on `kit/plan-5907044c`; PR #63 diff covers every path in Scope (beyond the current 2 files).
- `dist/` contains prerendered comune, archive, and dati-e-fonti HTML; zero generated HTML under `public/`.
- Every comune page ships canonical, FAQPage JSON-LD, and cross-links.
- `sitemap.xml` lastmod reflects data changes; `public/llms.txt` exists; IndexNow wired via secret only.
- Footer links to `/dati-e-fonti/` and the page renders.
- `node scripts/controlla_fonti.mjs` exits 0 against the baseline and detects tampering.
- All `tests/*.mjs` green, `tests/percorsi.test.mjs` removed, CI green on PR #63.

# Scope
- data/comuni-istat.json
- data/fonti-checksum.json
- src/pagine/PaginaComune.jsx
- src/routes/comune/**
- src/pages/archivio/**
- src/lib/seo.js
- src/lib/json-ld.js
- src/components/**
- src/layouts/Footer.jsx
- src/data/dati-e-fonti.md
- scripts/**
- prerender.js
- sitemap.xml
- public/llms.txt
- dist/**
- tests/comuni.mjs
- tests/pagine-comune.mjs
- tests/archivio.mjs
- tests/fonti.mjs
- tests/percorsi.mjs
- tests/percorsi.test.mjs
- tests/**
- .github/workflows/**
- package.json
- README.md

# Safety
- Work only on `kit/plan-5907044c` / PR #63; never create a new card, branch, or PR.
- Prerendered HTML only under `dist/`; never write generated HTML into `public/`.
- IndexNow key only via env var / CI secret; never committed to the repo.
- `data/fonti-checksum.json` baseline changes only via an explicit reviewed `--update` run.
- `security_sensitive: false`; no secrets handled; no changes to `developer-fixer`.

# Inputs
- Card `plan/in-progress/plan-5907044c.md` as revised by commits `74eb92b` and `f5e2bb8` (Scope now clean paths only), on branch `kit/plan-5907044c`, PR #63 (current diff: 2 files).
- Explorer findings (medium depth): existing `src/pagine/PaginaComune.jsx`, `data/comuni-istat.json`, `scripts/controlla_fonti.mjs`, `data/fonti-checksum.json`, `tests/comuni.mjs`, `tests/pagine-comune.mjs`, `tests/archivio.mjs`, `tests/fonti.mjs`, `tests/percorsi.mjs` + `tests/percorsi.test.mjs`, `public/llms.txt`, `prerender.js`, `src/routes/comune/**`, `src/pages/archivio/**`, `src/lib/seo.js`, `src/lib/json-ld.js`, `src/components/**`, `src/layouts/Footer.jsx`, `src/data/dati-e-fonti.md`, `sitemap.xml`, `.github/workflows/**`, `package.json`, `README.md`.
- `.context/DESIGN-RULES.md` when present; lessons from `.context/decisions.md`, `.context/issues.md`, `plan/complete/` (not re-run in this pass).

# Outputs
- Plan body for proposed id `plan-d7c0bfdc` (`.context/plan-body-d7c0bfdc.md`).
- Implementation: prerendered `dist/comune/**`, `dist/archivio/**`, dati-e-fonti HTML; updated `sitemap.xml`, `public/llms.txt`; implemented routes/pages/lib/components/footer; `scripts/controlla_fonti.mjs` + `data/fonti-checksum.json`; test suites; CI workflows; `package.json` scripts; README notes on monitoring.

# Test Plan
- Phase 1 seam: `dist/comune/<slug>/index.html` parity with `data/comuni-istat.json`; `tests/comuni.mjs`.
- Phase 2 seam: `<link rel="canonical">` in dist HTML; `tests/pagine-comune.mjs`.
- Phase 3 seam: parse `<script type="application/ld+json">` from dist HTML, assert `@type FAQPage`; `tests/pagine-comune.mjs`.
- Phase 4 seam: `dist/archivio/**` pages and inbound/outbound links; `tests/archivio.mjs`.
- Phase 5 seam: `sitemap.xml` lastmod values, `public/llms.txt`, mocked IndexNow submission; extend existing suites.
- Phase 6 seam: footer `href="/dati-e-fonti/"` in prerendered HTML.
- Phase 7 seam: `controlla_fonti.mjs` exit code + report against fixture checksums; `tests/fonti.mjs`.
- Phase 8 seam: `npm test` over `tests/*.mjs` (with `percorsi.test.mjs` folded and deleted) plus CI workflow run on PR #63.

# Verification
- `npm test` — all `tests/*.mjs` green; `tests/percorsi.test.mjs` absent.
- Run prerender; confirm `dist/` populated and `grep` finds canonical + FAQPage JSON-LD in `dist/comune/**`.
- `node scripts/controlla_fonti.mjs` exits 0 vs baseline; tampered fixture exits non-zero.
- `git diff` on `kit/plan-5907044c` touches only Scope paths; no generated HTML under `public/`.
- PR #63 CI workflow green.

# Edge Cases
- Unknown comune slug → 404, never a prerendered page.
- Registry entries with missing fields → build fails loudly, no silent skips.
- IndexNow key absent → warn and skip submission; never fail local builds.
- Checksum drift → CI fails until baseline is intentionally refreshed via `--update`.
- Fold of `tests/percorsi.test.mjs` into `tests/percorsi.mjs` keeps every assertion; delete the old file only after the merged suite is green.
