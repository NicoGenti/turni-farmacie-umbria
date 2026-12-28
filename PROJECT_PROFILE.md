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
  disponibilità del dataset (stato `indice` in `App.jsx`); i link relativi Privacy
  policy e Cookie policy restano sempre visibili.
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
