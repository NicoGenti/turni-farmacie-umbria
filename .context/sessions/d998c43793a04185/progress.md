request: Analizza e correggi gli errori CI del repository NicoGenti/turni-farmacie-umbria. Errori riscontrati sui run recenti (CI #241-265, Pages #136-145, main, ultimo commit 307b639):
1. "npm run build" fallisce con exit code 1 in tutti i job: il prebuild "python3 scripts/dividi_dataset.py" apre "dataset.json" nella root del repo, ma il file non esiste; il dataset reale è "data/turni.json". Correggere il percorso in scripts/dividi_dataset.py (verificare anche l'output dir "dist/chunks").
2. Nel job "smoke" di .github/workflows/ci.yml manca actions/setup-python: aggiungerlo.
3. .github/workflows/pages.yml: il job post-deploy-check punta a example.com invece del dominio reale (canonical, robots.txt, sitemap.xml, /turni/gubbio/, /solo_pdf); aggiornare anche actions/checkout@v2 e actions/setup-node@v2/Node 16 a v4/Node 22, usare "npm ci" invece di "npm install", e valutare l'azione ufficiale GitHub Pages al posto di peaceiris/actions-gh-pages@v3.
4. Avviso: Node 20 deprecato sui runner; checkout@v4 e setup-node@v4 forzati su Node 24.
Obiettivo: riportare CI e Pages verdi su main.
