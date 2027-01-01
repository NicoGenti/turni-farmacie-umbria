---
memory: b1812caa7dc344d7
created: 2027-01-01T09:30:14Z
---

## Goal

Implement the FINAL, COMPLETE, VALID plan card `plan/in-progress/plan-05c90404.md` on `main` exactly as written — no new card, no re-plan. Continue PR #64 on branch `kit/plan-0f790ce9` (layer mostly implemented; `data/comuni-istat.json` already corrected to the real 92-comuni ISTAT list in commits `89e39cf`, `e3306e7b`; `tests/comuni.mjs` strengthened) by fixing the CI failure in `Test unitari, sicurezza e build` and the robots.txt placement, then run review rounds until approved and CI green.

## Phase 1
- Add a name-normalization helper in `src/percorsi.js` (NFD accent stripping, curly/straight apostrophe unification, whitespace collapse, casefold) and apply it on both sides of the comune→ambito lookup against `data/comuni-istat.json` names — `src/percorsi.js`, XS.
- Verify the six known failing names resolve to a valid ambito: `Città della Pieve`, `Città di Castello`, `Sant'Anatolia di Narco`, `Giano dell'Umbria`, `Calvi dell'Umbria`, `Monteleone d'Orvieto` — `src/percorsi.js`, XS.

## Phase 2
- Extend `tests/comuni.mjs` with normalization cases for the six names (raw + normalized input forms) and dataset integrity assertions (exactly 92 comuni, unique ISTAT codes) — `tests/comuni.mjs`, XS.

## Phase 3
- Delete the repo-root `robots.txt` (wrong placement; Vite serves `public/`) and create `public/robots.txt` — root `robots.txt`, `public/robots.txt`, XS.
- Confirm `scripts/prerender.mjs` writes `dist/robots.txt` and that prerendered HTML goes only to `dist/`, never `public/`; resolve the double-writer (Vite copies `public/robots.txt` → `dist/robots.txt` while prerender also writes it) so content is identical or single-sourced — `scripts/prerender.mjs`, XS.

## Phase 4
- Run locally the same steps as CI job `Test unitari, sicurezza e build` via `package.json` scripts (unit tests, security audit, build, prerender) — `package.json`, `.github/workflows/test.yml`, S.
- Assert post-build that `dist/robots.txt` exists with expected content, root `robots.txt` is gone, and `vite.config.js` public/out dir assumptions hold — `vite.config.js`, `scripts/prerender.mjs`, XS.

## Phase 5
- Push `kit/plan-0f790ce9`, update PR #64, complete review rounds until approved, and confirm `.github/workflows/test.yml` is green — `.github/workflows/test.yml`, S.

## Success Criteria
- CI job `Test unitari, sicurezza e build` in `.github/workflows/test.yml` is green on `kit/plan-0f790ce9` / PR #64.
- Every one of the 92 comuni in `data/comuni-istat.json` resolves to a valid ambito through `src/percorsi.js`, including the six accent/apostrophe names.
- `robots.txt` is served from `public/robots.txt` (and present as `dist/robots.txt` after build/prerender); no `robots.txt` remains at repo root; no prerendered HTML under `public/`.
- `tests/comuni.mjs` passes and covers the normalization cases.
- PR #64 review approved; plan card `plan/in-progress/plan-05c90404.md` untouched.

## Scope
- src/percorsi.js
- tests/comuni.mjs
- data/comuni-istat.json
- public/robots.txt
- robots.txt
- scripts/prerender.mjs
- .github/workflows/test.yml
- package.json
- vite.config.js

## Safety
- Do not create, move, or modify any plan card; `plan/in-progress/plan-05c90404.md` is FINAL and read-only — implement it, never re-plan it.
- Never commit prerendered HTML or build artifacts to `public/`; generated output stays in `dist/` only.
- Removing the repo-root `robots.txt` is intentional; do not restore it.
- Keep `data/comuni-istat.json` at the corrected 92-comuni ISTAT list (commits `89e39cf`, `e3306e7b`); touch it only if a test proves an actual data error.
- No secrets or credentials in tests or fixtures; the security step of the CI job must stay green.

## Inputs
- Plan card `plan/in-progress/plan-05c90404.md` on `main` (FINAL, COMPLETE, VALID; H2 sections, clean `## Scope`).
- Branch `kit/plan-0f790ce9` (PR #64): commits `89e39cf`, `e3306e7b` (corrected `data/comuni-istat.json`, 92 comuni) and strengthened `tests/comuni.mjs`.
- Explorer findings: `src/percorsi.js` (comune→ambito mapping needing normalization), `tests/comuni.mjs`, `data/comuni-istat.json`, `public/robots.txt`, `dist/robots.txt`, `scripts/prerender.mjs`, `.github/workflows/test.yml`, `package.json`, `vite.config.js`.
- `.context/DESIGN-RULES.md` (when present), `.context/decisions.md`, `.context/issues.md`, and `plan/complete/` lessons slice.

## Outputs
- Normalized comune→ambito lookup in `src/percorsi.js` handling accents and apostrophes.
- Extended normalization + dataset-integrity tests in `tests/comuni.mjs`.
- `public/robots.txt` added, repo-root `robots.txt` deleted, `dist/robots.txt` produced by build/prerender via `scripts/prerender.mjs`.
- Green `Test unitari, sicurezza e build` CI job and approved review on PR #64 / `kit/plan-0f790ce9`.

## Test Plan
- Seam 1 — dataset boundary: `tests/comuni.mjs` asserts `data/comuni-istat.json` contains exactly 92 comuni with unique ISTAT codes and the expected real names.
- Seam 2 — mapping boundary: the exported comune→ambito resolution in `src/percorsi.js` returns a valid ambito for every dataset name, including `Città della Pieve`, `Città di Castello`, `Sant'Anatolia di Narco`, `Giano dell'Umbria`, `Calvi dell'Umbria`, `Monteleone d'Orvieto` in both raw and normalized forms.
- Seam 3 — build artifacts: after `build` + `prerender`, `dist/robots.txt` exists with expected `User-agent`/`Sitemap` content, `public/robots.txt` is the single source, and no HTML files appear under `public/`.
- Seam 4 — CI: `.github/workflows/test.yml` job `Test unitari, sicurezza e build` passes on the branch.

## Verification
- Locally run the `package.json` scripts mirroring CI: unit tests (`tests/comuni.mjs`), security audit, `build`, `prerender`.
- `git status` shows root `robots.txt` deleted, `public/robots.txt` added, and no other changes under `public/`.
- Inspect `dist/robots.txt` content after build/prerender; confirm `vite.config.js` `publicDir`/`outDir` expectations.
- Push the branch, watch `.github/workflows/test.yml` until green, and complete PR #64 review rounds until approved.

## Edge Cases
- Normalization must handle accents in both directions (dataset vs. code literals), curly vs. straight apostrophes, case, and extra whitespace; unknown comuni must fail loudly, never silently map to a wrong ambito.
- `public/robots.txt` is copied to `dist/robots.txt` by Vite while `scripts/prerender.mjs` also writes `dist/robots.txt` — keep contents identical or make prerender the single writer to avoid drift.
- JSON apostrophe escaping in `data/comuni-istat.json` vs. JS string literals in `tests/comuni.mjs` must match after normalization.
- The 92-comuni count assertion must match the corrected dataset exactly; do not loosen it to make tests pass.
- If CI still fails after normalization, re-inspect the failing step in `.github/workflows/test.yml` before expanding scope — escalate rather than inventing new work.
