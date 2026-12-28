# Farmacie di turno in Umbria

Interfaccia moderna per consultare i **turni delle farmacie in Umbria**: l'utente sceglie
il comune (o la zona) e il giorno, e vede subito **quale farmacia è aperta**, con orari,
indirizzo, telefono e indicazioni stradali.

I dati sono estratti dai PDF ufficiali pubblicati da
[Federfarma Umbria](https://www.umbria.federfarma.it/Home/Servizi-al-cittadino/Turni-farmacie.aspx).

## Perché

Sul sito Federfarma i turni sono pubblicati come elenco di PDF divisi per comune e periodo:
per sapere quale farmacia è aperta in un giorno specifico bisogna individuare il PDF giusto,
scaricarlo e leggere tabelle. Questa app ribalta il flusso: **prima la risposta, poi la fonte**.

## Funzionalità

- **Ricerca per comune** (testo) o per **zona** (elenco delle 36 zone/provincia)
- **Data libera** con scorciatoie *Oggi / Domani / Prossimo sabato*
- **Card farmacia** con orario, indirizzo, pulsante **Chiama** (`tel:`) e **Indicazioni stradali** (Maps)
- Distinzione tra **turno diurno, notturno, festivo, reperibilità, farmacie in appoggio**
- **Calendario mensile** con numero dei turni visibile, indicatori non affidati al solo colore e label accessibili
- **Web app manifest** con icone locali e theme color per l'aggiunta alla schermata Home
- **Fonti ufficiali sempre accessibili**: ogni zona mostra i PDF Federfarma di riferimento
- Ambiti non digitalizzati contrassegnati **`solo_pdf`**: l'app lo dichiara e rimanda al PDF, senza inventare dati
- **Link condivisibili**: zona e data sono nell'URL (`?zona=…&data=…`) e un'apertura diretta ripristina la vista
- **Prima la risposta** (issue #31): su mobile il pannello di ricerca è compatto e collassabile (riepilogo «zona · data» con pulsante *Modifica*), così i risultati sono visibili senza scroll; su desktop resta esteso di default
- **Condividi**: pulsante accanto ai risultati che usa `navigator.share` con fallback copia dell'URL negli appunti
- **Nessuno storage persistente** (issue #51): zona e data restano nell'URL; all'avvio la chiave legacy `ultimaZona` viene rimossa senza leggerla. Nessun cookie analytics/marketing e nessun altro `localStorage` o `sessionStorage`
- Mobile-first, target touch ≥ 44 px, label e `aria-live` per screen reader

## Stack

React 18 + Vite 5 + Tailwind CSS 3. Il dataset canonico resta in `data/turni.json`; prima di
sviluppo, test e build, `scripts/dividi_dataset.py` genera l'indice `data/indice.json` e un chunk
per zona in `data/ambiti/` (file generati, non committati). All'avvio l'app scarica solo indice e
zona selezionata, con skeleton di caricamento e nessuna richiesta esterna a runtime.
Font Source Sans 3 **self-hosted** (SIL OFL 1.1, in `src/assets/fonts/`): nessuna richiesta a servizi esterni a runtime.

## Privacy e servizi esterni

- Inventario verificato dai test sulla build in `vite preview`: nessun cookie o storage
  persistente dopo la rimozione della chiave legacy, nessuna richiesta a terze parti prima
  dell'interazione e dopo ricerca/cambio zona. Nessun banner, analytics, pixel, chat, embed o
  font remoto.
- Google Maps e i PDF Federfarma sono link esterni attivati solo dall'utente, con
  `rel="noreferrer"`; non sono embed e non richiedono click-to-load.
- GitHub Pages può registrare l'IP del visitatore nei log di sicurezza. Contratto/DPA,
  conservazione e trasferimenti extra-UE devono essere verificati prima di pubblicare le
  informative.
- Il footer condiviso mostra Privacy policy e Cookie policy in ogni stato. **Ramo 2 bloccato**:
  le pagine e i testi legali non sono ancora pubblicati perché mancano gli input del titolare
  elencati in issue #51. La persistenza introdotta da issue #31 è stata rimossa.

## Design system

La direzione «civic minimal», i token semantici colore/tipografia/spazi e gli anti-pattern sono
documentati in [`design-system/turni-farmacie/MASTER.md`](design-system/turni-farmacie/MASTER.md).
I valori CSS sono in `src/index.css` e le utility Tailwind in `tailwind.config.js`; i componenti
usano token come `bg-surface`, `text-content`, `bg-action` e `p-card` invece di classi raw.

## Avvio

```bash
npm install
npm run dev        # sviluppo
npm run build      # build di produzione in dist/

npm test           # test unitari/di regressione e di sicurezza (node:test, zero dipendenze)
npm run test:py    # test di sicurezza della pipeline Python (unittest, solo stdlib)
npm run test:smoke # smoke test Playwright sulla build (richiede npx playwright install chromium)
```

## Test

| File | Cosa copre |
|---|---|
| `tests/logica.mjs` | Query dei turni, range inclusivi/esclusivi (proprietà su tutto il dataset), equivalenza dei chunk con il dataset canonico, integrità, formattazione date, copertura annuale |
| `tests/sicurezza.mjs` | Injection negli URL (`tel:`, Maps), sink DOM pericolosa assenti, `rel=noreferrer` sui link esterni, solo rimozione della chiave legacy nello storage, fonti su host ufficiale, nessuna risorsa remota, scan di segreti e prompt injection |
| `tests/test_dividi_dataset.py` | Generazione di indice e chunk per zona, suddivisione per anno oltre soglia, rimozione dei chunk obsoleti, validazione degli ID usati nei path |
| `tests/test_pipeline_security.py` | Validazione degli href delle fonti (casi ostili), controlli statici sugli script (no `shell=True`, `eval`, `pickle`; subprocess solo con args in lista), segreti |
| `tests/test_importa_turni.py` | Tool di import amministrato (issue #25): formati canonici JSON/CSV, migrazione ID, preview del diff, conferma atomica, concorrenza, idempotenza, ripristino, round-trip |
| `tests/smoke.mjs` | Rendering mobile/desktop, ricerca, chunk di zona, payload < 500 KB, `solo_pdf`, calendario, assenza di cookie/storage e richieste esterne, rimozione legacy, deep link, footer in ogni stato, zero errori JS |

## Dati

| File | Contenuto |
|---|---|
| `data/turni.json` | Dataset canonico: 36 ambiti, ~11.400 turni strutturati (ognuno con `id` UUID persistente e `annoRiferimento`), fonti PDF, note |
| `data/indice.json`, `data/ambiti/` | Indice e chunk per zona generati da `scripts/dividi_dataset.py` (le zone oltre 400 KB sono suddivise per anno); gitignored e rigenerati prima di dev, test e build |
| `data/report.md` | Report di estrazione: copertura per ambito, righe non parsate, validazioni, correzioni di refusi delle fonti |
| `data/importi/storico.json` | Storico degli import amministrati: file, hash SHA-256, conteggi e diff prima/dopo per record |
| `scripts/` | Pipeline riproducibile di download ed estrazione dai PDF + tool CLI di import amministrato |

### Import amministrato dei turni (issue #25)

L'aggiornamento annuale dei turni avviene con il tool CLI `scripts/importa_turni.py`
(flusso **staging → preview del diff → conferma atomica → commit → PR**), senza backend
hosted: decisione e contratto dati in [`PROJECT_PROFILE.md`](PROJECT_PROFILE.md).
Ogni record ha un `id` UUID persistente univoco nell'ambito; `annoRiferimento` è un
metadato di importazione e non fa parte dell'identità. Nessuna cancellazione automatica:
un file parziale non elimina i turni esistenti. Dettagli e formato canonico in
[`scripts/README.md`](scripts/README.md#import-amministrato-dei-turni-issue-25).

### Come sono stati prodotti i dati

1. Download della pagina "Turni farmacie" e di tutti gli 87 PDF collegati.
2. Estrazione del testo (PyMuPDF) e parsing con parser specifici per ogni famiglia di formato
   (elenchi festivi annuali, rotazioni settimanali, tabelle giornaliere, griglie mensili, distretti).
3. **Validazione automatica**: ogni record con il giorno della settimana esplicito è controllato
   contro il calendario reale; per le griglie mensili è verificata la copertura di ogni giorno.
4. Deduplicazione dei record identici provenienti da PDF sovrapposti.

**26 PDF sono scansioni** il cui OCR produce errori sui nomi delle farmacie: per quei documenti
(i 5 ambiti `solo_pdf` e le fonti 2026 di alcuni ambiti parziali) l'app mostra il link al PDF
invece di dati non affidabili. Dettagli in `data/report.md`.

> **Disclaimer**: i dati sono estratti automaticamente dai PDF ufficiali. Prima della pubblicazione
> verificarli contro le fonti. In caso di dubbio fa sempre fede il PDF Federfarma.

## CI (GitHub Actions)

`.github/workflows/ci.yml` esegue **a ogni push e pull request**: test JS (`npm test`), test Python
(`npm run test:py`), build di produzione e smoke test Playwright (`npm run test:smoke`), inclusi
i controlli privacy statici e browser. Permessi minimi (`contents: read`).

## Pubblicazione con GitHub Pages

`.github/workflows/pages.yml` testa e pubblica il sito **a ogni push su `main`** (o manualmente con
`workflow_dispatch`). Prima di caricare l'artefatto esegue anche i controlli privacy e lo smoke
test Playwright: un loro fallimento blocca il deploy. Per attivarlo serve un'impostazione una tantum:
**Settings → Pages → Build and deployment → Source: "GitHub Actions"**.

Al primo deploy il sito sarà pubblicato su `https://nicogenti.github.io/turni-farmacie-umbria/`.
L'app è una SPA statica con asset relativi (`base: './'` in `vite.config.js`) e dataset diviso in
indice e chunk per zona generati durante la build: funziona sotto il path del repository senza
alcuna configurazione aggiuntiva.

> **Attenzione**: il merge su `main` pubblica il sito **in modo pubblico**. Prima di pubblicare
> verificare i dati contro i PDF ufficiali (vedi disclaimer sopra).

## Struttura

```
data/            dataset JSON + report di estrazione
scripts/         pipeline di estrazione (Python)
src/
  App.jsx        layout e stato
  turni.js       query sui turni, formattazione, utility
  storage.js     rimozione della sola chiave legacy ultimaZona
  components/    SearchPanel, Results, Calendar, AmbitoDetails, Footer
tests/           test unitari, di sicurezza e smoke test
.github/workflows/  CI (test a ogni push) e deploy GitHub Pages
```
