---
memory: b3976fa0796645bc
created: 2026-12-31T13:50:08Z
---

# Goal
Complete the remaining implementation of the existing card `plan-5907044c` on branch `kit/plan-5907044c` (PR #63 open) per the revised card body at `plan/in-progress/plan-5907044c.md` (commit `74eb92b`). No new card, no new branch; the current PR diff is only 2 files and must be extended in place. Binding corrections from the round 1–2 postmortem: prerendered HTML goes to `dist/` via `scripts/prerender.mjs` (never `public/`, never committed), no new directories (new files only inside existing `src/pagine/`, `scripts/`, `tests/`, `data/`, `public/` root), revert the cosmetic ellipsis change, and fold `tests/percorsi.test.mjs` into `tests/percorsi.mjs` then delete it.

## Phase 1 — Comune routes and pages (S)
- Revert the cosmetic ellipsis change in the affected UI string (file touched by the 2-file PR diff), XS.
- Add comune route pages under `src/pagine/` (one page module per comune route pattern), backed by data in `data/`, S.
- Wire `scripts/prerender.mjs` so comune pages emit HTML into `dist/` only (never `public/`, never committed), XS.
- Demo: `node scripts/prerender.mjs` produces `dist/<comune>.html` for each comune in `data/`.

## Phase 2 — Canonicals and cross-links (S)
- Add canonical URL helper in `src/lib/` used by every page in `src/pagine/`, XS.
- Add cross-link component in `src/components/` linking comune pages ↔ farmacia pages ↔ archive, XS.
- Demo: rendered pages in `dist/` carry correct `<link rel="canonical">` and cross-link anchors.

## Phase 3 — JSON-LD with FAQPage (S)
- Add JSON-LD builder in `src/lib/` emitting `FAQPage` schema per comune page, XS.
- Inject the `<script type="application/ld+json">` block from the page modules in `src/pagine/`, XS.
- Demo: `dist/` HTML contains valid FAQPage JSON-LD (parse-check in tests).

## Phase 4 — Archive pages (S)
- Add archive route pages under `src/pagine/` driven by `data/` turni archives, S.
- Include archive pages in `scripts/prerender.mjs` `dist/` output, XS.
- Demo: `dist/archivio/...` pages exist and are linked from comune pages (Phase 2 cross-links).

## Phase 5 — Sitemap lastmod + IndexNow + llms.txt (S)
- Extend sitemap generation in `scripts/` to emit `public/sitemap.xml` with accurate `lastmod` from `data/` timestamps, XS.
- Add IndexNow notification script in `scripts/` (key file at `public/` root, POST on deploy), XS.
- Generate `public/llms.txt` at `public/` root from `data/` + route list, XS.
- Demo: `public/sitemap.xml`, `public/llms.txt` present; IndexNow script dry-run logs payload.

## Phase 6 — dati-e-fonti page + footer (S)
- Add `dati-e-fonti` page under `src/pagine/` listing data sources and fonts from `data/`, XS.
- Add/extend footer component in `src/components/` with link to dati-e-fonti on all pages, XS.
- Demo: footer link present in every `dist/` page; dati-e-fonti page prerendered.

## Phase 7 — Source PDF monitoring: `scripts/controlla_fonti.mjs` (S)
- Implement `scripts/controlla_fonti.mjs`: fetch source PDFs listed in `data/`, compare hash/last-modified, report changes, non-zero exit on drift, XS.
- Add npm script entry in `package.json`, XS.
- Demo: `node scripts/controlla_fonti.mjs` exits 0 on unchanged sources, 1 on simulated change.

## Phase 8 — Tests and CI wiring (S)
- Fold `tests/percorsi.test.mjs` into `tests/percorsi.mjs` and delete `tests/percorsi.test.mjs`, XS.
- Extend `tests/percorsi.mjs` to cover new routes, canonicals, JSON-LD, archive, sitemap/llms.txt, footer seams, XS.
- Wire `package.json` scripts (test, prerender, controlla_fonti) and `.github/workflows/` CI to run tests + prerender + controlla_fonti on PR #63, XS.
- Demo: CI green on `kit/plan-5907044c`; `npm test` passes locally.

# Success Criteria
- All 8 phases of the revised card implemented on `kit/plan-5907044c`; PR #63 diff extended beyond the current 2 files; no new card/branch created.
- `node scripts/prerender.mjs` emits all page HTML into `dist/` only; `dist/` is git-ignored and never committed; nothing new written under `public/` except root files (`sitemap.xml`, `llms.txt`, IndexNow key).
- No new directories created; new files only in `src/pagine/`, `scripts/`, `tests/`, `data/`, `public/` root.
- Ellipsis cosmetic change reverted; `tests/percorsi.test.mjs` deleted and merged into `tests/percorsi.mjs`.
- Every page has canonical, cross-links, FAQPage JSON-LD; sitemap has correct `lastmod`; IndexNow + `llms.txt` wired; footer links dati-e-fonti; `scripts/controlla_fonti.mjs` monitors source PDFs.
- `npm test` and CI workflow on PR #63 pass.

# Scope
- src/pagine/**
- src/components/**
- src/lib/**
- scripts/**
- tests/**
- data/**
- public/**
- package.json
- .github/workflows/**
- plan/in-progress/plan-5907044c.md

# Safety
- Never write prerendered HTML to `public/` or commit `dist/`; `dist/` stays a build artifact (git-ignored).
- No new directories anywhere; new files only inside existing `src/pagine/`, `scripts/`, `tests/`, `data/`, and `public/` root.
- Do not create a new card, branch, or PR; work only on `kit/plan-5907044c` / PR #63.
- `scripts/controlla_fonti.mjs` must be read-only against remote sources (no writes to `data/` from the script; report-only with exit code).
- IndexNow key file lives at `public/` root only; no secrets committed — key value is the public key hash, endpoint URLs from config in `data/` or env.

# Inputs
- Task spec for slug `plan-b3976fa0` (8 phases, binding corrections).
- Revised card body `plan/in-progress/plan-5907044c.md` (commit `74eb92b`) — binding source for phase definitions.
- Explorer findings: `src/pagine/`, `scripts/prerender.mjs`, `scripts/controlla_fonti.mjs`, `tests/percorsi.mjs`, `tests/percorsi.test.mjs`, `data/`, `public/`, `src/components/`, `src/lib/`, `package.json`, `.github/workflows/`, `README.md`.
- `.context/DESIGN-RULES.md` when present (rules touched: prerender-to-dist, no-new-directories, no-committed-generated-files, test-folding).
- Recalled lessons: `.context/decisions.md`, `.context/issues.md`, `plan/complete/` (round 1–2 postmortem corrections as restated in the task spec).

# Outputs
- Extended PR #63 on `kit/plan-5907044c`: comune/archive/dati-e-fonti pages in `src/pagine/`, helpers in `src/lib/`, components in `src/components/`, data in `data/`.
- `scripts/prerender.mjs` emitting to `dist/`; `scripts/controlla_fonti.mjs`; sitemap/IndexNow/llms.txt generation in `scripts/` with outputs at `public/` root.
- `tests/percorsi.mjs` expanded (legacy `tests/percorsi.test.mjs` removed); `package.json` scripts; CI workflow in `.github/workflows/`.
- Updated plan body only via `plan-writer` (this planner does not touch the board).

# Test Plan
- Seams (public boundaries, not internals): HTTP routes for comune/archive/dati-e-fonti pages; `<link rel="canonical">` and cross-link anchors in served/prerendered HTML; `application/ld+json` FAQPage blocks in page HTML; `public/sitemap.xml` lastmod values; `public/llms.txt` content; footer link presence; `dist/` output of `scripts/prerender.mjs`; exit codes/stdout of `scripts/controlla_fonti.mjs`; `npm test` runner.
- `tests/percorsi.mjs` asserts route → prerendered file mapping, canonical correctness, JSON-LD parse + FAQPage type, sitemap lastmod against `data/` timestamps, llms.txt presence, footer link.
- CI workflow runs `npm test`, `node scripts/prerender.mjs` (verify `dist/` only, nothing in `public/`), and `node scripts/controlla_fonti.mjs` on PR #63.

# Verification
- `npm test` green locally and in CI on `kit/plan-5907044c` (PR #63).
- `node scripts/prerender.mjs` then inspect `dist/`: all pages present, canonical/JSON-LD/cross-links/footer verified in HTML; `git status` shows no `dist/` or generated `public/` HTML tracked.
- `node scripts/controlla_fonti.mjs` exits 0 on current sources; simulated drift exits non-zero.
- Manual spot-check of PR #63 diff: ellipsis revert present, `tests/percorsi.test.mjs` gone, no new directories (`git diff --name-only` path check).

# Edge Cases
- Comune names with accents/URL-unsafe chars: canonical + route slug must agree (test in `tests/percorsi.mjs`).
- `lastmod` missing in `data/` entries: sitemap falls back to file mtime, flagged in output.
- IndexNow endpoint unreachable in CI: script must warn, not fail the build (monitoring is advisory; `controlla_fonti.mjs` drift is the hard gate).
- Prerender must be idempotent: re-running overwrites `dist/` cleanly without touching `public/`.
- Folding `tests/percorsi.test.mjs` must not drop any existing assertions; diff the merged file before deleting the legacy one.
