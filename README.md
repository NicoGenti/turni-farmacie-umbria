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
- **Calendario mensile** con indicazione dei giorni coperti da dati strutturati
- **Fonti ufficiali sempre accessibili**: ogni zona mostra i PDF Federfarma di riferimento
- Ambiti non digitalizzati contrassegnati **`solo_pdf`**: l'app lo dichiara e rimanda al PDF, senza inventare dati
- Mobile-first, target touch ≥ 44 px, label e `aria-live` per screen reader

## Stack

React 18 + Vite 5 + Tailwind CSS 3. Dataset statico in `data/turni.json` (importato nel bundle).
Font Source Sans 3 **self-hosted** (SIL OFL 1.1, in `src/assets/fonts/`): nessuna richiesta a servizi esterni a runtime.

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
| `tests/logica.mjs` | Query dei turni, range inclusivi/esclusivi (proprietà su tutto il dataset), integrità del dataset, formattazione date (inclusi input invalidi), copertura annuale |
| `tests/sicurezza.mjs` | Injection negli URL (`tel:`, Maps), sink DOM pericolosa assenti, `rel=noreferrer` sui link esterni, fonti solo su host ufficiale, nessuna risorsa remota in `index.html`, scan dei segreti e di prompt injection |
| `tests/test_pipeline_security.py` | Validazione degli href delle fonti (casi ostili), controlli statici sugli script (no `shell=True`, `eval`, `pickle`; subprocess solo con args in lista), segreti |
| `tests/smoke.mjs` | Rendering mobile/desktop, flussi di ricerca, stato `solo_pdf`, calendario, data vuota, zero richieste esterne, zero errori JS, link del DOM sicuri |

## Dati

| File | Contenuto |
|---|---|
| `data/turni.json` | Dataset: 36 ambiti, ~3.800 turni strutturati, fonti PDF, note |
| `data/report.md` | Report di estrazione: copertura per ambito, righe non parsate, validazioni, correzioni di refusi delle fonti |
| `scripts/` | Pipeline riproducibile di download ed estrazione dai PDF |

### Come sono stati prodotti i dati

1. Download della pagina "Turni farmacie" e di tutti gli 87 PDF collegati.
2. Estrazione del testo (PyMuPDF) e parsing con parser specifici per ogni famiglia di formato
   (elenchi festivi annuali, rotazioni settimanali, tabelle giornaliere, griglie mensili, distretti).
3. **Validazione automatica**: ogni record con il giorno della settimana esplicito è controllato
   contro il calendario reale; per le griglie mensili è verificata la copertura di ogni giorno.
4. Deduplicazione dei record identici provenienti da PDF sovrapposti.

**26 PDF sono scansioni** il cui OCR produce errori sui nomi delle farmacie: per quei documenti
(i 7 ambiti `solo_pdf` e le fonti 2026 di alcuni ambiti parziali) l'app mostra il link al PDF
invece di dati non affidabili. Dettagli in `data/report.md`.

> **Disclaimer**: i dati sono estratti automaticamente dai PDF ufficiali. Prima della pubblicazione
> verificarli contro le fonti. In caso di dubbio fa sempre fede il PDF Federfarma.

## Struttura

```
data/            dataset JSON + report di estrazione
scripts/         pipeline di estrazione (Python)
src/
  App.jsx        layout e stato
  turni.js       query sui turni, formattazione, utility
  components/    SearchPanel, Results, Calendar, AmbitoDetails
tests/smoke.mjs  smoke test di rendering (Playwright)
```
