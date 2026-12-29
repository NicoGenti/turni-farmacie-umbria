# Profilo di progetto

Profilo operativo e decisioni architetturali registrate. Le voci marcate **Unknown** sono
requisiti non dichiarati: quando si risolvono, la decisione va registrata qui.

## Profilo attuale: Static

- SPA React + Vite pubblicata su GitHub Pages; `data/turni.json` resta il dataset canonico,
  mentre build e dev generano un indice statico e chunk per zona caricati solo se selezionati;
  le zone il cui JSON supera 400 KB vengono suddivise per `annoRiferimento` (issue #42).
- Nessuna API, nessun database, nessuna richiesta esterna a runtime (vincolo verificato
  dai test di sicurezza e smoke).
- Pipeline di estrazione Python riproducibile in `scripts/` (solo stdlib nei test).
- Manutenzione: un solo maintainer tecnico, aggiornamenti circa annuali tramite git/PR.

## Issue #25 — import amministrato dei turni annuali

### Unknown e risoluzione

| Unknown | Stato | Decisione |
|---|---|---|
| Numero e profilo degli amministratori | **Risolto** | Un solo amministratore tecnico (maintainer), import circa annuali nel workflow git. |
| Hosting del backend | **Non necessario** | Nessun backend hosted: il flusso staging → preview → conferma → generazione JSON → PR è implementato come tool CLI locale (`scripts/importa_turni.py`). |
| Necessità di una sorgente condivisa | **Non necessario** | `data/turni.json` nel repository resta l'unica sorgente condivisa; la concorrenza tra admin non si pone. |

**Decisione (2026-12):** percorso CLI minimo. Il backend hosted (ASP.NET Core +
PostgreSQL + admin React con OIDC) è **differito**: non serve ADR perché non viene
adottato alcun servizio hosted.

**Revisit when:** compaiono amministratori non tecnici, più admin simultanei, o una
necessità condivisa in tempo reale. In quel caso: ADR in `TECH_DECISIONS.md` prima
dell'implementazione, e riuso del contratto dati e dei criteri di accettazione della
issue #25, che restano validi.

### Contratto dati (vale in entrambi i percorsi)

- Ogni turno ha un `id` UUID persistente, univoco **nell'ambito**: è l'identità logica
  (chiave stabile). `annoRiferimento` è metadato di importazione e **non** fa parte
  dell'identità.
- La chiave naturale (tipo, date, `fineInclusiva`, nomi farmacie) serve **solo** a
  proporre corrispondenze in preview per i file privi di ID: nel dataset esistono
  record distinti con la stessa chiave naturale (es. Allerona 2026-12-26→2027-01-02,
  due record con orario diverso), quindi in caso di corrispondenza ambigua la preview
  segnala errore e richiede ID espliciti.
- Un range cross-year è un solo record logico: importato da due file annuali viene
  riconosciuto (per ID o chiave naturale) e aggiornato, mai duplicato. Di default
  appartiene all'anno di `inizio` (ownership mostrata in preview); `annoRiferimento`
  dei record nuovi è l'anno del file importato, quello dei record esistenti migrati
  è l'anno di `inizio`.
- Nessuna cancellazione automatica: un file parziale non elimina record esistenti.
- `fonte` può essere vuota (file locale): la provenienza è data da `importId`, nome
  file e hash SHA-256 nello storico (`data/importi/storico.json`). Quando `fonte` è
  presente deve restare sull'host ufficiale Federfarma. Nessun URL inventato.
- Audit: ogni import confermato salvato in `data/importi/storico.json` con diff
  prima/dopo per record, hash del dataset di base e del file; consente il ripristino
  di un import errato (`ripristina`).

### Differenze rispetto al modello "backend hosted" della issue

- Niente tabella `turni` con timestamp per record: la tracciatura creation/update è
  nello storico degli import (diff datati), non nel JSON pubblico, per non gonfiare il
  bundle della SPA (~4,4 MB attuali; `id` + `annoRiferimento` aggiungono ~15%).
- Autenticazione/autorizzazione lato server, rate limiting, CSRF: non applicabili a
  un tool CLI locale; il sito pubblico resta in sola lettura e senza richieste runtime.
- Il controllo di concorrenza "due admin" diventa: il commit è rifiutato se
  `data/turni.json` è cambiato dal momento della preview (hash di base).
- PDF: resta la fase successiva (adapter per layout supportati con fixture e test);
  non incluso in questo perimetro.

### Flusso di lavoro (CLI)

```bash
python3 scripts/importa_turni.py template --formato json   # o csv
python3 scripts/importa_turni.py ambiti --comune Narni     # aiuto zona da comune
python3 scripts/importa_turni.py esistenza --ambito narni --anno 2026
python3 scripts/importa_turni.py preview --file turni.json --ambito narni --anno 2026
python3 scripts/importa_turni.py conferma --preview <id>
python3 scripts/importa_turni.py storico [--dettaglio <id>]
python3 scripts/importa_turni.py ripristina <id>           # rollback di un import
python3 scripts/importa_turni.py esporta --ambito narni --anno 2026 --out file.json
```

Staging in `.import_state/` (gitignored, mai pubblicato); storico in
`data/importi/storico.json` (committato, solo dati pubblici + hash). Dopo la conferma:
commit di `data/turni.json` + `data/importi/storico.json` e PR; il merge su `main`
attiva il workflow Pages esistente.

## Issue #51 — privacy by design, Ramo 1

- **Decisione:** lo stato dell'app deriva solo da `zona` e `data` nell'URL; senza una zona
  valida si usa `dataset.ambiti[0].id`. La persistenza dell'ultima zona introdotta da #31
  è rimossa. All'avvio `src/main.jsx` chiama una sola volta `rimuoviUltimaZona`; il wrapper
  `src/storage.js` esegue solo `removeItem('ultimaZona')`, senza leggerla, dentro `try/catch`.
- **Footer:** `src/components/Footer.jsx` è presente negli stati normale, caricamento ed
  errore. La fonte Federfarma e `dataset.meta.generatoIl` sono condizionati alla
  disponibilità del dataset (stato `indice` in `App.jsx`); i link a Privacy policy e
  Cookie policy restano sempre visibili (assoluti dalla radice da issue #55).
- **Inventario empirico (build in `vite preview`):** nessun cookie o storage persistente prima
  dell'interazione e dopo ricerca/cambio zona; nessuna richiesta a terze parti. Google Maps e
  PDF Federfarma sono link attivati dall'utente con `rel="noreferrer"`, non embed. GitHub Pages può registrarne
  l'IP nei log di sicurezza; DPA, tempi di conservazione e trasferimenti extra-UE sono da
  verificare prima di pubblicare le informative.
- **Guardie:** `tests/sicurezza.mjs` vieta ogni `getItem`/`setItem` e ammette solo la rimozione
  legacy nel wrapper; `tests/smoke.mjs` verifica storage, richieste esterne, deep link e footer
  in tutti gli stati. CI e deploy Pages eseguono questi controlli prima della pubblicazione.
- **Ramo 2 bloccato:** mancano identità/contatti del titolare, eventuale DPO e canale diritti,
  ruolo/DPA GitHub con log e conservazione verificati, meccanismo dei trasferimenti extra-UE
  e conferma del titolare. Non creare pagine segnaposto; i test HTTP 200 delle due informative
  vanno aggiunti insieme ai contenuti approvati.
- **Verifica residua:** dopo la pubblicazione delle informative, navigazione anonima sul deploy
  pubblicato per cookie tecnici GitHub Pages, deep link, mobile/desktop, focus e overflow a 320 px.

## Issue #55 — Piano SEO/GEO, PR 1: dominio, routing e pre-rendering

### Decisioni registrate

- **URL canoniche.** `/` home, `/turni/perugia/` e `/turni/terni/` province, `/turni/<zona>/`
  per ognuna delle 36 zone, `/guida/`, `/fonti-e-metodo/`, `/guida-dati/` informative.
  Lo slug della zona è il suo `id`; **eccezione necessaria**: l'ambito del comune di Terni
  (`id: terni`) usa `/turni/terni-citta/`, perché `/turni/terni/` è la pagina della provincia.
  La mappa è in `src/percorsi.js` e i test verificano che gli slug siano univoci.
- **Data nell'URL solo se serve.** `?data=AAAA-MM-GG` compare soltanto per una data diversa da
  oggi: l'URL canonica di una zona senza query è quella che la sitemap potrà elencare (PR 2).
- **Vecchi link.** `?zona=…&data=…` resta supportato: all'avvio viene convertito nell'URL
  pulita con `history.replaceState`, quindi i link già condivisi non si rompono. Non esiste
  una pagina di redirect intermedia, così non si introducono catene.
- **Pre-rendering + idratazione.** `scripts/prerender.mjs` esegue `renderToString` via
  `src/entry-server.jsx` per ogni rotta e scrive `dist/<percorso>/index.html` con markup,
  `<title>`, `<link rel="canonical">` e uno `<script id="dati-iniziali" type="application/json">`
  contenente indice e turni della zona. Il client idrata quel markup (`hydrateRoot`) e usa i
  dati iniziali al posto del primo chunk; i chunk restano serviti per il cambio zona.
  Conseguenza misurata: `dist/` passa da ~5 MB a ~12 MB perché i turni della zona vivono sia
  nell'HTML sia negli asset JSON; il payload della prima visita non cresce, perché il chunk
  iniziale non viene più richiesto.
- **`SITE_URL` e `BASE_PATH`.** `src/config.js` espone l'origine canonica
  `https://www.turnifarmacieumbria.it` (override `VITE_SITE_URL`) e il base path `BASE_PATH`
  (default `/`, override `VITE_BASE_PATH`). Vite usa `BASE_PATH`; il pre-rendering si interrompe
  se non è `/`, perché le URL pulite e gli asset assoluti richiedono la radice del dominio.
  Questo cambia il vincolo della issue #42/#51: gli asset non sono più relativi (`./`), quindi
  il sito non funziona più sotto `nicogenti.github.io/turni-farmacie-umbria/` con sottopath.
- **Idratazione deterministica.** `SearchPanel` inizializza il pannello aperto sul server e lo
  chiude su mobile con `useLayoutEffect` dopo l'idratazione: lo stato iniziale non dipende da
  `matchMedia`, quindi server e client producono lo stesso markup. La data «oggi» è quella del
  build (Europe/Rome in `scripts/prerender.mjs`); al montaggio il client la riallinea a quella
  locale senza mismatch, perché il primo render usa i dati iniziali.

### Verifica di dominio (punto 1 della issue), stato al 2026-12-29

Verifiche eseguite dal sandbox con `curl` e `openssl`:

| Controllo | Esito |
|---|---|
| DNS `www.turnifarmacieumbria.it` e apex | entrambi su `185.199.108-111.153` (GitHub Pages) |
| `http://www.turnifarmacieumbria.it/` | 200 |
| `https://www.turnifarmacieumbria.it/` | handshake con certificato `CN=*.github.io`: il certificato del dominio non è emesso |
| Redirect apex → `www` | **assente**: l'apex risolve direttamente su GitHub Pages |
| Redirect `nicogenti.github.io/turni-farmacie-umbria/` | 301 verso `http://www.turnifarmacieumbria.it/` (un solo salto, ma in HTTP) |
| `https_enforced` su Pages | `false` |

Conclusione: i punti 2–5 del presupposto della issue non sono ancora soddisfatti nella
configurazione pubblicata (HTTPS del dominio e redirect apex → `www`). Sono azioni su DNS
Squarespace e impostazioni Pages, non codice: restano da fare prima di considerare chiuso il
punto 1. Il redirect dal vecchio indirizzo GitHub Pages esiste già.

## Issue #55 — Piano SEO/GEO, PR 2: metadata e indicizzazione

### Decisioni registrate

- **Sorgente condivisa.** `src/seo.js` deriva title, description, canonical e Open Graph dalla
  rotta e dall'indice. `src/entry-server.jsx` usa gli stessi dati nel pre-rendering; `App.jsx`
  aggiorna il `<head>` quando il cambio zona avviene senza reload. La query `?data=` resta fuori
  da canonical e `og:url`.
- **Open Graph senza servizi esterni.** Ogni pagina dichiara title, description, URL, type,
  locale `it_IT`, site name e l'immagine locale esistente `/icon-512.png` con dimensioni e alt.
  Non sono state introdotte richieste a terze parti.
- **Crawl e sitemap.** Il pre-rendering scrive `dist/robots.txt` e `dist/sitemap.xml`. La sitemap
  contiene esattamente le 42 URL canoniche della PR 1; query, 404 e informative `noindex` sono
  escluse. `<lastmod>` è omesso perché non esiste una data di modifica reale e affidabile per
  ogni pagina: non viene riusata la data di build o quella di generazione del dataset.
- **Verifiche.** `tests/seo.mjs` e `npm run test:seo` coprono metadata, canonical, Open Graph,
  robots, sitemap, deep link e contenuto iniziale. CI e deploy Pages eseguono il comando dopo la
  build; lo smoke test copre l'aggiornamento dei metadata durante cambio zona e cambio data.

## Issue #55 — Piano SEO/GEO, PR 3: contenuti locali e JSON-LD

### Audit dei requisiti già soddisfatti (non riscritti)

- Template distinti per home, province e ambiti (`App.jsx`, `PaginaProvincia.jsx`,
  `PaginaTesto.jsx`), senza doorway page per comune: le zone raggruppano i comuni.
- Calendario, contatti telefonici, note, fonti PDF con rimando al documento ufficiale, disclaimer
  e data di aggiornamento del dataset nel footer di ogni pagina.
- Pagina `/fonti-e-metodo/` con estrazione, validazione automatica e canale di segnalazione.
- Nessun turno inventato per gli ambiti `solo_pdf` (già coperto dai test di ramo 1).
- Nessuna informazione sul titolare pubblicata (ramo 2 di issue #51 ancora bloccato).

### Decisioni registrate

- **Contenuti locali completati.** Ogni pagina di zona mostra ora anche: elenco dei comuni serviti
  (`AmbitoDetails`), copertura temporale dei dati strutturati calcolata dai record
  (`coperturaTurni` in `src/turni.js`: dal primo `inizio` all'ultimo giorno coperto, con `fine`
  esclusiva gestita da `ultimoGiornoCoperto`), e una sezione «Turni del giorno successivo»
  (`GiornoSuccessivo.jsx`) accanto ai turni del giorno selezionato. Per gli ambiti `solo_pdf` la
  copertura è dichiarata come non disponibile e il giorno successivo rimanda al PDF, senza date o
  orari inventati.
- **Un solo builder JSON-LD.** `src/jsonld.js` esporta `jsonLdPerRotta(dati)`, usato sia da
  `src/entry-server.jsx` (che lo restituisce insieme al markup) sia da `scripts/prerender.mjs`
  (che lo inietta nel `<head>` con escape di `<` come per `dati-iniziali`) sia da `App.jsx`
  (tramite `aggiornaJsonLdNelDocumento` in `src/seo.js`). Title, description e canonical sono
  riusati da `metadataPagina` in `src/seo.js`: nessuna sorgente duplicata.
- **Grafo per pagina.** `WebSite` solo in home (`@id` stabile `.../#website`, referenziato da
  ogni `WebPage.isPartOf`); `WebPage` con URL canonica ovunque tranne la 404 (nessun JSON-LD);
  `BreadcrumbList` per province, zone e informative (riflette i link interni già presenti);
  `ItemList` delle zone in home e province e delle farmacie del giorno in home e zone, collegata
  come `mainEntity` della `WebPage`; nodi `Pharmacy` deduplicati per nome con `@id` stabili
  derivati dalla canonica della pagina.
- **OpeningHoursSpecification solo se univoca.** Emessa solo quando il turno copre esattamente il
  giorno mostrato (`inizio` = data e ultimo giorno coperto = data) e l'orario è nel formato strict
  HH:MM-HH:MM con apertura precedente alla chiusura. Evidenza sui dati: 744 record festivi
  single-day idonei, 64 turni a cavallo di mezzanotte e tutti gli orari in testo libero
  («09:00-09:00 (continuato)», «09:00-13:00 e 16:00-20:00», rotazioni «da sabato a sabato»)
  esclusi. Nessun `Event`, FAQ, `Review`/`AggregateRating` o `Organization`: il titolare non è
  verificato e non si inseguono rich result.
- **Nessun JSON-LD relativo alla zona precedente client-side.** L'effetto in `App.jsx` dipende da rotta, ambito, data e
  dataset: al cambio zona il grafo viene riscritto subito senza le farmacie della zona precedente
  (il chunk non è ancora carico) e completato quando arriva il chunk; al cambio data le farmacie
  del grafo seguono il contenuto visibile. Verificato dallo smoke test.
- **Test.** `tests/jsonld.mjs` (in `npm test`) copre il builder con dati reali (Foligno,
  Acquasparta, Fornole) e fixture derivate dal contratto dati documentato in `/guida-dati/`;
  `tests/prerender.mjs` verifica il JSON-LD statico di tutte le 42 pagine e la coerenza
  farmacie-JSON-LD ↔ farmacie visibili; `tests/smoke.mjs` copre l'aggiornamento client.
  `tests/logica.mjs` copre `aggiungiGiorni`, `ultimoGiornoCoperto` e `coperturaTurni`.

## Issue #55 — Piano SEO/GEO, PR 4: dataset pubblico, documentazione agenti e JSON Schema

### Prerequisito: verifica condizioni di riutilizzo dati Federfarma Umbria (punto 1 della issue)

**Esito: NON VERIFICATO — pubblicazione dataset bloccata.**

Verifica eseguita il 2026-12-29 sul sito `https://www.umbria.federfarma.it`:

| Controllo | Esito |
|---|---|
| Pagina «Note Legali» (`/Home/Note-Legali.aspx`) | Nessun testo sostanziale su condizioni di riutilizzo, attribuzione, licenza o copyright dei dati. La pagina contiene solo navigazione e footer. |
| Pagina «Privacy Policy» (`/Home/La-privacy-policy.aspx`) | Riguarda solo il trattamento dei dati personali dei visitatori (DPO, cookie), non il riutilizzo dei dati dei turni. |
| Pagina «Turni farmacie» | Elenco dei PDF senza alcuna dichiarazione su condizioni di riutilizzo o attribuzione. |
| Footer di ogni pagina | Nessuna nota di copyright o licenza sui contenuti. |

**Conclusione:** il sito Federfarma Umbria non pubblica alcuna condizione esplicita di riutilizzo
e attribuzione dei dati dei turni. In assenza di una licenza o termine di utilizzo dichiarati,
il riutilizzo e la pubblicazione di dataset derivati integrali non sono autorizzati in modo
verificabile.

**Decisione del titolare (2026-12-29): soluzione ibrida.** Il titolare del progetto ha valutato
il rischio residuo e deciso di pubblicare soltanto l'indice con metadati (zone, fonti PDF,
copertura) senza i turni strutturati integrali. I turni restano consultabili nelle pagine del
sito e nei PDF ufficiali. La pubblicazione di dataset derivati integrali resta subordinata a
autorizzazione esplicita di Federfarma Umbria (`info@federfarmaumbria.it`, tel. 075 5186577).

### Decisioni registrate

- **JSON Schema v1.** `data/schema-v1.json` (draft 2020-12) è il contratto dati formale:
  definizioni riutilizzabili per `meta`, `ambito`, `ambitoConChunk`, `farmacia`, `turno`,
  `fontePDF`, `datasetCanonico`, `indice`, `indicePubblico` e `chunkTurni`. Il campo
  `x-versione-dataset: "v1"` identifica la versione del contratto. L'`$id` canonica è
  `https://www.turnifarmacieumbria.it/dati/v1/schema.json`.
- **Indice pubblico `/dati/v1/indice.json` (soluzione ibrida).** Generato a ogni build da
  `scripts/prerender.mjs` in `dist/dati/v1/indice.json`. Contiene: `meta` (generatoIl, fonte,
  descrizione, disclaimer), `versione: "v1"`, `nota` sulla disponibilità dei dati, e `ambiti`
  con soli metadati (id, nome, comuni, provincia, stato, recordStrutturati, note, fonti).
  **Non contiene** il campo `turni`, il campo `chunk` negli ambiti, né alcun dato di turno
  (date, orari, farmacie). I file chunk in `dist/dati/v1/ambiti/` **non vengono generati**.
- **Test automatici del contratto.** `tests/schema_dataset.mjs` (in `npm test` e come
  `npm run test:schema`) valida: esistenza e validità dello schema, conformità di meta/ambiti/
  turni del dataset canonico, struttura dell'indice con chunk dichiarati, validità JSON dei
  chunk, coerenza indice+chunk ↔ dataset canonico, esclusione dei riferimenti a file interni
  (storico import, `.import_state/`, `importId`), attribuzione Federfarma in ogni record e
  assenza di turni inventati per gli ambiti `solo_pdf`.
- **Test indice pubblico.** `tests/dati-pubblici.mjs` (come `npm run test:dati`, dopo build)
  verifica che `dist/dati/v1/indice.json` esista, sia JSON valido, dichiari la versione v1,
  non contenga turni né riferimenti a chunk, abbia tutti i metadati delle 36 zone con fonti
  Federfarma, e che non esistano file in `dist/dati/v1/ambiti/`.
- **Sitemap: `/dati/` NON entra in `sitemap.xml`.** Le risorse dati JSON non sono pagine HTML
  indicizzabili: la sitemap elenca solo URL canonici di pagine. L'indice pubblico è scopribile
  tramite la documentazione in `/guida-dati/`.
- **Consumo app: chunk attuali mantenuti.** L'app continua a consumare `data/indice.json` e
  `data/ambiti/` generati da `scripts/dividi_dataset.py` dalla sorgente canonica
  `data/turni.json`. L'indice pubblico è generato dalla **stessa sorgente** in
  `scripts/prerender.mjs`, senza duplicare sorgenti né copie manuali. Un'unica sorgente di
  verità: `data/turni.json`.
- **`data/report.md` non pubblicabile.** Il report di estrazione contiene dettagli operativi
  (righe non parsate, correzioni di refusi, diagnostica OCR) utili al maintainer ma non destinati
  al pubblico. Resta nel repository come documento di lavoro; non viene copiato in `dist/`.
- **File interni esclusi.** `data/importi/storico.json`, `.import_state/` e qualsiasi file non
  destinato alla pubblicazione sono esclusi dai dati pubblicabili. I test `schema_dataset.mjs`
  e `dati-pubblici.mjs` verificano che indice e chunk non contengano riferimenti a questi file.
- **Documentazione `/guida-dati/` completata.** Sezioni su: endpoint pubblico per agenti AI
  (con link a `/dati/v1/indice.json`), versioning (v1 e politica di versioning), schema formale,
  campi `id` UUID e `annoRiferimento`, stato della pubblicazione (soluzione ibrida).

## Issue #55 — Piano SEO/GEO, PR 5: build giornaliera, test cambio giorno e monitoraggio

### Audit dei requisiti già soddisfatti (non riscritti)

- **Data «oggi» in Europe/Rome.** `scripts/prerender.mjs` espone già `oggiARoma()`
  (riga 17-21), che usa `Intl.DateTimeFormat` con `timeZone: 'Europe/Rome'`, e `dataDiBuild()`
  (riga 23-30), che legge la variabile d'ambiente `PRERENDER_DATA` per forzare la data di
  pre-rendering. Nessuna logica duplicata.
- **Riallineamento client alla data locale.** `src/App.jsx` (riga 65) inizializza `dataISO`
  dai `dati-iniziali` (data di build) e poi, nell'effetto di montaggio, la riallinea a
  `oggiISO()` (data locale del browser) quando l'URL non ha `?data=`. Il comportamento era
  già corretto: il test lo verifica ora in modo esplicito.
- **Rigenerazione indice pubblico a ogni build.** `scripts/prerender.mjs` (riga 163-175)
  genera `dist/dati/v1/indice.json` a ogni build dalla stessa sorgente canonica
  `data/turni.json`.

### Decisioni registrate

- **Build giornaliera con trigger schedulato.** `.github/workflows/pages.yml` ora include un
  trigger `schedule` con cron `0 5 * * *` (05:00 UTC = 06:00 CET / 07:00 CEST, Europe/Rome),
  oltre al `push` su `main` e al `workflow_dispatch` manuale. La build notturna rigenera tutte
  le 42 pagine pre-renderizzate con la data «oggi» calcolata in Europe/Rome tramite `oggiARoma()`,
  così i turni mostrati senza JavaScript sono sempre quelli del giorno corrente. Il workflow
  riutilizza lo stesso job di build e deploy: nessun duplicato.
- **L'indice pubblico `/dati/v1/indice.json` viene rigenerato a ogni build (default: sì).**
  La build giornaliera aggiorna `meta.generatoIl` dell'indice pubblico, mantenendo la freshness
  del dataset dichiarata agli agenti AI. La soluzione ibrida è mantenuta: l'indice contiene
  solo metadati (nessun turno integrale), come deciso in PR 4. Nessun import automatico da PDF
  Federfarma è stato introdotto: il vincolo sulle condizioni di riutilizzo non verificate
  resta inalterato e la pubblicazione di dataset integrali resta bloccata.
- **Test del cambio giorno.** `tests/cambio-giorno.mjs` (comando `npm run test:cambio-giorno`)
  verifica il comportamento al cambio di mezzanotte: esegue la build con
  `PRERENDER_DATA=<ieri>`, avvia `vite preview` e controlla con Playwright (timezone
  `Europe/Rome`) che la pagina pre-renderizzata si idrati senza errori JS e che il client si
  riallinei alla data locale del browser, mostrando i turni di «oggi» e non quelli della data
  di build. Il canonical resta pulito senza `?data=`. Al termine il test ricostruisce senza
  `PRERENDER_DATA` per lasciare `dist/` in stato coerente.
- **Nessun import automatico da PDF Federfarma.** La fase 5 non introduce pipeline di download
  o parsing di PDF: l'aggiornamento dei dati resta manuale tramite il tool CLI
  `scripts/importa_turni.py` (issue #25). Un import automatico richiederebbe una verifica
  preliminare delle condizioni di riutilizzo Federfarma (ancora NON verificate, vedi PR 4) e
  introdurrebbe richieste a servizi terzi in fase di build, non durante la navigazione.

### Piano di monitoraggio (attività manuali del titolare, non codice del repo)

Il monitoraggio è affidato a strumenti esterni configurati manualmente dal titolare. Nessun
dashboard, script o integrazione con servizi terzi viene implementato nel repository: il vincolo
«nessuna richiesta a servizi terzi durante la navigazione» resta inalterato.

- **Google Search Console** (https://search.google.com/search-console): verificare la
  proprietà del dominio `www.turnifarmacieumbria.it`, inviare `sitemap.xml`, controllare la
  copertura degli indici (42 URL canoniche), gli errori di scansione e le query di ricerca
  regionali/provinciali/comunali. Registrare la baseline al primo accesso.
- **Bing Webmaster Tools** (https://www.bing.com/webmasters): configurare la proprietà del
  dominio, inviare `sitemap.xml` e monitorare indicizzazione ed errori di scansione su Bing.
- **Pannello query AI a 30 giorni.** Ripetere dopo 30 giorni dalla pubblicazione un pannello
  fisso di query AI (es. «farmacia di turno oggi <comune>» su ChatGPT, Perplexity, Gemini,
  Copilot) registrando per ogni query: risposta dell'agente, fonti citate, correttezza dei
  turni indicati e presenza del dominio `www.turnifarmacieumbria.it` tra le fonti. Confrontare
  con la baseline per misurare l'efficacia del piano SEO/GEO. Il piano non garantisce
  positioning, rich result o citazioni AI: i risultati saranno misurati dopo la pubblicazione.
- **Core Web Vitals.** Monitorare tramite Google Search Console (report «Esperienza pagina»)
  e PageSpeed Insights (https://pagespeed.web.dev/) su un campione di URL canoniche
  (home, una provincia, una zona).
