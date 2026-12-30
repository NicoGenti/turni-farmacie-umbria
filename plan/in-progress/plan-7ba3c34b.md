---
memory: 7ba3c34b055742ee
created: 2026-12-30T18:37:57Z
---

# Goal

Fix the failing CI and Pages workflows of `NicoGenti/turni-farmacie-umbria` so that CI and GitHub Pages are green on `main`, per card `plan-d998c437` (already in `plan/in-progress/`).

## Phase 1 — Fix dataset path and build pipeline (XS)
- Edit `scripts/dividi_dataset.py`: replace the hard-coded `"dataset.json"` root path with `"data/turni.json"` (finding 2/6).
- `grep` the repo for any other reference to `dataset.json` to avoid leaving a stale path behind.
- Verify `package.json`: the `build` script chain (`prebuild` → `python3 scripts/dividi_dataset.py`, then the bundler) and confirm the output directory `dist/chunks` is the intended target (finding 7); adjust only if the build config contradicts it.
- Local check: `python3 scripts/dividi_dataset.py` exits 0, then `npm run build` exits 0 and `dist/chunks` exists.

## Phase 2 — Repair `ci.yml` smoke job and Node pinning (XS)
- In `.github/workflows/ci.yml`, add an `actions/setup-python` step (e.g. `python-version: '3.x'`) in the `smoke` job before the step that runs the build (finding 1).
- Pin `node-version: '22'` via `actions/setup-node` in every job of `ci.yml` to remove the Node 20 deprecation warnings (finding 3).

## Phase 3 — Modernize `pages.yml` (S)
- Replace the `example.com` URL in the post-deploy-check step with the real production domain (confirm it from the repo's Pages settings / custom domain before editing) (finding 4).
- Bump `actions/checkout` and `actions/setup-node` to `v4`, set `node-version: '22'`, enable npm cache, and switch the install step to `npm ci` (requires `package-lock.json` to be committed) (finding 5).
- Evaluate and adopt the official Pages actions (`actions/configure-pages`, `actions/upload-pages-artifact`, `actions/deploy-pages`) if the current deploy mechanism is non-standard; otherwise keep the existing deploy step and only apply the fixes above.
- Pin Node 22 here as well to kill the Node 20 deprecation warning on this workflow too (task item 4).

## Phase 4 — Verify green on `main` (XS)
- Push/merge the changes to `main` and watch `gh run list --workflow=ci.yml --branch=main` and `--workflow=pages.yml`: all jobs green, no Node 20 deprecation warnings in logs.
- Confirm the Pages post-deploy check returns HTTP 200 on the real domain and the deployed site loads.

## Success Criteria
- `npm run build` exits 0 locally and in CI; `dist/chunks` is produced.
- `smoke` job in `.github/workflows/ci.yml` contains an `actions/setup-python` step.
- Both workflows pin Node 22; no Node 20 deprecation warnings in any run logs.
- `pages.yml` post-deploy-check targets the real domain, uses checkout/setup-node v4 + Node 22 + `npm ci`.
- CI and Pages workflows both green on `main`.

## Scope
- In scope: `scripts/dividi_dataset.py`, `package.json` (verify/adjust build script only), `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and `package-lock.json` presence for `npm ci`.
- Structural impact: primary files are the two workflow YAMLs and the Python prebuild script; affected dependents are the `prebuild`/`build` npm script chain and the Pages deploy job; test surface is CI run logs plus local build output. Phase order above minimizes churn: code fix first, then CI, then Pages, then end-to-end verification.
- Out of scope: application logic, dataset contents, plan-board files (`plan/`), and any refactor beyond the listed fixes.

## Safety
- No secrets are touched; workflows only read repo contents and public runner images.
- Only the four files above are modified; no new dependencies are added.
- Rollback is a plain `git revert` of the fix commits; no destructive operations (no force-push, no workflow deletion).
- Do not edit or move anything under `plan/`; the orchestrator owns the board.

## Inputs
- Exploration findings 1–7 (ci.yml missing setup-python; `dividi_dataset.py` wrong path; Node 20 deprecation; pages.yml example.com URL; pages.yml old action versions / missing `npm ci`; `package.json` build verification).
- Files: `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, `scripts/dividi_dataset.py`, `package.json`, `data/turni.json`.
- `.context/DESIGN-RULES.md` if present in the repo (not confirmed by exploration); `.context/decisions.md`, `.context/issues.md`, `plan/complete/` lessons if supplied by the orchestrator.
- Not verified by exploration: actual contents of `plan/in-progress/plan-d998c437`, lockfile presence, generated files — Phase 1/3 checks cover these.

## Outputs
- Modified `scripts/dividi_dataset.py` reading `data/turni.json`.
- Modified `.github/workflows/ci.yml` (setup-python in smoke job, Node 22 pins).
- Modified `.github/workflows/pages.yml` (real domain, v4 actions, Node 22, `npm ci`, official Pages action if adopted).
- Verified `package.json` build chain targeting `dist/chunks`.
- Green CI and Pages runs on `main` (screenshots/`gh run` output as evidence).

## Test Plan
- Phase 1 seam: process exit codes and filesystem — `python3 scripts/dividi_dataset.py` exit 0; `npm run build` exit 0; `dist/chunks` non-empty after build.
- Phase 2 seam: workflow run logs — smoke job log shows `actions/setup-python` completed and Node 22 in use; no "Node 20 is deprecated" warning lines.
- Phase 3 seam: Pages workflow run log and HTTP — deploy job succeeds; post-deploy-check `curl` to the real domain returns 200; log shows `npm ci` and Node 22.
- Phase 4 seam: `gh run list --branch=main` shows `completed`/`success` for both workflows; YAML validity checked via `actionlint` or the Actions UI parse before pushing.

## Verification
- Local: run the Phase 1 commands and assert exit 0 + `dist/chunks` exists.
- Remote: after merge to `main`, `gh run watch` for `ci.yml` and `pages.yml`; confirm all jobs green and warning-free; `curl -I <real-domain>` returns 200 from the post-deploy check.
- Cross-check: `grep -rn "dataset.json" --exclude-dir=node_modules --exclude-dir=dist .` returns no stale references; `grep -n "node-version" .github/workflows/*.yml` shows `'22'` everywhere.

## Edge Cases
- `dataset.json` may be referenced in other scripts/docs — grep before finalizing Phase 1.
- `npm ci` fails if `package-lock.json` is missing or out of sync — verify in Phase 3; if absent, commit a fresh lockfile first.
- The real production domain must be confirmed from repo Pages settings; do not guess it when editing `pages.yml`.
- `prebuild` output may write into `dist/` — ensure generated chunks are gitignored so CI artifacts stay clean.
- If the official Pages action migration changes the deploy URL semantics, keep the post-deploy-check pointing at the custom domain, not the default `*.github.io` URL.
