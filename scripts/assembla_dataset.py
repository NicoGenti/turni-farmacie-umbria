#!/usr/bin/env python3
"""Assembla il dataset finale data/turni.json e data/report.md nella repo."""
import json, datetime as dt

import os
WORK = os.environ.get('TURNI_WORK', '/tmp/turni')
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

BASE = 'https://www.umbria.federfarma.it'
LINKS = json.load(open(f'{WORK}/links_full.json'))
TURNI = json.load(open(f'{WORK}/turni_raw.json'))
NOTE = json.load(open(f'{WORK}/note_raw.json'))
REPORT = json.load(open(f'{WORK}/report_raw.json'))
NOTE.setdefault('fornole-nera-montoro', []).append(
    'Nei PDF ufficiali 2026–2027 non è presente alcuna tabella dei turni: contengono '
    'solo intestazione e dichiarazione di reperibilità diurna e notturna, senza date '
    'o nomi delle farmacie; nessun dettaglio giornaliero è estraibile.')
for i in (85, 86):
    LINKS[i]['comune_guess'] = 'UMBERTIDE'
for i in (14, 15):
    LINKS[i]['comune_guess'] = 'FASCIA APPENNINICA'
for i in (8, 11):
    LINKS[i]['comune_guess'] = "CITTA' DI CASTELLO URBANE"
for i in (10, 13):
    LINKS[i]['comune_guess'] = "CITTA' DI CASTELLO ZONA NORD"
for i in (9, 12):
    LINKS[i]['comune_guess'] = "CITTA' DI CASTELLO ZONA SUD"
for r in REPORT:
    r['ambito'] = LINKS[r['file']]['comune_guess']


from fonti_util import url_fonte
from dividi_dataset import dividi_dataset

def url(i):
    return url_fonte(BASE, LINKS[i]['url'])

def fonte(i, strutturato):
    return {'etichetta': LINKS[i]['text'], 'url': url(i), 'strutturato': strutturato,
            'comune': LINKS[i]['comune_guess']}

# id, nome, comuni (solo se espliciti nella fonte), provincia, fonti (indice, strutturato)
AMBITI = [
    ('assisi-et-altri', 'Assisi · Bastia Umbra · Bettona · Cannara',
     ['Assisi','Bastia Umbra','Bettona','Cannara'], 'PG', [(0,1),(1,1)]),
    ('bevagna', 'Bevagna', ['Bevagna'], 'PG', [(2,1),(3,1)]),
    ('cascia-monteleone', 'Cascia · Monteleone di Spoleto', ['Cascia','Monteleone di Spoleto'], 'PG', [(4,1),(5,1)]),
    ('cerreto-scheggino-sellano', 'Cerreto di Spoleto · Scheggino · Sellano',
     ['Cerreto di Spoleto','Scheggino','Sellano'], 'PG', [(6,1),(7,1)]),
    ('citta-di-castello-urbane', 'Città di Castello — farmacie urbane', ['Città di Castello'], 'PG', [(8,1),(11,1)]),
    ('citta-di-castello-sud', 'Città di Castello — zona sud', ['Città di Castello'], 'PG', [(9,1),(12,1)]),
    ('citta-di-castello-nord', 'Città di Castello — zona nord', ['Città di Castello'], 'PG', [(10,1),(13,1)]),
    ('fascia-appenninica', 'Fascia Appenninica (Costacciaro · Fossato · Scheggia · Sigillo)',
     ['Costacciaro','Fossato di Vico','Scheggia e Pascelupo','Sigillo'], 'PG', [(14,1),(15,1)]),
    ('foligno', 'Foligno', ['Foligno'], 'PG', [(16,1),(17,1)]),
    ('san-terenziano-et-altri', 'San Terenziano · Gualdo Cattaneo · Bastardo · Giano',
     ['San Terenziano','Gualdo Cattaneo','Bastardo','Giano dell\'Umbria'], 'PG', [(18,1),(19,1)]),
    ('gualdo-tadino', 'Gualdo Tadino', ['Gualdo Tadino'], 'PG', [(20,1),(21,1)]),
    ('gubbio', 'Gubbio', ['Gubbio'], 'PG', [(22,1),(23,1)]),
    ('media-valle-del-tevere', 'Media Valle del Tevere', [], 'PG', [(24,1),(25,1)]),
    ('montefalco', 'Montefalco · Madonna della Stella', ['Montefalco','Madonna della Stella'], 'PG', [(26,1),(27,1)]),
    ('norcia', 'Norcia', ['Norcia'], 'PG', [(28,1),(29,1)]),
    ('nocera-valtopina', 'Nocera Umbra · Valtopina', ['Nocera Umbra','Valtopina'], 'PG', [(30,1),(31,1)]),
    ('perugia-et-altri', 'Perugia · Corciano · Deruta · Torgiano',
     ['Perugia','Corciano','Deruta','Torgiano'], 'PG', [(k,1) for k in range(32,49)]),
    ('spello', 'Spello', ['Spello'], 'PG', [(49,1),(50,1)]),
    ('spoleto', 'Spoleto', ['Spoleto'], 'PG', [(51,1),(52,1)]),
    ('terni', 'Terni', ['Terni'], 'TR', [(53,1),(54,1)]),
    ('orvieto', 'Orvieto', ['Orvieto'], 'TR', [(55,1),(56,1)]),
    ('porano', 'Porano', ['Porano'], 'TR', [(57,1),(58,1)]),
    ('narni', 'Narni', ['Narni'], 'TR', [(59,1),(60,1)]),
    ('amelia', 'Amelia', ['Amelia'], 'TR', [(61,1),(62,1)]),
    ('acquasparta-et-altri', 'Acquasparta · Avigliano Umbro · Castel dell\'Aquila · Casteltodino · Montecastrilli · Sangemini',
     ['Acquasparta','Avigliano Umbro','Castel dell\'Aquila','Casteltodino','Montecastrilli','Sangemini'], 'TR', [(63,1),(64,1)]),
    ('arrone-et-altri', 'Arrone · Collestatte · Ferentillo · Marmore · Montefranco · Papigno · Piediluco',
     ['Arrone','Collestatte','Ferentillo','Marmore','Montefranco','Papigno','Piediluco'], 'TR', [(65,1),(66,1)]),
    ('baschi-et-altri', 'Baschi · Guardea · Civitella del Lago · Montecchio · Morre',
     ['Baschi','Guardea','Civitella del Lago','Montecchio','Morre'], 'TR', [(67,1),(68,1)]),
    ('alviano-et-altri', 'Alviano · Attigliano · Giove · Lugnano in Teverina · Penna in Teverina',
     ['Alviano','Attigliano','Giove','Lugnano in Teverina','Penna in Teverina'], 'TR', [(69,1),(70,1)]),
    ('fabro-et-altri', 'Fabro Scalo · Ficulle · Montegabbione · Monteleone d\'Orvieto · Parrano',
     ['Fabro Scalo','Ficulle','Montegabbione','Monteleone d\'Orvieto','Parrano'], 'TR', [(71,1),(72,1)]),
    ('collescipoli-et-altri', 'Collescipoli · Stroncone · Vasciano',
     ['Collescipoli','Stroncone','Vasciano'], 'TR', [(73,1),(74,1)]),
    ('allerona-et-altri', 'Allerona · Castelgiorgio · Castelviscardo',
     ['Allerona','Castelgiorgio','Castelviscardo'], 'TR', [(75,1),(76,1)]),
    ('calvi-otricoli', 'Calvi dell\'Umbria · Otricoli', ['Calvi dell\'Umbria','Otricoli'], 'TR', [(77,1),(78,1)]),
    ('fornole-nera-montoro', 'Fornole · Nera Montoro', ['Fornole','Nera Montoro'], 'TR', [(79,0),(80,0)]),
    ('trasimeno', 'Trasimeno', [], 'PG', [(81,1),(82,1)]),
    ('trevi', 'Trevi', ['Trevi'], 'PG', [(83,1),(84,1)]),
    ('umbertide', 'Umbertide', ['Umbertide'], 'PG', [(85,1),(86,1)]),
]

ambiti_out = []
for amb_id, nome, comuni, prov, fonti in AMBITI:
    n_record = sum(1 for t in TURNI if t['ambito'] == amb_id)
    fonti_out = [fonte(i, bool(s)) for i, s in fonti]
    strutturato = any(s for _, s in fonti)
    ambiti_out.append({
        'id': amb_id, 'nome': nome, 'comuni': comuni, 'provincia': prov,
        'stato': 'strutturato' if strutturato else 'solo_pdf',
        'recordStrutturati': n_record,
        'note': NOTE.get(amb_id, []),
        'fonti': fonti_out,
    })

# turni puliti e ordinati
turni_out = []
for t in TURNI:
    if 'ErroreValidazione' in t:
        continue
    turni_out.append(t)
turni_out.sort(key=lambda t: (t['ambito'], t['inizio'], t['tipo']))

dataset = {
    'meta': {
        'generatoIl': dt.date.today().isoformat(),
        'fonte': BASE + '/Home/Servizi-al-cittadino/Turni-farmacie.aspx',
        'descrizione': 'Turni delle farmacie in Umbria estratti dai PDF ufficiali di Federfarma Umbria. '
                       'I record strutturati sono stati validati automaticamente contro il calendario; '
                       'per gli ambiti contrassegnati solo_pdf consultare il PDF ufficiale.',
        'disclaimer': 'Dati estratti automaticamente dai PDF ufficiali: prima della pubblicazione '
                      'verificare i record contro le fonti. In caso di dubbio fa sempre fede il PDF ufficiale.',
    },
    'ambiti': ambiti_out,
    'turni': turni_out,
}

import os
os.makedirs(REPO + '/data', exist_ok=True)
json.dump(dataset, open(REPO + '/data/turni.json', 'w'), indent=1, ensure_ascii=False)
dividi_dataset(dataset, REPO)

# report markdown
lines = []
lines.append('# Report di estrazione dati\n')
lines.append(f"Data generazione: {dataset['meta']['generatoIl']}\n")
lines.append(f"Record strutturati totali: **{len(turni_out)}**\n")
lines.append('## Copertura per ambito\n')
lines.append('| Ambito | Stato | Record | Fonti PDF |')
lines.append('|---|---|---|---|')
for a in ambiti_out:
    n_pdf = len(a['fonti'])
    lines.append(f"| {a['nome']} | {a['stato']} | {a['recordStrutturati']} | {n_pdf} |")
lines.append('\n## Dettaglio per file\n')
lines.append('| File | Ambito (fonte) | Periodo | Parser | Record | Righe saltate |')
lines.append('|---|---|---|---|---|---|')
for r in REPORT:
    lines.append(f"| {r['file']:02d} | {r['ambito']} | {r['periodo']} | {r['parser']} | {r['record']} | {len(r['righeSaltate'])} |")
lines.append('\n## Righe non parsate (da revisionare)\n')
for r in REPORT:
    if r['righeSaltate']:
        lines.append(f"### File {r['file']:02d} — {r['ambito']} / {r['periodo']}\n")
        for s in r['righeSaltate']:
            lines.append(f"- `{s}`")
        lines.append('')
CORREZIONI = json.load(open(f'{WORK}/correzioni.json')) if os.path.exists(f'{WORK}/correzioni.json') else []
ERRORI = json.load(open(f'{WORK}/errori_raw.json')) if os.path.exists(f'{WORK}/errori_raw.json') else []
lines.append('\n## Correzioni applicate a refusi dei PDF sorgenti\n')
if CORREZIONI:
    for c in CORREZIONI:
        lines.append(f"- File {c['file']:02d}: `{c['inizio']} → {c['fineErrata']}` corretto in "
                     f"`{c['inizio']} → {c['fineCorretta']}`. {c['motivo']}")
    lines.append('\nLe correzioni sono segnalate anche nella nota del record in `data/turni.json`; '
                 'verificarle sul PDF ufficiale prima della pubblicazione.\n')
else:
    lines.append('Nessuna.\n')
lines.append('\n## Errori di validazione residuali (record scartati)\n')
if ERRORI:
    for e in ERRORI:
        lines.append(f"- {e['ambito']} {e['inizio']} → {e['fine']}: {e['ErroreValidazione']}")
    lines.append('')
else:
    lines.append('Nessuno.\n')
lines.append('## Validazione\n')
lines.append('- Ogni record con giorno della settimana esplicito è validato contro il calendario reale; '
             f'errori residuali: **{len(ERRORI)}** (dettaglio sopra).')
lines.append('- Ogni range è controllato: i record con inizio successivo alla fine vengono scartati '
             'e segnalati, non emessi silenziosamente.')
lines.append('- Per le griglie mensili (Gualdo Tadino, Cerreto-Scheggino-Sellano) è verificata la copertura '
             'di ogni giorno del periodo.')
lines.append('- I PDF scannerizzati senza text layer vengono estratti con OCR assistito a canali '
             'indipendenti (vedi «OCR assistito» in scripts/README.md): il dato viene pubblicato '
             'solo se supera le validazioni di scripts/verifica_ocr.py; ogni deviazione dalla '
             'rotazione è confermata da almeno due letture indipendenti e tracciata al PDF ufficiale. '
             'Gli ambiti non ancora estratti restano contrassegnati `solo_pdf` e rimandano al documento ufficiale.\n')
lines.append('\n## OCR assistito (PDF scannerizzati)\n')
lines.append('I PDF della famiglia «ALL. A 11/12-70» (Gubbio, Umbertide, Fascia Appenninica, '
             'Città di Castello) sono scansioni vettorizzate ruotate di 90° senza text layer. '
             'Il flusso di estrazione, riproducibile e documentato in scripts/README.md, usa: '
             'OCR integrale della pagina ruotata a 300 dpi come primo canale, OCR dei singoli '
             'blocchi mensili come secondo canale, vocabolario chiuso delle farmacie dell\'ambito, '
             'validazione contro calendario e festività (inclusa Pasqua) e controllo di continuità '
             'della rotazione. Il dato verificato è committato in scripts/dati_ocr/ e consumato da '
             'estrai_turni.py.\n')
lines.append('\n### Umbertide — verifica OCR 2026–2027\n')
lines.append('- **730 giorni, 1.460 record** (730 diurni + 730 notturni), con diurno e notturno '
             'coincidenti in ogni riga del PDF. 708 giorni concordanti tra OCR integrale e OCR '
             'dei blocchi mensili; i conflitti dell\'11/01/2026 (COMUNALE 2), 03/03/2026 '
             '(COMUNALE 1) e 01/11/2026 (COMUNALE 2), insieme alle 19 code di dicembre lette '
             'da un solo canale, sono confermati da OCR del blocco e zoom 3x.\n')
lines.append('- Rotazione settimanale lunedì-domenica `COMUNALE 2 → BURELLI → COMUNALE 1`. '
             'Le 16 deviazioni confermate da almeno due letture sono: 2026-01-01 COMUNALE 2; '
             '2026-01-06 COMUNALE 1; 2026-05-01 COMUNALE 1; 2026-06-02 BURELLI; '
             '2026-08-15 COMUNALE 2; 2026-12-08 BURELLI; 2026-12-25 COMUNALE 2; '
             '2027-01-01 BURELLI; 2027-01-06 COMUNALE 2; 2027-03-29 COMUNALE 1; '
             '2027-05-01 BURELLI; 2027-06-02 COMUNALE 2; 2027-09-08 COMUNALE 1; '
             '2027-11-01 COMUNALE 2; 2027-12-08 COMUNALE 1; 2027-12-25 BURELLI. '
             'Tutte cadono in festività, incluse Pasquetta 2027, Ognissanti e la festa locale '
             'della Madonna della Reggia (08/09).\n')
lines.append('- Normalizzazione tipografica documentata: l\'08/12/2027 la cella NOTTURNO '
             'stampa `COMUNALE1` senza spazio, normalizzata a `COMUNALE 1` nel vocabolario '
             'chiuso. Nessuna data è stata corretta e nessuna farmacia è stata interpolata.\n')
lines.append('\n### Fascia Appenninica — verifica OCR 2026–2027\n')
lines.append('- **730 giorni, 1.460 record** (730 diurni + 730 notturni), vocabolario chiuso '
             'di 4 farmacie: RENZI (Costacciaro), DI SIGILLO (Sigillo), CLEMENTI (Scheggia), '
             'DEL SAGITTARIO (Fossato di Vico). 1.458 celle su 1.460 concordanti tra OCR '
             'integrale e OCR dei blocchi mensili; l\'unico conflitto, il notturno del '
             '05/01/2026, è risolto a `CLEMENTI` con OCR del blocco e zoom 3x.\n')
lines.append('- La riga «31 novembre» letta dall\'OCR integrale 2027 è un artefatto di '
             'riconoscimento: novembre 2027 ha 30 giorni e il blocco mensile termina al '
             'giorno 30, confermato da OCR del blocco e zoom 3x. Nessuna data inventata.\n')
lines.append('- Diurno e notturno coincidono in 723 giorni su 730. Nei 7 giorni di vigilia '
             'di festività il PDF assegna diurno e notturno a farmacie diverse, riportato '
             'come da fonte: 05/01/2026 (D=DI SIGILLO, N=CLEMENTI), 30/04/2026 '
             '(D=DEL SAGITTARIO, N=CLEMENTI), 01/06/2026 (D=CLEMENTI, N=DI SIGILLO), '
             '24/12/2026 (D=RENZI, N=DEL SAGITTARIO), 31/12/2026 (D=DEL SAGITTARIO, '
             'N=CLEMENTI), 05/01/2027 (D=CLEMENTI, N=DI SIGILLO), 01/06/2027 '
             '(D=CLEMENTI, N=DEL SAGITTARIO).\n')
lines.append('- Rotazione notturna settimanale (venerdì→giovedì) **non ciclica**: l\'ordine '
             'delle farmacie varia di settimana in settimana nel documento sorgente. Non '
             'è stato imposto alcun ciclo in validazione e nessun valore è stato '
             'interpolato; ogni cella è tracciata al PDF con almeno due letture '
             'indipendenti. Normalizzazioni OCR documentate: «DI SEGULO»→DI SIGILLO e '
             '«CLENENTI»→CLEMENTI (refusi di riconoscimento, non stampati nel PDF).\n')
lines.append('\n### Città di Castello urbane — verifica OCR 2026–2027\n')
lines.append('- **730 giorni, 954 record** (224 diurni + 730 notturni), vocabolario chiuso '
             'di 6 farmacie: LA TINA, BOTTEGHI, DUCCI, FRANCESCHETTI, ORTALLI e '
             'TIFERNATI SRL N. 2. Tutte le 1.460 celle concordano tra OCR integrale e '
             'blocchi mensili dopo la normalizzazione delle varianti OCR.\n')
lines.append('- Diurno presente in tutti i 104 sabati, nelle domeniche e nei festivi; '
             'festività locale dei Santi Florido e Amanzio il 13/11. Il PDF stampa anche '
             'un diurno feriale il 30/11/2026 (TIFERNATI SRL N. 2) e il 04/10/2027 '
             '(BOTTEGHI), senza indicarne la causale: entrambi i diurni sono confermati '
             'dai due canali e da zoom 3x e pubblicati come da fonte.\n')
lines.append('- Rotazione notturna giornaliera `LA TINA → BOTTEGHI → DUCCI → '
             'FRANCESCHETTI → ORTALLI → TIFERNATI SRL N. 2`. Le 28 deviazioni, tutte '
             'confermate da entrambi i canali, sono: 2026-01-02 FRANCESCHETTI; '
             '2026-04-05 DUCCI; 2026-04-07 DUCCI; 2026-04-25 ORTALLI; '
             '2026-04-26 FRANCESCHETTI; 2026-05-01 TIFERNATI SRL N. 2; '
             '2026-05-02 FRANCESCHETTI; 2026-06-02 LA TINA; '
             '2026-06-03 TIFERNATI SRL N. 2; 2026-11-01 BOTTEGHI; '
             '2026-11-02 BOTTEGHI; 2026-12-08 DUCCI; 2026-12-09 DUCCI; '
             '2026-12-24 FRANCESCHETTI; 2026-12-27 DUCCI; 2027-01-06 DUCCI; '
             '2027-01-07 BOTTEGHI; 2027-04-25 TIFERNATI SRL N. 2; '
             '2027-04-26 DUCCI; 2027-05-01 LA TINA; 2027-05-02 DUCCI; '
             '2027-06-02 BOTTEGHI; 2027-06-03 ORTALLI; 2027-11-01 DUCCI; '
             '2027-11-02 LA TINA; 2027-12-08 FRANCESCHETTI; '
             '2027-12-09 BOTTEGHI; 2027-12-31 BOTTEGHI.\n')
lines.append('- Il 13/01/2027 l\'OCR integrale legge il weekday come VEN; il blocco '
             'mensile, il calendario e lo zoom 3x confermano MER. Normalizzazioni '
             'documentate: TRERNATI/TPERNATI→TIFERNATI, DUCOI→DUCCI, '
             'FRANCESCCHETTI→FRANCESCHETTI e spazio tipografico uniformato in '
             '`TIFERNATI SRL N. 2`. Nessuna data o farmacia è stata interpolata.\n')
lines.append('\n### Città di Castello zona nord — verifica OCR 2026–2027\n')
lines.append('- **730 giorni, 730 record diurni**, nessun notturno perché la colonna '
             'non esiste nel PDF. Vocabolario chiuso di 4 farmacie: TIFERNATI SRL N.1, '
             'ROSATI, EREDI CRISTINI SNC ed EREDI POLVERINI. 727 celle concordanti '
             'tra OCR integrale e blocchi mensili; i giorni 29-31/03/2027, mancanti '
             'nell\'OCR integrale, sono confermati da blocco mensile e zoom 3x.\n')
lines.append('- La riga «31 settembre 2026» letta dall\'OCR integrale è un artefatto: '
             'il blocco mensile termina al giorno 30, confermato da OCR e zoom 3x. '
             'Nessuna data inventata.\n')
lines.append('- Rotazione settimanale `TIFERNATI SRL N.1 → ROSATI → EREDI CRISTINI SNC '
             '→ EREDI POLVERINI`, con base dominante non ambigua in ogni settimana. '
             'Le 16 deviazioni, tutte confermate da almeno due canali, sono: '
             '2026-01-01 EREDI CRISTINI SNC; 2026-01-06 TIFERNATI SRL N.1; '
             '2026-04-06 EREDI POLVERINI; 2026-04-25 ROSATI; '
             '2026-05-01 EREDI CRISTINI SNC; 2026-06-02 TIFERNATI SRL N.1; '
             '2026-08-15 EREDI POLVERINI; 2026-12-25 EREDI CRISTINI SNC; '
             '2026-12-26 TIFERNATI SRL N.1; 2027-01-01 EREDI POLVERINI; '
             '2027-03-29 EREDI CRISTINI SNC; 2027-05-01 TIFERNATI SRL N.1; '
             '2027-06-02 EREDI POLVERINI; 2027-10-04 ROSATI; '
             '2027-11-01 EREDI CRISTINI SNC; 2027-12-08 TIFERNATI SRL N.1.\n')
lines.append('- Nel 2027 il PDF stampa la forma breve `EREDI CRISTINI`, uniformata '
             'alla ragione sociale `EREDI CRISTINI SNC` già stampata nel 2026 e '
             'verificata sul web. Varianti OCR documentate: TIFERNAITI→TIFERNATI e '
             'ROSAITI→ROSATI. Nessun notturno o valore è stato interpolato.\n')
lines.append('\n### Città di Castello zona sud — verifica OCR 2026–2027\n')
lines.append('- **730 giorni, 730 record diurni**, nessun notturno perché la colonna '
             'non esiste nel PDF. Vocabolario chiuso di 4 farmacie: BONDI, CIMA, '
             'PASCUCCI e TIFERNATI SRL N.3. Tutte le 730 celle DIURNO concordano tra '
             'OCR integrale e blocchi mensili dopo la normalizzazione documentata; '
             'anche tutti i 730 weekday di entrambi i canali corrispondono al calendario. '
             'Nessuna data invalida o riga duplicata.\n')
lines.append('- Rotazione settimanale non unica, validata nei tre segmenti effettivamente '
             'stampati: dal 01/01 al 31/05/2026 `BONDI → CIMA → PASCUCCI → TIFERNATI '
             'SRL N.3`, senza deviazioni; dal 01/06/2026 `BONDI → CIMA → TIFERNATI '
             'SRL N.3 → PASCUCCI`; nel 2027 `BONDI → TIFERNATI SRL N.3 → CIMA → '
             'PASCUCCI`. Le 10 deviazioni, tutte confermate da entrambi i canali, sono: '
             '2026-12-26 TIFERNATI SRL N.3 (base PASCUCCI); 2027-03-29 base CIMA '
             '(atteso TIFERNATI SRL N.3); 2027-04-05 base TIFERNATI SRL N.3 (atteso '
             'PASCUCCI); 2027-04-12 base BONDI (atteso CIMA); 2027-04-19 base PASCUCCI '
             '(atteso TIFERNATI SRL N.3); 2027-04-26 base TIFERNATI SRL N.3 (atteso '
             'BONDI); 2027-08-09 base TIFERNATI SRL N.3 (atteso BONDI); 2027-08-16 '
             'base BONDI (atteso CIMA); 2027-08-23 base CIMA (atteso TIFERNATI SRL N.3); '
             '2027-12-25 CIMA (base PASCUCCI). Valori pubblicati come da fonte, senza '
             'reimpostare il ciclo.\n')
lines.append('- Nel 2027 il PDF stampa `FARMACIA BONDI`, `FARMACIE TIFERNATI 3`, '
             '`FARMACIA CIMA` e `FARMACIA PASCUCCI`, uniformate al vocabolario chiuso '
             'usato nel 2026; TIFERNATI SRL N.3 è la ragione sociale stampata nel 2026 '
             'e verificata sul web. Le letture SONDI, TIPERNATI e PASCUCO dell\'OCR '
             'integrale sono errori di riconoscimento: zoom del vocabolario e canali '
             'mensili confermano BONDI, TIFERNATI e PASCUCCI. Nessun notturno, data o '
             'valore è stato interpolato.\n')
lines.append('\n### Gualdo Tadino — verifica OCR 2027\n')
lines.append('- **365 giorni, 730 record** (365 diurni + 365 notturni) per il 2027, '
             'senza modificare i 730 record del 2026. Le 1.095 '
             'celle giorno/weekday/farmacie danno 1.093 concordanze tra OCR integrale e '
             'blocchi mensili; tutte le 730 celle farmacia concordano. Nessuna data '
             'mancante, invalida o duplicata. Vocabolario chiuso CAPECI/COMUNALE: la '
             'grafia CAPECI con una sola C è confermata da zoom e sito ufficiale, '
             'COMUNALE dal Comune.\n')
lines.append('- Le uniche due celle in conflitto sono weekday: il 27/10/2027 l\'OCR '
             'integrale legge MAR, mentre blocco mensile, calendario e zoom 3x confermano '
             'MER; il 02/12/2027 legge MER, mentre gli stessi controlli confermano GIO. '
             'Nessuna cella farmacia è stata risolta per interpolazione.\n')
lines.append('- Base settimanale alternata `CAPECI → COMUNALE → CAPECI`, senza rotture '
             'tra le basi dei lunedì. Le 21 deviazioni notturne interne alle settimane, '
             'tutte confermate dai due canali, sono: 2027-01-01 CAPECI (base COMUNALE); '
             '01-05 e 01-06 COMUNALE (base CAPECI); 01-14 e 01-15 CAPECI (base COMUNALE); '
             '03-29 COMUNALE (base CAPECI); 09-10, 09-11, 09-12, 09-25 e 09-26 CAPECI '
             '(base COMUNALE); 10-01, 10-02 e 10-03 COMUNALE (base CAPECI); 10-04 CAPECI '
             '(base COMUNALE); 10-15, 10-16 e 10-17 COMUNALE (base CAPECI); 12-24 e '
             '12-25 COMUNALE (base CAPECI); 12-31 CAPECI (base COMUNALE). Le 17 '
             'deviazioni diurne occorrono negli stessi giorni, eccetto 05/01, 14/01, 24/12 e '
             '31/12. Valori pubblicati come da fonte.\n')
lines.append('- Diurno e notturno divergono in quattro giorni, concordi nei due canali: '
             '05/01/2027 D=CAPECI N=COMUNALE; 14/01/2027 D=COMUNALE N=CAPECI; '
             '24/12/2027 D=CAPECI N=COMUNALE; 31/12/2027 D=COMUNALE N=CAPECI. '
             'Il PDF non indica orari: nessun orario è stato inventato.\n')
lines.append('\n### San Terenziano · Gualdo Cattaneo · Bastardo · Giano — verifica 2026–2027\n')
lines.append('- **79 turni settimanali**, 53 dalla fonte 18 e 26 dalla fonte 19, con '
             'copertura continua dal 29/06/2026 al 03/01/2028 (fine esclusa). Le 53 '
             'righe della fonte 18 concordano tra text layer e OCR; le 26 della seconda '
             'pagina della fonte 19 concordano tra OCR integrale e quattro blocchi. '
             'La prima pagina della fonte 19 duplica 26 righe della fonte 18, senza '
             'conflitti, ed è stata esclusa dal conteggio.\n')
lines.append('- Le intestazioni ufficiali «notturno e festivo» e «dal Lun. al Lun.» '
             'confermano turni settimanali: i precedenti 53 record di un solo giorno '
             'sono stati corretti in range di sette giorni, con fine al lunedì successivo '
             'esclusa. Orari diurni, notturni e rinvio dopo le 24:00 a Farmacia Bartoli '
             'sono conservati nel record. Le date di fine derivano solo dalla regola '
             'settimanale stampata; nessuna farmacia o festività è stata aggiunta.\n')
lines.append('- Nella seconda pagina della fonte 19 l\'intestazione stampa «2° semestre '
             '2025», ma tutte le date sono del 2027, cadono di lunedì nel 2027 e il link '
             'ufficiale etichetta il documento come II semestre 2027: anomalia della fonte '
             'documentata, senza modifica silenziosa. Il 09/08/2027 non ha numero '
             'progressivo; data e farmacia sono confermate da entrambi i canali e il '
             'numero non viene usato.\n')
lines.append('- Nomi abbreviati uniformati a `Comunale Giano`, `Farchioni Bastardo`, '
             '`Pontini Ponte di Ferro G.Cattaneo` e `Graziani S.Terenziano`, forme '
             'presenti nel documento ufficiale 2023 usato solo per vocabolario e formato '
             'e riscontrate sui siti delle farmacie/comune. Nessun dato 2023 importato.\n')
lines.append('- Rispetto al ciclo dominante `Comunale Giano → Farchioni Bastardo → '
             'Pontini Ponte di Ferro G.Cattaneo → Graziani S.Terenziano`, le 14 '
             'deviazioni confermate da entrambi i canali sono: 2026-07-27 Pontini; '
             '2026-08-03 Comunale Giano; 2026-08-10 Graziani; 2026-08-17 Farchioni; '
             '2026-08-24 Comunale Giano; 2027-01-04 Comunale Giano; 2027-01-11 Graziani; '
             '2027-01-18 Farchioni; 2027-08-02 Pontini; 2027-08-09 Farchioni; '
             '2027-08-16 Graziani; 2027-11-01 Graziani; 2027-11-08 Pontini; '
             '2027-11-15 Comunale Giano. Valori pubblicati come da fonte, senza '
             'reimpostare il ciclo.\n')
lines.append('\n### Porano — verifica OCR 2026–2027\n')
lines.append('- **15 turni settimanali, 105 giorni**: 8 dalla fonte 57 (56 giorni nel 2026) '
             'e 7 dalla fonte 58 (49 giorni nel 2027), dal sabato 09:00 al sabato '
             'successivo 09:00 con fine esclusa. Nel 2026 tutte le 8 righe (24/24 celle '
             'data/farmacia) concordano tra OCR integrale a 300 dpi e OCR dei singoli '
             'ritagli di riga; nel 2027 tutte le 7 righe concordano tra text layer e OCR '
             'integrale. Nessun conflitto, nessuna data corretta e nessuna rotazione da '
             'validare, essendo presente una sola farmacia.\n')
lines.append('- Gli intervalli non elencati non sono stati riempiti: il piè di pagina '
             'afferma che negli altri periodi il servizio è assicurato dalle farmacie in '
             'turno nel Comune di Orvieto. La nota precedente era tronca prima di «COMUNE '
             'DI ORVIETO» ed è stata ripristinata dalla doppia lettura del piè di pagina.\n')
lines.append('- Vocabolario chiuso `DRAGONI`. Nei prospetti il campo della farmacia riporta '
             '`PORANO`, che indica la località; la lettera ufficiale USL Umbria 2 protocollo '
             '297692, pubblicata dall\'Ordine dei Farmacisti di Terni, è indirizzata alle '
             'farmacie, tra cui `DRAGONI SNC`, e al Comune di Porano. La lettera ufficiale '
             '2024 usa `DRAGONI` e gli elenchi pubblici identificano la Farmacia '
             'Dragoni come unica farmacia del comune. Il nome è quindi normalizzato in '
             '`DRAGONI` per entrambi gli anni, senza modificare le date 2027; i documenti '
             'aggiuntivi sono usati solo per il vocabolario, non per importare turni.\n')
lines.append('\n### Narni — verifica OCR 2026–2027\n')
lines.append('- **227 record unici**: 105 turni settimanali, 99 seconde farmacie del '
             'sabato e 23 assegnazioni festive. Le fonti producono 230 assegnazioni '
             'grezze (114 dalla 59 e 116 dalla 60); sono eliminati tre duplicati identici '
             'nella sovrapposizione: settimana 28/12/2026, sabato 02/01/2027 e festività '
             '01/01/2027, conservando il riferimento alla fonte 60.\n')
lines.append('- Le 105 settimane uniche sono continue dal 29/12/2025 al 03/01/2028 '
             '(fine esclusa), 735 giorni senza rotture del ciclo `ALBERTI → COMUNALE → '
             'CARDUCCI → PALLOTTA`. Anche ogni seconda farmacia del sabato è quella '
             'successiva nel ciclo, senza deviazioni. Le sei celle del sabato vuote nel '
             'PDF restano senza record diurno: 25/04/2026, 15/08/2026, 26/12/2026, '
             '01/05/2027, 25/12/2027 e 01/01/2028.\n')
lines.append('- Nel 2026 tutte le 53 righe settimanali e le 10 righe festive sono '
             'confermate da OCR integrale e blocchi ritagliati. L\'unico conflitto nasce '
             'da un bordo sovrapposto sulla riga 04/05/2026: OCR integrale, blocco '
             'completo e zoom 3x esatto confermano settimanale CARDUCCI e sabato '
             '09/05/2026 PALLOTTA. Nel 2027 tutte le 53 righe settimanali e le 12 righe '
             'festive concordano tra text layer, OCR integrale e blocchi.\n')
lines.append('- Le festività sono range dalle 08:30 del giorno indicato alle 08:30 del '
             'giorno successivo, con fine esclusa. Il 03/05/2026 sono elencate CARDUCCI '
             'e PALLOTTA; il 03/05/2027 ALBERTI e COMUNALE. La colonna aggiuntiva non '
             'ha un\'etichetta di ruolo: sono pubblicate assegnazioni separate, senza '
             'inventare turno/appoggio. La festività 01/01/2027 è duplicata nelle due '
             'fonti e pubblicata una sola volta.\n')
lines.append('- Il refuso della fonte 60 `DAL 20/12/2027 AL 27/01/2027` è corretto in '
             '`AL 27/12/2027`: text layer, OCR, blocchi e zoom confermano la stampa '
             'errata, mentre la riga successiva inizia il 27/12/2027 e termina il '
             '03/01/2028. Il CSV conserva il valore grezzo e il record corregtto porta '
             'la nota di correzione. Sono inoltre separati i nomi che il parser '
             'precedente fondeva con date e seconde farmacie, il tipo settimanale non '
             'è più notturno e le note sui servizi e sugli orari stagionali sono complete.\n')
lines.append('- Vocabolario chiuso `ALBERTI`, `CARDUCCI`, `COMUNALE`, `PALLOTTA`, '
             'confermato dalle lettere ufficiali USL Umbria 2 pubblicate '
             'dall\'Ordine dei Farmacisti di Terni per entrambi gli anni e dai siti '
             'istituzionali/elenchi delle farmacie di Narni.\n')
lines.append('\n### Amelia — verifica OCR 2026–2027\n')
lines.append('- **150 record unici**: 106 turni settimanali e 22 festività, ciascuna '
             'scomposta nel diurno 09:00–20:00 del singolo giorno (fine inclusa) e nel '
             'notturno 20:00–09:00 fino al giorno successivo (fine esclusa). Le fonti '
             'producono 152 record grezzi (77 dalla 61 e 75 dalla 62); il 01/01/2027 '
             'VIA RIMEMBRANZE 38 è identico in entrambe e viene pubblicato una sola volta '
             'per tipo, conservando il riferimento alla fonte 62.\n')
lines.append('- Le 106 settimane uniche sono continue dal 27/12/2025 al 08/01/2028 '
             '(fine esclusa), 742 giorni, con orario stampato 08:30–08:30 da sabato a '
             'sabato. Le due sedi si alternano a ogni settimana senza rotture: VIA DELLA '
             'REPUBBLICA 11 e VIA RIMEMBRANZE 38. Non sono stati interpolati giorni o '
             'celle assenti.\n')
lines.append('- Nel 2026 tutte le 53 righe settimanali e le 12 festive concordano tra '
             'OCR integrale a 300 dpi e OCR dei blocchi ritagliati. Nel 2027 tutte le 53 '
             'righe settimanali e le 11 festive concordano tra text layer, OCR integrale '
             'e blocchi. Il confronto cella per cella non ha prodotto conflitti; calendario '
             'e alternazione settimanale non segnalano deviazioni.\n')
lines.append('- Vocabolario chiuso con due sedi distinte, non fuse in un\'unica farmacia: '
             '`BONANNI`, Via della Repubblica 11 (Maria Cristina), e `BONANNI ALTA`, Via '
             'Rimembranze 38 (Daniela). I PDF indicano le sedi per indirizzo; la '
             'corrispondenza con i nomi è confermata dalle lettere ufficiali USL Umbria 2 '
             'pubblicate dall\'Ordine dei Farmacisti di Terni e dagli elenchi pubblici '
             'delle farmacie. I documenti aggiuntivi sono usati solo per il vocabolario, '
             'non per importare turni.\n')
lines.append('\n### Acquasparta e altri — verifica OCR 2026–2027\n')
lines.append('- **126 record unici**: 105 turni settimanali e 21 festività diurne. Le '
             'fonti producono 127 record grezzi (64 dalla 63 e 63 dalla 64); la settimana '
             '26/12/2026–02/01/2027 è identica in entrambe e viene pubblicata una sola '
             'volta, conservando il riferimento alla fonte 64.\n')
lines.append('- Le 105 settimane uniche sono continue dal 27/12/2025 al 01/01/2028 '
             '(fine esclusa), 735 giorni, con orario stampato 09:00–09:00 da sabato a '
             'sabato. Il ciclo `SANGEMINI → MONTECASTRILLI → AVIGLIANO → ACQUASPARTA → '
             'CASTEL DELL\'AQUILA → CASTELTODINO` non presenta deviazioni. Le festività '
             'sono pubblicate solo nel singolo giorno indicato, 09:00–20:00 con fine '
             'inclusa; il notturno è già compreso nel turno settimanale.\n')
lines.append('- Nel 2026 tutte le 53 righe settimanali e le 11 festive concordano tra '
             'OCR integrale a 300 dpi e OCR dei blocchi ritagliati. Nel 2027 tutte le 53 '
             'righe settimanali e le 10 festive concordano tra text layer, OCR integrale '
             'e blocchi; la festività 25/12/2027 è inoltre confermata da zoom 3x. Il '
             'confronto cella per cella non ha prodotto conflitti.\n')
lines.append('- Vocabolario chiuso: `BRUTTI` (Acquasparta), `BETTELLI SNC` (Avigliano), '
             '`ROTINI` (Castel dell\'Aquila), `BETTELLI MARTA` (Casteltodino), `CATASTINI` '
             '(Montecastrilli) e `CARINI` (Sangemini). I PDF indicano la località, non il '
             'nome della farmacia; la corrispondenza è confermata dall\'elenco ufficiale '
             'dell\'Ordine dei Farmacisti di Terni al 01/07/2022 e dai siti/elenchi '
             'pubblici delle farmacie. Le due Bettelli sono entità e sedi distinte e non '
             'sono state fuse. Le fonti aggiuntive sono usate solo per il vocabolario.\n')
lines.append('- La nota generale «farmacie aperte il sabato (feriale) dalle 16 alle 20» '
             'è conservata nelle note dell\'ambito, senza trasformarla in record '
             'giornalieri interpolati. Nessuna cella vuota o data assente è stata '
             'riempita.\n')
lines.append('\n### Arrone e altri — verifica OCR 2026–2027\n')
lines.append('- **127 record unici**: 106 turni settimanali e 21 festività diurne. Le '
             'fonti producono 130 record grezzi (64 dalla 65 e 66 dalla 66). Sono '
             'deduplicate la settimana 26/12/2026–02/01/2027 PAPIGNO e le festività '
             '26/12/2026 MONTEFRANCO e 01/01/2027 PIEDILUCO, tutte identiche nelle due '
             'fonti; per tutti e tre i record è conservato il riferimento alla fonte 66.\n')
lines.append('- Le 106 settimane uniche sono continue dal 27/12/2025 al 08/01/2028 '
             '(fine esclusa), 742 giorni, con orario stampato 09:00–09:00 da sabato a '
             'sabato. Le festività sono pubblicate solo nel singolo giorno indicato, '
             '09:00–20:00 con fine inclusa; il notturno è già compreso nel turno '
             'settimanale.\n')
lines.append('- Il ciclo dominante `MONTEFRANCO → ARRONE → COLLESTATTE → PAPIGNO → '
             'MARMORE → PIEDILUCO → FERENTILLO` presenta quattro deviazioni stampate '
             'all\'inizio del 2026: 03/01 PAPIGNO invece di ARRONE; 10/01 COLLESTATTE '
             'invece di MARMORE; 17/01 ARRONE invece di PAPIGNO; 24/01 MARMORE invece '
             'di COLLESTATTE. Ogni valore è confermato da OCR integrale e blocco, con '
             'date e weekday allineati: sono pubblicate come stampate, senza correggere '
             'il ciclo. Dal 24/01 la rotazione dominante riprende regolarmente.\n')
lines.append('- Nel 2026 tutte le 53 righe settimanali e le 11 festive concordano tra '
             'OCR integrale a 300 dpi e blocchi ritagliati. Nel 2027 tutte le 54 righe '
             'settimanali e le 12 festive concordano tra text layer, OCR integrale e '
             'blocchi. Un ritaglio parziale aveva troncato il 25/04/2026 in 05/04: '
             'tabella completa e zoom 3x confermano 25/04/2026 MONTEFRANCO; nessun '
             'conflitto residuo.\n')
lines.append('- Vocabolario chiuso: `ANGELICI` (Arrone), `FATATI` (Collestatte), '
             '`CASCELLI` (Ferentillo), `COMUNALE 3` (Marmore), `MONTEFRANCO` '
             '(Montefranco), `MARCHETTI` (Papigno) e `LE NAIADI` (Piediluco). I PDF '
             'indicano la località; la corrispondenza è confermata dall\'elenco '
             'ufficiale dell\'Ordine dei Farmacisti di Terni al 01/07/2022 e dai '
             'siti/elenchi pubblici delle farmacie. Le fonti aggiuntive sono usate solo '
             'per il vocabolario.\n')
lines.append('- La nota generale sulle farmacie aperte il sabato (feriale) dalle 16 '
             'alle 20 è conservata nelle note dell\'ambito, senza trasformarla in record '
             'giornalieri interpolati. Nel 2026 la stampa reca il refuso «FESTE APERTE», '
             'mentre nel 2027 è «FARMACIE APERTE»: nelle note è usata la forma '
             'normalizzata «FARMACIE APERTE», senza modificare alcun turno. Nessuna '
             'cella vuota o data assente è stata riempita.\n')
lines.append('\n### Baschi e altri — verifica OCR 2026–2027\n')
lines.append('- **106 record unici**, tutti settimanali: le fonti producono 107 righe '
             'grezze (53 dalla 67 e 54 dalla 68). La settimana 26/12/2026–02/01/2027 '
             'BASCHI è identica in entrambe e viene pubblicata una sola volta, '
             'conservando il riferimento alla fonte 68.\n')
lines.append('- Le 106 settimane uniche sono continue dal 27/12/2025 al 08/01/2028 '
             '(fine esclusa), 742 giorni, con orario stampato 09:00–09:00 da sabato a '
             'sabato. Il ciclo `CIVITELLA DEL LAGO → GUARDEA → BASCHI → MORRE → '
             'MONTECCHIO` non presenta deviazioni. Nei PDF non esiste una tabella delle '
             'festività: la nota dichiara che domeniche, notti e festività '
             'infrasettimanali sono coperte dal turno settimanale, quindi non sono stati '
             'creati record festivi.\n')
lines.append('- Nel 2026 tutte le 53 righe concordano tra OCR integrale a 300 dpi e '
             'blocchi ritagliati; nel 2027 tutte le 54 concordano tra text layer, OCR '
             'integrale e blocchi. Una lettura di bordo `05/08–18/08` e altre chiavi con '
             'un solo canale sono state escluse. Zoom 3x e doppio canale confermano '
             '08/08/2026–15/08/2026 BASCHI; nessun conflitto residuo nei dati pubblicati.\n')
lines.append('- Vocabolario chiuso: `BARTELLA` (Baschi), `TRIPPETTA` (Guardea), '
             '`SCUDERO` (Civitella del Lago), `PASSERI` (Montecchio) e `TROTTA` '
             '(Morre). La corrispondenza è confermata dall\'elenco ufficiale '
             'dell\'Ordine dei Farmacisti di Terni al 01/07/2022 e dai siti/elenchi '
             'pubblici; Bartella risulta inoltre in turno nella settimana 10–17/01/2026, '
             'coerente col prospetto. Le fonti aggiuntive sono usate solo per il '
             'vocabolario.\n')
lines.append('- La nota generale sulle aperture del sabato pomeriggio è conservata '
             'senza generare record giornalieri interpolati. Nel 2026 la stampa reca '
             '«FESTE APERTE», nel 2027 «FARMACIE APERTE»: nelle note è usata la forma '
             'normalizzata «FARMACIE APERTE», senza modificare alcun turno.\n')
lines.append('\n### Alviano e altri — verifica OCR 2026–2027\n')
lines.append('- **127 record unici**: 106 settimane e 21 festività. Le fonti producono '
             '129 righe grezze (64 dalla 69 e 65 dalla 70). Sono deduplicate la settimana '
             '26/12/2026–02/01/2027 LUGNANO e la festività 01/01/2027 ALVIANO, identiche '
             'nelle due fonti; per entrambe è conservato il riferimento alla fonte 70.\n')
lines.append('- Le 106 settimane uniche sono continue dal 27/12/2025 al 08/01/2028 '
             '(fine esclusa), 742 giorni, con orario stampato 09:00–09:00 da sabato a '
             'sabato. Il ciclo `GIOVE → ATTIGLIANO → LUGNANO → PENNA → ALVIANO` non '
             'presenta deviazioni. Le 21 festività sono pubblicate nel singolo giorno '
             'indicato, 09:00–20:00 con fine inclusa, anche quando cade di sabato '
             '(26/12/2026): le date sono fedeli alla stampa, senza riclassificazioni.\n')
lines.append('- Nel 2026 tutte le 53 righe settimanali e le 11 festive concordano tra '
             'OCR integrale a 300 dpi e blocchi ritagliati; nel 2027 tutte le 54 settimanali '
             'e le 11 festive concordano tra text layer, OCR integrale e blocchi. La lettura '
             'di bordo `03/06/2027–12/06/2027 GIOVE`, sostenuta da un solo canale, è stata '
             'esclusa: text layer, OCR integrale, blocco e zoom 3x confermano '
             '`05/06/2027–12/06/2027 GIOVE`. Nessun conflitto residuo nei dati pubblicati.\n')
lines.append('- Vocabolario chiuso: `DEL CASTELLO` (Alviano), `LUPATTELLI` (Attigliano), '
             '`GALENICA DR. NICOLA JEVA` (Giove), `FARMAPUBBLISANITARIA LUGNANO IN TEVERINA` '
             '(Lugnano) e `SAN VALENTINO` (Penna). La corrispondenza è verificata con '
             'l\'elenco ufficiale dell\'Ordine dei Farmacisti di Terni al 01/07/2022, il sito '
             'del Comune di Lugnano e fonti pubbliche delle farmacie. Per Giove la denominazione '
             'pubblica corrente include `JEVA`, presente nell\'elenco come `FARMACIA JEVA`; '
             'per Penna è usato il nome della farmacia, non il cognome della titolare.\n')
lines.append('- Le note su chiusura pomeridiana, domeniche, notturno e aperture del sabato '
             'sono conservate senza generare record giornalieri interpolati. Il turno '
             'settimanale resta distinto dalle assegnazioni festive stampate.\n')
lines.append('\n### Fabro e altri — verifica OCR 2026–2027\n')
lines.append('- **149 record unici**: 105 settimane, 22 diurni festivi e 22 notturni. '
             'Le 128 righe di staging (65 dalla 71 e 63 dalla 72) generano 151 assegnazioni, '
             'perché ogni data festiva produce diurno e notturno. Il 01/01/2027 MONTEGABBIONE '
             'è identico nelle due fonti: i due record duplicati sono pubblicati una sola volta, '
             'con riferimento alla fonte 72. Non ci sono settimane duplicate.\n')
lines.append('- Le 105 settimane sono continue dal 27/12/2025 al 01/01/2028 (fine esclusa), '
             '735 giorni con ultimo giorno coperto 31/12/2027 e orario stampato 20:00–20:00. '
             'Ogni festività è pubblicata con diurno 09:00–20:00 nel singolo giorno e notturno '
             '20:00–09:00 fino al giorno successivo, con fine esclusa come negli altri ambiti.\n')
lines.append('- La rotazione **non è ciclica**. Rispetto al ciclo iniziale `FABRO → FICULLE → '
             'MONTELEONE → PARRANO → MONTEGABBIONE` si contano 58 cambi di sequenza, presenti '
             'nelle letture concordanti e pubblicati come stampati. Il parser valida continuità '
             'e profilo delle transizioni, senza normalizzare le inversioni.\n')
lines.append('- Quattro intervalli stampati derogano al sabato–sabato di sette giorni: '
             '08/08/2026–16/08/2026 MONTEGABBIONE (8 giorni), 16/08/2026–22/08/2026 PARRANO '
             '(6), 27/11/2027–05/12/2027 FICULLE (8) e 05/12/2027–11/12/2027 MONTEGABBIONE (6). '
             'Sono confermati da OCR integrale, blocchi, text layer dove presente e controllo '
             'visivo mirato; sono mantenuti senza correzioni e la continuità non presenta gap.\n')
lines.append('- Nel 2026 tutte le 53 righe settimanali e le 12 festive concordano tra OCR '
             'integrale e blocchi; nel 2027 tutte le 52 settimanali e le 11 festive concordano '
             'tra text layer, OCR integrale e blocchi. Il ritaglio parziale '
             '`16/01/2026–17/01/2026 MONTELEONE`, a canale singolo, è escluso: i due canali '
             'confermano `10/01/2026–17/01/2026 MONTELEONE`. Nessun conflitto residuo.\n')
lines.append('- Vocabolario chiuso: `TEDESCHINI` (Fabro), `PROSPERINI` (Ficulle), `VALERI` '
             '(Montegabbione), `TRIPPETTA` (Monteleone) e `COMUNALE` (Parrano), verificato '
             'con l\'elenco ufficiale dell\'Ordine dei Farmacisti di Terni al 01/07/2022 e '
             'fonti pubbliche dei Comuni/farmacie. `MONTELEONE` e `MONTELEONE D’ORVIETO` '
             'sono normalizzati alla stessa località. Le note generali sono conservate senza '
             'ulteriori record interpolati.\n')
lines.append('\n### Collescipoli · Stroncone · Vasciano — verifica OCR 2026–2027\n')
lines.append('- **124 record unici nell\'ambito concordato dei soli dati univoci**: 105 notti '
             'settimanali e 19 festività di un solo giorno. Le 125 righe di staging (63 dalla 73 '
             'e 62 dalla 74) contengono una notte identica in entrambe le fonti, '
             '28/12/2026–04/01/2027 VASCIGLIANO = BONIFAZI, pubblicata una sola volta con '
             'riferimento alla fonte 74.\n')
lines.append('- Le 105 notti sono continue dal 29/12/2025 al 03/01/2028 (fine esclusa), '
             '735 giorni con ultimo giorno coperto 02/01/2028 e orario stampato 20:00 del '
             'lunedì–09:00 del lunedì successivo. Il ciclo `COLLESCIPOLI → VASCIGLIANO → '
             'STRONCONE` non presenta deviazioni. Le 19 festività sono pubblicate solo nel '
             'singolo giorno stampato, 09:00–20:00 con fine inclusa.\n')
lines.append('- Nel 2026 tutte le celle canoniche hanno due letture concordanti tra OCR '
             'integrale e blocchi; nel 2027 hanno tre letture concordanti, con in più il text '
             'layer. Le letture di bordo non sostenute da entrambi i canali non sono state '
             'usate. Resta un conflitto tra le due fonti per il 01/01/2027: il PDF 73 assegna '
             '`VASCIGLIANO` (BONIFAZI), il PDF 74 `COMUNALE 6`; nessuna delle due assegnazioni '
             'festive è pubblicata.\n')
lines.append('- La sezione `SABATO POMERIGGIO E DOMENICA` (2026) e `DOMENICA` (2027) '
             'riporta range settimanali senza orario giornaliero. Non sono convertiti in '
             'record continui né espansi in sabati/domeniche: restano consultabili nei PDF. '
             'Anche gli elenchi senza date dei diurni infrasettimanali e del sabato sono '
             'conservati solo come note.\n')
lines.append('- Vocabolario chiuso e corrispondenze: `COLLESCIPOLI` = COCCHI, `STRONCONE` = '
             'BRANCALI, `VASCIGLIANO` = BONIFAZI, `MODERNA` = MODERNA, `COMUNALE 6` = '
             'COMUNALE 6, `OSPEDALE 2` = OSPEDALE 2, `GRILLI` = GRILLI, `SABBIONE` = '
             'SABBIONE, `PROPERZI` = PROPERZI. La corrispondenza è verificata con l\'elenco '
             'ufficiale dell\'Ordine dei Farmacisti di Terni al 01/07/2022 e, per SABBIONE, '
             'con fonti pubbliche della farmacia.\n')
lines.append('- Nell\'ultima notte della fonte 74 è corretto solo il refuso inequivocabile '
             '`AL 03/01/2027` in `AL 03/01/2028`: la riga precedente termina il 27/12/2027 '
             'e la sezione parallela dello stesso PDF riporta il 03/01/2028. La correzione '
             'usa il meccanismo documentato `CORREZIONI_FONTE` ed è segnalata nel record.\n')
lines.append('\n### Calvi dell\'Umbria · Otricoli — verifica OCR 2026\n')
lines.append('- **24 range di reperibilità 2026** (fonte 77): rotazione bisettimanale '
             'GENOVESI 1–15 di ogni mese, DE BELLA 16–fine mese, da 01/01/2026 a 31/12/2026 '
             'senza gap né sovrapposizioni. Il PDF 2026 è scansione raster pura (9 immagini, '
             '0 text layer): ogni riga è confermata da due canali indipendenti (OCR pagina '
             'intera a 300 dpi + OCR dei ritagli di riga).\n')
lines.append('- I range DAL/AL sono pubblicati con `fineInclusiva=true` perché il PDF stampa '
             'estremi inclusivi (es. «DAL 01/01/2026 AL 15/01/2026»). Il PDF 2027 (fonte 78, '
             'text layer) è parsato dal parser generico `parse_terni_rurale` che usa '
             '`tipo=settimanale` e `fineInclusiva=false`: i due anni hanno codifica diversa. '
             'Il 2026 usa `tipo=reperibilita` perché l\'header del PDF dichiara '
             '«REPERIBILITÀ DIURNA E NOTTURNA DURANTE TUTTO IL PERIODO».\n')
lines.append('- L\'header del PDF precisa che il turno diurno Domenicale e festivo è '
             'assicurato dalla farmacia in turno a NARNI: questa indicazione è conservata '
             'come nota dell\'ambito, senza generare record interpolati per Narni.\n')
lines.append('\n### Allerona · Castelgiorgio · Castelviscardo — verifica OCR 2026\n')
lines.append('- **53 range settimanali 2026** (fonte 75): da 27/12/2025 a 02/01/2027, '
             'continuità senza gap. Il PDF 2026 è scansione raster pura (2 pagine, '
             '9 immagini/pagina, 0 text layer): ogni riga è confermata da due canali '
             'indipendenti (OCR pagine intere a 300 dpi + OCR dei ritagli di riga).\n')
lines.append('- **Rotazione non ciclica con 20 deviazioni** dal ciclo iniziale '
             '`CASTEL GIORGIO → ALLERONA → CASTELVISCARDO`: il ciclo si inverte a '
             'fine marzo 2026 e further deviazioni ad agosto 2026 per ferie stampate. '
             'Tutte le deviazioni sono confermate da entrambi i canali di lettura e '
             'pubblicate come stampate, senza correzioni automatiche. Profilo delle '
             'transizioni validato nel parser.\n')
lines.append('- **Due range di durata non standard** documentati dalla nota ***: '
             '22/08→24/08/2026 (2 giorni, CASTEL GIORGIO) e 24/08→05/09/2026 '
             '(12 giorni, ALLERONA). La nota *** stampa: «Castel Giorgio aperto solo '
             '22-23/08, poi ferie dal 24 al 31/08 compresi, dalle ore 09:00 del 24/08 '
             'copre Allerona».\n')
lines.append("- **Orario**: l'header di entrambi i PDF (2026 e 2027) stampa «DA SABATO "
             "ORE 13 AL SABATO SUCCESSIVO ORE 13». Il 2026 usa `13:00-13:00`; il 2027 "
             "(text layer, parser generico `parse_terni_rurale`) usa `09:00-09:00` per "
             "default: differenza documentata, il dato 2027 non è stato modificato.\n")
lines.append("- **Nomi normalizzati**: `CASTELGIORGIO` → `CASTEL GIORGIO`, "
             "`CASTEL VISCARDO` → `CASTELVISCARDO`; gli asterischi delle note ferie "
             "(*, **, ***, ****) non sono inclusi nel nome della farmacia ma "
             "documentati come nota dell'ambito.\n")
lines.append('\n### Fornole · Nera Montoro — verifica OCR 2026–2027\n')
lines.append('- **0 giorni estraibili, 0 record**: i PDF 79 (2026) e 80 (2027) hanno '
             'una sola pagina ciascuno e contengono soltanto intestazione e dichiarazione '
             'di reperibilità diurna e notturna. Non sono presenti tabella, date, nomi '
             'delle farmacie o indicazione della farmacia in turno.\n')
lines.append('- Il 2026 è una scansione raster divisa in nove fasce; il 2027 ha header '
             'testuale e il resto della pagina vuoto. Ispezione visiva del render a 300 dpi '
             'e OCR concordano; per il 2027 conferma anche il text layer. Non risultano '
             'allegati incorporati né altri allegati Fornole nella pagina ufficiale. '
             'L\'ambito resta `solo_pdf` e nessun valore è stato interpolato.\n')
open(REPO + '/data/report.md', 'w').write('\n'.join(lines))

print('Ambiti:', len(ambiti_out), '| Turni:', len(turni_out))
print('Solo PDF:', [a['id'] for a in ambiti_out if a['stato'] == 'solo_pdf'])
print('Parziali (alcune fonti solo PDF):', [a['id'] for a in ambiti_out if a['stato']=='strutturato' and any(not f['strutturato'] for f in a['fonti'])])
