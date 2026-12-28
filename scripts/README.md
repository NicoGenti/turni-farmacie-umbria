# Pipeline di estrazione dei dati

Gli script riproducono `data/turni.json` e `data/report.md` dai PDF ufficiali di Federfarma Umbria,
più l'indice `data/indice.json` e i chunk per zona in `data/ambiti/` usati dall'app.

## Requisiti

```bash
pip install beautifulsoup4 pymupdf pypdf
```

## Passi

```bash
# 1. Scarica pagina, PDF ed estrae il testo (directory di lavoro: TURNI_WORK, default /tmp/turni)
python3 scripts/scarica_fonti.py

# 2. Parsa i PDF in record strutturati, con validazione sul calendario
python3 scripts/estrai_turni.py

# 3. Assembla dataset, report, indice e chunk per zona nella repo
python3 scripts/assembla_dataset.py
```

## Note

- `dividi_dataset.py` rigenera indice e chunk dal dataset canonico; viene eseguito automaticamente
  da `npm run dev`, `npm test` e `npm run build`. I file generati sono gitignored: dopo un import
  amministrato non vanno committati, perché la build successiva li allinea a `data/turni.json`.
- `fonti_util.py` contiene la validazione condivisa degli URL delle fonti (solo path relativi
  semplici): la usano tutti e tre gli script e la coprono i test in `tests/test_pipeline_security.py`.
- `estrai_turni.py` contiene un parser per ogni famiglia di formato dei PDF e valida ogni record
  con giorno della settimana esplicito contro il calendario reale. Le griglie mensili vengono
  inoltre controllate per la copertura completa dei giorni.
- I PDF scannerizzati (individuati in `scarica_fonti.py` con meno di 200 caratteri di testo)
  si convertono solo con il flusso «OCR assistito» descritto sotto: OCR grezzo non pubblicabile,
  ogni cella deve superare vocabolario chiuso, doppia lettura e validazioni di `verifica_ocr.py`.
  Gli ambiti non ancora estratti restano `solo_pdf` e rimandano al PDF ufficiale.
- Le righe non parsate sono elencate in `data/report.md` per la revisione manuale.
- I range con inizio successivo alla fine vengono scartati e segnalati; i refusi dei PDF sorgenti
  corretti solo quando la sequenza del documento li rende inequivocabili sono elencati in
  `data/report.md` («Correzioni applicate a refusi dei PDF sorgenti») e nella nota del record.

## Import amministrato dei turni (issue #25)

`importa_turni.py` (solo stdlib) gestisce l'aggiornamento annuale dei turni con il flusso
**staging → preview → conferma → commit → PR**, senza backend hosted (vedi
`PROJECT_PROFILE.md` per la decisione e il contratto dati).

```bash
# 0. (una tantum) assegna id UUID persistenti e annoRiferimento ai record esistenti
python3 scripts/importa_turni.py migrazione

# 1. template del formato canonico (JSON preferibile, o CSV) con guida sui stderr
python3 scripts/importa_turni.py template --formato json > turni-2027.json
python3 scripts/importa_turni.py template --formato csv   > turni-2027.csv

# 2. aiuto: zona da comune (obbligatorio --ambito se il comune è ambiguo) e esistenza dati
python3 scripts/importa_turni.py ambiti --comune Narni
python3 scripts/importa_turni.py esistenza --ambito narni --anno 2027

# 3. preview: validazione + diff (aggiunti/modificati/invariati/errori), NESSUNA scrittura
python3 scripts/importa_turni.py preview --file turni-2027.json --ambito narni --anno 2027

# 4. conferma: commit atomico con controllo di concorrenza (hash del dataset e del
#    file sorgente rispetto alla preview) e retry idempotente
python3 scripts/importa_turni.py conferma --preview <ID-preview>

# 5. commit di data/turni.json + data/importi/storico.json e PR; il merge su main
#    pubblica tramite il workflow Pages esistente

# utilità
python3 scripts/importa_turni.py esporta --ambito narni --anno 2027 --out narni-2027.json
python3 scripts/importa_turni.py storico [--dettaglio <ID-import>]
python3 scripts/importa_turni.py ripristina <ID-import>   # annulla un import errato
```

### Formato canonico

- **JSON** (preferibile): `{ "ambito": ..., "anno": ..., "turni": [...] }`; ogni turno ha
  `tipo`, `inizio`, `fine` (date ISO, inizio ≤ fine), `fineInclusiva`, `orario`,
  `farmacie[]` (nome obbligatorio; indirizzo/telefono/ruolo opzionali, ordine preservato),
  `note`, `fonte`, e `id` opzionale (UUID persistente da riutilizzare negli aggiornamenti).
- **CSV**: una riga per farmacia; `id_turno` raggruppa le righe dello stesso turno e
  `ordine_farmacia` le ordina; `id_turno` diversi mantengono record separati anche con
  stesse date e tipo. Colonne: `id_turno, ordine_farmacia, tipo, inizio, fine,
  fine_inclusiva, orario, nome, indirizzo, telefono, ruolo, note, fonte`.
- `tipo` ammessi: gli stessi di `TIPI` in `src/turni.js` (verificato da test).
- `fonte` vuota per file locali (provenienza in storico con importId, nome file e hash);
  se presente solo host `https://www.umbria.federfarma.it/`. Nessun URL inventato.

### Regole di identità e sicurezza

- Match in preview **per `id`**; in sua assenza per chiave naturale (tipo, date,
  `fineInclusiva`, nomi farmacie) solo come proposta: se ambigua, errore e ID richiesti.
- Range cross-year: un solo record logico, riconosciuto tra file annuali diversi senza
  duplicazioni; la preview mostra l'anno di ownership (anno di `inizio`).
- Nessuna cancellazione automatica; errori in preview bloccano la conferma; scrittura
  atomica (file temporaneo + replace) con validazione del dataset risultante: in caso di
  errore nessun cambiamento parziale resta.
- Staging in `.import_state/` (gitignored, mai pubblicato); storico in
  `data/importi/storico.json` (committato) con diff prima/dopo per il ripristino.
- Limiti: 10 MB per file, 20.000 record per import; ID preview validati (no path traversal).
- I test in `tests/test_importa_turni.py` coprono i criteri di accettazione della issue
  (reimport senza duplicati, modifica sullo stesso record, cross-year, round-trip
  Narni/Terni con ruoli preservati, file parziale, rollback, concorrenza, idempotenza).

## OCR assistito per i PDF scannerizzati

Alcuni PDF di Federfarma sono scansioni prive di text layer. Quelli della famiglia
«ALL. A 11/12-70» (Gubbio, Umbertide, Fascia Appenninica, Città di Castello) sono
scansioni **vettorizzate e ruotate di 90°**: niente testo, niente immagini, solo
migliaia di tracciati che disegnano i glifi. L'OCR diretto su questi file produce
nomi inaffidabili; il flusso qui sotto rende l'estrazione verificabile.

### Flusso (per ciascun ambito)

1. **Render e rotazione**: `pymupdf` a 300 dpi, rotazione di 90° solo quando il
   documento la richiede. Le scansioni raster già in orientamento di lettura, come
   Porano, Narni, Amelia, Acquasparta, Arrone, Baschi, Alviano, Fabro e Collescipoli,
   non vanno ruotate.
2. **Canale A — OCR integrale**: OCR dell'intera pagina; per le griglie mensili,
   12 blocchi con colonne giorno/giorno-settimana/DIURNO e, quando presente, NOTTURNO;
   per i prospetti settimanali, intestazione e tutte le righe con date e farmacia.
3. **Canale B — OCR per blocco**: OCR dei singoli blocchi mensili ritagliati oppure,
   per i prospetti settimanali, di righe o blocchi di righe (attenzione: l'ultimo mese
   di ogni fascia, giugno e dicembre, occupa un "settimo slot" più a destra della pagina,
   oltre la griglia dei primi cinque).
   Verificare sui bordi reali anche intestazione e giorno 1 della seconda fascia:
   un OCR che inizia dal giorno 2 indica un ritaglio non valido, non un dato mancante.
4. **Vocabolario chiuso**: i nomi delle farmacie dell'ambito si censiscono
   prima (elenco farmacie del comune) e ogni cella deve mapparvi; niente
   trascrizioni libere.
5. **Validazione** con `verifica_ocr.py`: weekday contro calendario reale,
   diurno presente esattamente nei festivi (Pasqua inclusa; festività locali
   con `--festivi-locali`, es. Sant'Ubaldo 16/5 per Gubbio), nei weekend con
   `--diurno-sabato` oppure in ogni giorno con `--diurno-quotidiano`, un notturno
   per ogni giorno oppure il solo diurno quotidiano con `--solo-diurno`, continuità
   della rotazione ciclica. Con `--rotazione-settimanale` la base dominante serve
   solo a segnalare le deviazioni nelle settimane lunedì-domenica; una base ambigua
   blocca la pubblicazione. Per i prospetti settimanali il validatore giornaliero non
   viene forzato: il parser dedicato controlla vocabolario, fonte, weekday, ampiezza
   del range, continuità e rotazione senza riempire celle vuote.
6. **Conflitti tra canali**: risolti con zoom mirati sulla singola cella; una
   cella entra nel dataset solo con conferma di almeno due letture indipendenti
   o con validazioni automatiche unanimi.
7. **Staging committato**: il dato verificato finisce in `scripts/dati_ocr/<ambito>.csv`
   (`data,diurno,notturno` per le griglie giornaliere; `inizio,fine,nome_fonte,farmacia,fonte`
   per Porano; `tipo,inizio,fine,farmacia,data_sabato,farmacia_sabato,fonte` per Narni;
   `tipo,inizio,fine,indirizzo,farmacia,fonte` per Amelia;
   `tipo,inizio,fine,localita,farmacia,fonte` per Acquasparta e altri, Arrone e altri,
   Baschi e altri, Alviano e altri e Fabro e altri;
   `tipo,inizio,fine,nome_fonte,farmacia,fonte` per Collescipoli e altri)
   e viene consumato dal parser dedicato in `estrai_turni.py`, che ri-esegue la
   validazione a ogni run (fallisce in caso di errore).

```bash
# esempio: validazione del CSV di Gubbio
python3 scripts/verifica_ocr.py scripts/dati_ocr/gubbio.csv \
    --vocabolario LUCONI CECCARELLI PIEROTTI "COMUNALE GUBBIO" "DEL CENTRO" \
    --festivi-locali 05-16 --eccezioni-diurno 2027-10-04 \
    --rotazione LUCONI CECCARELLI PIEROTTI "COMUNALE GUBBIO" "DEL CENTRO"

# esempio: validazione del CSV di Umbertide
python3 scripts/verifica_ocr.py scripts/dati_ocr/umbertide.csv \
    --vocabolario "COMUNALE 1" "COMUNALE 2" BURELLI \
    --festivi-locali 09-08 --diurno-quotidiano \
    --rotazione "COMUNALE 2" BURELLI "COMUNALE 1" --rotazione-settimanale

# esempio: validazione del CSV di Fascia Appenninica
# (rotazione settimanale non ciclica: nessuna --rotazione imposta)
python3 scripts/verifica_ocr.py scripts/dati_ocr/fascia-appenninica.csv \
    --vocabolario RENZI "DI SIGILLO" CLEMENTI "DEL SAGITTARIO" \
    --diurno-quotidiano

# esempio: validazione del CSV di Città di Castello urbane
python3 scripts/verifica_ocr.py scripts/dati_ocr/citta-di-castello-urbane.csv \
    --vocabolario "LA TINA" BOTTEGHI DUCCI FRANCESCHETTI ORTALLI "TIFERNATI SRL N. 2" \
    --festivi-locali 11-13 --eccezioni-diurno 2026-11-30 2027-10-04 \
    --diurno-sabato --rotazione "LA TINA" BOTTEGHI DUCCI FRANCESCHETTI ORTALLI "TIFERNATI SRL N. 2"

# esempio: validazione del CSV di Città di Castello zona nord (solo diurno)
python3 scripts/verifica_ocr.py scripts/dati_ocr/citta-di-castello-nord.csv \
    --vocabolario "TIFERNATI SRL N.1" ROSATI "EREDI CRISTINI SNC" "EREDI POLVERINI" \
    --solo-diurno --rotazione-settimanale \
    --rotazione "TIFERNATI SRL N.1" ROSATI "EREDI CRISTINI SNC" "EREDI POLVERINI"

# esempio: controlli comuni del CSV di Città di Castello zona sud (solo diurno)
python3 scripts/verifica_ocr.py scripts/dati_ocr/citta-di-castello-sud.csv \
    --vocabolario BONDI CIMA PASCUCCI "TIFERNATI SRL N.3" --solo-diurno
```

Per Città di Castello zona sud il parser applica anche `--rotazione-settimanale`
nei tre segmenti con ordine ciclico effettivamente stampato (01/01–31/05/2026,
01/06–31/12/2026 e anno 2027): un unico ciclo su tutti i 730 giorni sarebbe non
fedele al PDF. Segmenti, ordini e deviazioni sono documentati in `data/report.md`.

Per Narni il parser dedicato separa il turno settimanale, la seconda farmacia del
sabato e le festività fino al giorno successivo. Controlla anche duplicati tra le due
fonti, celle del sabato vuote e righe festive con due farmacie; il refuso grezzo di
fine 2027 resta nel CSV e la correzione è applicata solo dalla regola documentata.

Per Amelia il parser dedicato mantiene distinte le due sedi Bonanni, indica nome e
indirizzo, controlla l'alternanza settimanale del sabato e separa il diurno festivo
del singolo giorno dal notturno fino al giorno successivo. Controlla inoltre il
duplicato 01/01/2027 tra le due fonti senza pubblicarlo due volte.

Per Acquasparta e altri il parser dedicato mappa le sei località alle farmacie del
vocabolario chiuso, mantenendo distinte `BETTELLI SNC` e `BETTELLI MARTA`. Controlla
continuità e ciclo settimanale, le 21 festività e il duplicato della settimana
26/12/2026–02/01/2027. La nota generale sulle aperture del sabato resta una nota,
senza generare record giornalieri interpolati.

Per Arrone e altri il parser dedicato valida sette località, 106 settimane uniche e
21 festività uniche. Accetta soltanto le quattro deviazioni di rotazione stampate a
inizio 2026 e confermate da due canali; controlla anche i tre duplicati tra le fonti.
La lettura del 25/04/2026 è verificata con tabella completa e zoom 3x dopo un ritaglio
parziale non valido.

Per Baschi e altri il parser dedicato pubblica soltanto le 106 settimane uniche:
nei PDF non esiste una tabella delle festività e la nota sul servizio nell’intervallo
non viene trasformata in record aggiuntivi. Controlla il ciclo a cinque farmacie, il
duplicato 26/12/2026 e il limite 08/08/2026 verificato con zoom 3x.

Per Alviano e altri il parser dedicato pubblica 106 settimane uniche e 21 festività,
controlla il ciclo a cinque località e deduplica la settimana 26/12/2026 e la festività
01/01/2027. Sostituisce anche il vecchio parsing del text layer 2027, che lasciava
artefatti tipografici nei nomi; la lettura errata 03/06/2027 è esclusa e il limite
05/06/2027 è confermato da text layer, OCR integrale, blocco e zoom 3x.

Per Fabro e altri il parser dedicato pubblica 105 settimane a 20:00–20:00 e due record
per ciascuna delle 22 festività uniche (diurno e notturno). La rotazione è non ciclica:
il parser valida il profilo delle transizioni senza correggere le 58 inversioni rispetto
al ciclo iniziale. Sono esplicitate le quattro eccezioni stampate di 8+6 giorni e il
ritaglio parziale 16/01/2026, escluso perché sostenuto da un solo canale.

Per Collescipoli e altri il parser dedicato pubblica soltanto i dati univoci: 105 notti
settimanali continue, senza deviazioni nel ciclo a tre località, e 19 festività di un solo
giorno. Deduplica la notte 28/12/2026 tra le due fonti ed esclude il conflitto festivo del
01/01/2027. I range `SABATO POMERIGGIO E DOMENICA`/`DOMENICA`, privi di orario giornaliero,
non sono convertiti in copertura continua né espansi in nuovi record; gli elenchi senza date
restano note. Il refuso dell’ultima fine 2027 è corretto solo tramite `CORREZIONI_FONTE`.

Le **rotture della rotazione** segnalate dal validatore non sono errori: segnalano
deviazioni stampate nel PDF e non devono essere corrette automaticamente. Vanno
pubblicate solo se confermate da almeno due canali; quelle di Gualdo Tadino, Gubbio,
Umbertide, San Terenziano, Arrone e Città di Castello (urbane, zona nord e zona sud)
2026–2027 sono elencate in `data/report.md`.

### Stato degli ambiti `solo_pdf` (verifica 2026–2027)

| Ambito | PDF | Struttura | Note per l'estrazione |
|---|---|---|---|
| San Terenziano · Gualdo Cattaneo · Bastardo · Giano | 2 | text layer + raster, turni «notturno e festivo» dal lunedì al lunedì | **estratto** (2026+2027), 79 turni settimanali consecutivi; 14 deviazioni confermate, intestazione 2025/2027 documentata |
| Gualdo Tadino | 2 | 2026 text layer; 2027 vettorizzato ruotato, fam. ALL. A 13/70 | **estratto** (2026+2027), 730 record/anno (365 diurni + 365 notturni); nel 2027 17 deviazioni diurne e 21 notturne confermate, due weekday risolti con zoom 3x |
| Gubbio | 2 | vettorizzato ruotato, fam. ALL. A 12/70 | **estratto** (2026+2027), vocabolario 5 farmacie |
| Umbertide | 2 | vettorizzato ruotato, stesso template | **estratto** (2026+2027), 730 diurni + 730 notturni; vocabolario 3 farmacie, rotazione settimanale, festa locale 08/09 |
| Fascia Appenninica | 2 | vettorizzato ruotato, fam. ALL. A 11/70 | **estratto** (2026+2027), 730 diurni + 730 notturni; vocabolario 4 farmacie (RENZI, DI SIGILLO, CLEMENTI, DEL SAGITTARIO), rotazione settimanale non ciclica, 7 vigilia di festività con diurno≠notturno |
| Città di Castello urbane | 2 | vettorizzato ruotato, fam. ALL. A 5/70 | **estratto** (2026+2027), 224 diurni + 730 notturni; vocabolario 6 farmacie, diurno nei weekend e festivi, rotazione giornaliera con 28 deviazioni confermate |
| Città di Castello zona nord | 2 | vettorizzato ruotato, fam. ALL. A 4/70 | **estratto** (2026+2027), 730 diurni e nessun notturno (colonna assente nel PDF); vocabolario 4 farmacie, rotazione settimanale con 16 deviazioni confermate |
| Città di Castello zona sud | 2 | vettorizzato ruotato, fam. ALL. A 6/70 | **estratto** (2026+2027), 730 diurni e nessun notturno (colonna assente nel PDF); vocabolario 4 farmacie, tre segmenti di rotazione settimanale con 10 deviazioni confermate |
| Porano | 2 | 2026 raster in nove fasce senza text layer; 2027 con text layer; turni settimanali da sabato 09:00 al sabato successivo | **estratto** (2026+2027), 15 turni settimanali per 105 giorni: 8 righe 2026 concordanti tra OCR integrale e ritagli di riga, 7 righe 2027 concordanti tra text layer e OCR; `PORANO` normalizzato a `DRAGONI` con riscontro ufficiale; intervalli non interpolati, nota Orvieto completa |
| Narni | 2 | 2026 raster in nove fasce per pagina; 2027 con text layer; turno lunedì→lunedì, seconda farmacia del sabato e festività | **estratto** (2026+2027), 227 record unici: 105 settimane continue/735 giorni, 99 sabati e 23 assegnazioni festive; rotazione senza deviazioni, 6 celle del sabato vuote, un conflitto risolto con zoom 3x e refuso di fine 2027 documentato |
| Amelia | 2 | 2026 raster senza text layer; 2027 con text layer; settimane del sabato e festività con diurno/notturno | **estratto** (2026+2027), 150 record unici: 106 settimane continue/742 giorni e 22 festività con 22 diurni + 22 notturni; doppia/tripla lettura concordante, nessun conflitto o deviazione, duplicato 01/01/2027 deduplicato; due sedi `BONANNI` e `BONANNI ALTA` con nomi e indirizzi |
| Acquasparta e altri | 2 | 2026 raster in nove fasce senza text layer; 2027 con text layer; settimane del sabato e festività diurne | **estratto** (2026+2027), 126 record unici: 105 settimane continue/735 giorni e 21 festività; doppia/tripla lettura concordante, zero conflitti o deviazioni, duplicato 26/12/2026 deduplicato; sei località mappate a `BRUTTI`, `BETTELLI SNC`, `ROTINI`, `BETTELLI MARTA`, `CATASTINI` e `CARINI` |
| Arrone e altri | 2 | 2026 raster in nove fasce senza text layer; 2027 con text layer; settimane del sabato estese all’08/01/2028 e festività diurne | **estratto** (2026+2027), 127 record unici: 106 settimane continue/742 giorni e 21 festività; doppia/tripla lettura concordante, 4 deviazioni stampate confermate, 3 duplicati deduplicati; sette località mappate a `ANGELICI`, `FATATI`, `CASCELLI`, `COMUNALE 3`, `MONTEFRANCO`, `MARCHETTI` e `LE NAIADI` |
| Baschi e altri | 2 | 2026 raster in nove fasce senza text layer; 2027 con text layer; settimane del sabato, nessuna tabella festiva | **estratto** (2026+2027), 106 record settimanali unici su 742 giorni; doppia/tripla lettura concordante, ciclo senza deviazioni, duplicato 26/12/2026 deduplicato; cinque località mappate a `BARTELLA`, `TRIPPETTA`, `SCUDERO`, `PASSERI` e `TROTTA`; nessuna festività inventata |
| Alviano e altri | 2 | 2026 raster in nove fasce senza text layer; 2027 con text layer; settimane del sabato e festività diurne | **estratto** (2026+2027), 127 record unici: 106 settimane continue/742 giorni e 21 festività; doppia/tripla lettura concordante, ciclo senza deviazioni, due duplicati deduplicati; cinque località mappate a `DEL CASTELLO`, `LUPATTELLI`, `GALENICA DR. NICOLA JEVA`, `FARMAPUBBLISANITARIA LUGNANO IN TEVERINA` e `SAN VALENTINO`; lettura 03/06/2027 esclusa e limite 05/06/2027 confermato con zoom 3x |
| Fabro e altri | 2 | 2026 raster in nove fasce senza text layer; 2027 con text layer; settimane a 20:00 e festività con diurno/notturno | **estratto** (2026+2027), 149 record unici: 105 settimane continue/735 giorni, 22 diurni festivi e 22 notturni; rotazione non ciclica con 58 cambi stampati, quattro eccezioni 8+6 giorni confermate, duplicato 01/01/2027 deduplicato; cinque località mappate a `TEDESCHINI`, `PROSPERINI`, `VALERI`, `TRIPPETTA` e `COMUNALE` |
| Collescipoli · Stroncone · Vasciano | 2 | 2026 raster senza text layer; 2027 con text layer; notti lunedì→lunedì, festività e range domenicali senza orario | **estratto solo nei dati univoci** (2026+2027), 124 record unici: 105 notti continue/735 giorni e 19 festività; doppia/tripla lettura concordante, ciclo senza deviazioni, un duplicato deduplicato; conflitto festivo 01/01/2027 non pubblicato e range `DOMENICA` non convertiti; tre località mappate a `COCCHI`, `BRANCALI` e `BONIFAZI` |
| Calvi dell'Umbria · Otricoli | 2 | 2026 raster senza text layer; 2027 con text layer; prospetto reperibilità bisettimanale | **estratto** (2026+2027), 48 record: 24 range 2026 da OCR assistito a due canali (GENOVESI 1–15, DE BELLA 16–fine mese, `tipo=reperibilita`, `fineInclusiva=true`); 24 range 2027 da text layer con `parse_terni_rurale` (`tipo=settimanale`, `fineInclusiva=false`); codifica diversa tra i due anni documentata in `data/report.md` |
| Allerona · Castelgiorgio · Castelviscardo | 2 | 2026 raster senza text layer (2 pagine); 2027 con text layer; turni settimanali sabato 13:00→sabato 13:00 | **estratto** (2026+2027), 108 record: 53 settimane 2026 da OCR assistito a due canali, rotazione non ciclica con 20 deviazioni confermate (inversione ciclo a fine marzo + ferie estive documentate da note ***, ****), 2 range di durata non standard (2 e 12 giorni); 55 record 2027 da text layer; orario 2026 `13:00-13:00` (header PDF), 2027 `09:00-09:00` (default parser generico) — differenza documentata |
| Fornole · Nera Montoro | 2 | una pagina ciascuno: 2026 raster; 2027 con header testuale e resto vuoto | **nessun turno estraibile**: solo intestazione e reperibilità generale, senza tabella, date o farmacie; resta `solo_pdf` |

Per aggiungere un ambito: seguire il flusso sopra, committare il CSV in
`scripts/dati_ocr/`, aggiungere il parser in `estrai_turni.py`, mettere le fonti
a `strutturato` in `assembla_dataset.py` e aggiungere i test come in
`tests/test_verifica_ocr.py` (la copertura dei giorni e la coerenza dei festivi
sono già coperte dai test generali).

### Perché non si pubblica l'OCR grezzo

Lo stesso nome esce storpiato in modo diverso a ogni lettura («CECCARELLI» →
DEEGARELLI/SECOARELLI/DECCARELLI), i giorni della settimana vengono confusi e
l'OCR può slittare le righe di uno. Per uno strumento che dice quale farmacia è
aperta, un dato sbagliato è peggio di un dato mancante: per questo ogni cella
passa dal vocabolario chiuso e dalla doppia lettura, e le celle non confermate
non entrano nel dataset.
