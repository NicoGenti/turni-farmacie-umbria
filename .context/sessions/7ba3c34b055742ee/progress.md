request: Completa la card plan-d998c437 (già presente in plan/in-progress/): correggi gli errori CI del repository NicoGenti/turni-farmacie-umbria.
1. "npm run build" fallisce (exit 1): il prebuild "python3 scripts/dividi_dataset.py" apre "dataset.json" nella root, che non esiste; il dataset reale è "data/turni.json". Correggi il percorso e verifica l'output dir "dist/chunks".
2. Nel job "smoke" di .github/workflows/ci.yml manca actions/setup-python: aggiungilo.
3. In .github/workflows/pages.yml: post-deploy-check punta a example.com invece del dominio reale; aggiorna checkout/setup-node a v4 con Node 22, usa "npm ci", valuta l'azione ufficiale Pages.
4. Elimina i warning di deprecazione Node 20 pin-nando Node su entrambi i workflow.
Obiettivo: CI e Pages verdi su main.
