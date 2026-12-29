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
- **URL pulite e condivisibili** (issue #55): ogni zona ha una pagina propria (`/turni/foligno/`), la data resta nell'URL come `?data=AAAA-MM-GG` e un'apertura diretta ripristina la vista; i vecchi link `?zona=…` vengono reindirizzati all'URL canonica
- **Prima la risposta** (issue #31): su mobile il pannello di ricerca è compatto e collassabile (riepilogo «zona · data» con pulsante *Modifica*), così i risultati sono visibili senza scroll; su desktop resta esteso di default
- **Condividi**: pulsante accanto ai risultati che usa `navigator.share` con fallback copia dell'URL negli appunti
- **Nessuno storage persistente** (issue #51): zona e data restano nell'URL; all'avvio la chiave legacy `ultimaZona` viene rimossa senza leggerla. Nessun cookie analytics/marketing e nessun altro `localStorage` o `sessionStorage`
- **Pagine pre-renderizzate**: home, due province, 36 zone e tre pagine informative sono generate come HTML statico con turni, orari, fonti e metadata già presenti senza JavaScript (issue #55)
- **SEO tecnico**: title, description, canonical e Open Graph specifici per pagina, aggiornati anche durante il cambio zona; `robots.txt` e una sitemap con le sole 42 URL canoniche sono generati a ogni build
- **Contenuti locali** (issue #55): ogni zona mostra i comuni serviti, i turni del giorno e del giorno successivo, il calendario, la copertura temporale dei dati strutturati, note e fonti; gli ambiti `solo_pdf` dichiarano l'assenza di dati invece di inventarli
- **Dati strutturati JSON-LD** (issue #55): ogni pagina statica include un grafo schema.org (`WebSite`, `WebPage`, `BreadcrumbList`, `ItemList`, `Pharmacy`) coerente con il contenuto visibile e le URL canoniche, aggiornato anche durante la navigazione client senza resti della zona precedente; `OpeningHoursSpecification` solo per orari univoci (singolo giorno coperto, formato HH:MM-HH:MM nello stesso giorno)
- Mobile-first, target touch ≥ 44 px, label e `aria-live` per screen reader

## Stack

React 18 + Vite 5 + Tailwind CSS 3. Il dataset canonico resta in `data/turni.json`; prima di
sviluppo, test e build, `scripts/dividi_dataset.py` genera l'indice `data/indice.json` e un chunk
per zona in `data/ambiti/` (file generati, non committati). All'avvio l'app scarica solo indice e
zona selezionata, con skeleton di caricamento e nessuna richiesta esterna a runtime.

La build (`npm run build`) esegue tre passi: build client in `dist/`, build SSR di
`src/entry-server.jsx` in `dist-ssr/` e pre-rendering con `scripts/prerender.mjs`. Il pre-rendering
scrive un `index.html` per ogni URL canonica con il markup già renderizzato, title, description,
canonical, Open Graph e uno `<script id="dati-iniziali" type="application/json">` con i turni
della zona: il browser idrata quel markup senza richiedere il chunk iniziale, e carica i chunk solo
quando si cambia zona. La stessa build scrive `robots.txt` e `sitemap.xml` nella radice di `dist/`.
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

npm test             # test unitari, di routing, sicurezza e contratto dati (node:test, zero dipendenze)
npm run test:py      # test di sicurezza della pipeline Python (unittest, solo stdlib)
npm run test:prerender # verifica dell'HTML pre-renderizzato (dopo npm run build)
npm run test:seo     # canonical, metadata, robots, sitemap e deep link (dopo npm run build)
npm run test:dati    # verifica dell'indice pubblico /dati/v1/indice.json (dopo npm run build)
npm run test:smoke   # smoke test Playwright sulla build (richiede npx playwright install chromium)
npm run test:cambio-giorno # test del cambio giorno: build con PRERENDER_DATA=<ieri> e verifica
                           # dell'idratazione e riallineamento alla data locale del client
```

## Test

| File | Cosa copre |
|---|---|
| `tests/logica.mjs` | Query dei turni, range inclusivi/esclusivi (proprietà su tutto il dataset), equivalenza dei chunk con il dataset canonico, integrità, formattazione date, copertura annuale |
| `tests/percorsi.mjs` | Routing: URL canoniche di zone, province e informative, unicità degli slug e dei titoli, compatibilità dei vecchi link `?zona=`, round-trip stato ↔ URL, testi delle informative |
| `tests/jsonld.mjs` | Builder JSON-LD: grafo per tipo di pagina, URL assolute, BreadcrumbList, ItemList di zone e farmacie, Pharmacy deduplicate, `OpeningHoursSpecification` solo per orari univoci, turni notturni, fine esclusiva/inclusiva, più farmacie, ambiti `solo_pdf`, assenza di Event/FAQ/Review/Organization |
| `tests/prerender.mjs` | HTML pre-renderizzato: pagine previste generate, canonical e title coerenti, dati iniziali validi, turni e fonti senza JavaScript, assenza di turni inventati per gli ambiti `solo_pdf`, link interni che risolvono a file pubblicati, JSON-LD valido per pagina con WebPage coerente con la canonical e le stesse farmacie del contenuto visibile |
| `tests/seo.mjs` | Description e Open Graph specifiche per tutte le pagine, `robots.txt`, sitemap con sole URL canoniche indicizzabili, deep link e contenuto nel HTML iniziale |
| `tests/schema_dataset.mjs` | Contratto dati v1: validità dello schema JSON, conformità di meta/ambiti/turni, coerenza indice+chunk ↔ dataset canonico, esclusione file interni, attribuzione Federfarma, ambiti `solo_pdf` senza turni inventati |
| `tests/dati-pubblici.mjs` | Indice pubblico `/dati/v1/indice.json`: esistenza, JSON valido, versione v1, soli metadati (nessun turno né chunk), 36 zone con fonti Federfarma, assenza file in `dati/v1/ambiti/` |
| `tests/sicurezza.mjs` | Injection negli URL (`tel:`, Maps), sink DOM pericolosa assenti, `rel=noreferrer` sui link esterni, solo rimozione della chiave legacy nello storage, fonti su host ufficiale, nessuna risorsa remota, scan di segreti e prompt injection |
| `tests/test_dividi_dataset.py` | Generazione di indice e chunk per zona, suddivisione per anno oltre soglia, rimozione dei chunk obsoleti, validazione degli ID usati nei path |
| `tests/test_pipeline_security.py` | Validazione degli href delle fonti (casi ostili), controlli statici sugli script (no `shell=True`, `eval`, `pickle`; subprocess solo con args in lista), segreti |
| `tests/test_importa_turni.py` | Tool di import amministrato (issue #25): formati canonici JSON/CSV, migrazione ID, preview del diff, conferma atomica, concorrenza, idempotenza, ripristino, round-trip |
| `tests/smoke.mjs` | Rendering mobile/desktop, ricerca, chunk di zona, payload < 500 KB, `solo_pdf`, calendario, assenza di cookie/storage e richieste esterne, rimozione legacy, deep link, footer in ogni stato, metadata e JSON-LD aggiornati durante cambio zona e cambio data, zero errori JS |
| `tests/cambio-giorno.mjs` | Cambio giorno (issue #55, ramo 5): build con `PRERENDER_DATA=<ieri>`, idratazione senza errori JS e riallineamento del client alla data locale (Europe/Rome), canonical pulita senza `?data=` |

## Dati

| File | Contenuto |
|---|---|
| `data/turni.json` | Dataset canonico: 36 ambiti, ~11.400 turni strutturati (ognuno con `id` UUID persistente e `annoRiferimento`), fonti PDF, note |
| `data/schema-v1.json` | JSON Schema (draft 2020-12) del contratto dati v1: definizioni per meta, ambito, turno, farmacia, fonte, indice, indice pubblico e chunk |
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

## URL e pagine statiche (issue #55)

| URL | Contenuto |
|---|---|
| `/` | Home: ricerca del comune, turni del giorno della zona predefinita, indice delle zone |
| `/turni/perugia/`, `/turni/terni/` | Provincia: introduzione, comuni serviti ed elenco delle zone |
| `/turni/<zona>/` | Zona: turni del giorno e del giorno successivo, comuni serviti, calendario del mese, copertura temporale, note, fonti PDF, elenco delle altre zone |
| `/guida/`, `/fonti-e-metodo/`, `/guida-dati/` | Guida, fonti e metodo di estrazione, struttura dei dati |
| `/?data=AAAA-MM-GG` | Stessa pagina con una data diversa da oggi (mai in sitemap) |
| `/404.html` | Pagina per gli indirizzi non pubblicati, con `noindex` |

Lo slug della zona è il suo `id` del dataset. Unica eccezione: l'ambito del comune di Terni usa
`/turni/terni-citta/`, perché `/turni/terni/` è la pagina della provincia.

`robots.txt` consente la scansione e dichiara `sitemap.xml`; la sitemap contiene le 42 pagine sopra
elencate, senza query `?data=`, 404 o informative `noindex`. Non viene emesso `<lastmod>`: il
repository non espone una data di modifica affidabile distinta per ogni contenuto.

Ogni pagina (tranne la 404) include nel `<head>` un blocco JSON-LD con un grafo schema.org generato
da `src/jsonld.js`: `WebSite` (solo home), `WebPage` con URL canonica, `BreadcrumbList` per province,
zone e informative, `ItemList` delle zone (home e province) e delle farmacie del giorno mostrato, e
nodi `Pharmacy` con nome, telefono e indirizzo quando presenti. `OpeningHoursSpecification` è emessa
solo quando data e orario sono univoci (turno di un solo giorno con orario HH:MM-HH:MM nella stessa
giornata); turni notturni a cavallo di mezzanotte, rotazioni multi-giorno e orari in testo libero non
la ricevono. Non vengono mai emessi `Event`, FAQ, recensioni o `Organization` (il titolare non è
verificato, issue #51). Durante il cambio zona o data senza reload il blocco viene riscritto con gli
stessi dati del contenuto visibile, senza resti della zona precedente.

`SITE_URL` (`src/config.js`, sovrascrivibile con `VITE_SITE_URL`) è l'origine canonica usata per i
canonical; `BASE_PATH` (default `/`) è il base path di Vite e deve restare `/` per le URL pulite:
il pre-rendering si interrompe se è diverso. I vecchi link `?zona=…` restano funzionanti: all'avvio
vengono convertiti nell'URL canonica con `history.replaceState`. GitHub Pages non permette redirect
server-side, quindi i vecchi indirizzi sotto `/turni-farmacie-umbria/` possono solo reindirizzare
alla radice del dominio tramite la configurazione del dominio personalizzato.

### Verifica di dominio (punto 1 della issue #55)

Da ripetere dopo ogni modifica di DNS o delle impostazioni Pages:

```bash
curl -sSI https://www.turnifarmacieumbria.it/            # 200 e certificato del dominio
curl -sSI https://turnifarmacieumbria.it/                # redirect 301 verso https://www.
curl -sSI http://www.turnifarmacieumbria.it/             # redirect 301 verso https://
curl -sSI https://nicogenti.github.io/turni-farmacie-umbria/   # redirect verso il dominio, un solo salto
curl -sSI https://www.turnifarmacieumbria.it/turni/foligno/    # 200 della pagina pre-renderizzata
```

Le stesse verifiche valgono per `https_enforced` nelle impostazioni Pages e per il certificato:
se `openssl s_client -connect www.turnifarmacieumbria.it:443 -servername www.turnifarmacieumbria.it`
restituisce `CN=*.github.io`, il certificato del dominio non è ancora stato emesso.

### Indice pubblico per agenti AI (issue #55, ramo 4)

È pubblicato un indice leggibile automaticamente all'indirizzo `/dati/v1/indice.json`, generato
a ogni build da `scripts/prerender.mjs` nella stessa sorgente canonica `data/turni.json`.
Contiene i metadati del dataset (data di generazione, fonte, disclaimer), la versione del
contratto (`v1`) e l'elenco delle 36 zone con identificatore, nome, comuni serviti, provincia,
stato (`strutturato`/`solo_pdf`), numero di record, note e URL dei PDF ufficiali Federfarma.

L'indice **non contiene** i turni strutturati (date, orari, farmacie) né riferimenti a file
chunk: quelli sono consultabili nelle pagine del sito e nei PDF ufficiali. La pubblicazione di
dataset derivati integrali è subordinata alla verifica delle condizioni di riutilizzo Federfarma
(vedi `PROJECT_PROFILE.md`).

Il contratto dati formale è in `data/schema-v1.json` (JSON Schema draft 2020-12). I test
`tests/schema_dataset.mjs` (in `npm test`) e `tests/dati-pubblici.mjs` (`npm run test:dati`,
dopo build) verificano conformità allo schema, coerenza con la sorgente canonica ed esclusione
dei file interni.

```bash
curl -s https://www.turnifarmacieumbria.it/dati/v1/indice.json | python3 -m jsontool
```

## CI (GitHub Actions)

`.github/workflows/ci.yml` esegue **a ogni push e pull request**: test JS (`npm test`), test Python
(`npm run test:py`), build di produzione, verifica dell'HTML pre-renderizzato (`npm run test:prerender`),
controlli SEO (`npm run test:seo`) e smoke test Playwright (`npm run test:smoke`), inclusi i controlli
privacy statici e browser.
Permessi minimi (`contents: read`).

## Pubblicazione con GitHub Pages

`.github/workflows/pages.yml` testa e pubblica il sito **a ogni push su `main`**, **ogni notte
alle 05:00 UTC** (06:00 CET / 07:00 CEST, Europe/Rome — trigger `schedule` con cron `0 5 * * *`) o
manualmente con `workflow_dispatch`. La build notturna rigenera le pagine pre-renderizzate con la
data «oggi» calcolata in Europe/Rome (`oggiARoma()` in `scripts/prerender.mjs`) e aggiorna
l'indice pubblico `/dati/v1/indice.json`. Prima di caricare l'artefatto esegue anche i controlli
SEO, i controlli privacy e lo smoke test Playwright: un loro fallimento blocca il deploy.
Per attivarlo serve un'impostazione una tantum:
**Settings → Pages → Build and deployment → Source: "GitHub Actions"**.

Il sito è pubblicato sull'origine canonica `https://www.turnifarmacieumbria.it/` (dominio
personalizzato del repository). Gli asset sono serviti dalla radice (`base: '/'` in
`vite.config.js`): le URL pulite come `/turni/foligno/` richiedono un sito pubblicato alla radice
del dominio, non sotto un sottopath. L'artefatto contiene un `index.html` pre-renderizzato per ogni
pagina, il `404.html` e i chunk delle zone usati quando si cambia zona senza ricaricare.

> **Attenzione**: il merge su `main` pubblica il sito **in modo pubblico**. Prima di pubblicare
> verificare i dati contro i PDF ufficiali (vedi disclaimer sopra).

## Struttura

```
data/            dataset JSON + report di estrazione
scripts/         pipeline di estrazione (Python) e pre-rendering (prerender.mjs)
src/
  App.jsx        layout e stato della consultazione dei turni
  main.jsx       entry client: idrata l'HTML pre-renderizzato o monta la SPA
  entry-server.jsx  entry SSR usato da scripts/prerender.mjs
  vista.jsx      scelta della vista in base alla rotta (app, provincia, informativa, 404)
  percorsi.js    routing: URL canoniche, province, ambiti, informative, compatibilità ?zona=
  seo.js         metadata condivisi tra pre-rendering e navigazione client
  jsonld.js      builder JSON-LD condiviso tra pre-rendering e navigazione client
  config.js      SITE_URL e BASE_PATH
  contenuti.js   testi delle pagine Guida, Fonti e metodo, Guida ai dati
  turni.js       query sui turni, formattazione, utility
  storage.js     rimozione della sola chiave legacy ultimaZona
  components/    SearchPanel, Results, Calendar, GiornoSuccessivo, AmbitoDetails, Header, Footer, ElencoZone
  pagine/        PaginaProvincia, PaginaTesto, PaginaNonTrovata
tests/           test unitari, di routing, di pre-rendering, di sicurezza e smoke test
.github/workflows/  CI (test a ogni push) e deploy GitHub Pages
```
