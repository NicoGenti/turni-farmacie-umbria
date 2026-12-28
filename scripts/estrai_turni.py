#!/usr/bin/env python3
"""Estrae i turni delle farmacie dai PDF di Federfarma Umbria in JSON strutturato.

Ogni record con data e giorno della settimana viene validato contro il
calendario reale. Le righe non parsate finiscono nel report per revisione.
"""
import json, re, os, datetime as dt
from itertools import combinations
import csv

import os
WORK = os.environ.get('TURNI_WORK', '/tmp/turni')

BASE = 'https://www.umbria.federfarma.it'
LINKS = json.load(open(f'{WORK}/links_full.json'))
OUT_TURN = []
OUT_NOTE = {}
REPORT = []
ERRORI = []

GIORNI = {'lunedì':0,'lunedi':0,'martedì':1,'martedi':1,'mercoledì':2,'mercoledi':2,
          'giovedì':3,'giovedi':3,'venerdì':4,'venerdi':4,'sabato':5,'domenica':6}
GIORNI_BREVI = {'lun':0,'mar':1,'mer':2,'gio':3,'ven':4,'sab':5,'dom':6}
MESI = {'gennaio':1,'febbraio':2,'marzo':3,'aprile':4,'maggio':5,'giugno':6,
        'luglio':7,'agosto':8,'settembre':9,'ottobre':10,'novembre':11,'dicembre':12}
MESI_PAT = r'(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)'
GIORNI_PAT = r'(luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)'
TELEFONO = re.compile(r'\b(0\d{1,3}[\s\-/]?\d{4,8})\b')

def norm(s):
    return re.sub(r'\s+', ' ', s).strip()

def low_norm(s):
    return norm(s).lower().replace('í', 'ì')

def txt(i):
    p = f'{WORK}/txt2/{i:02d}.txt'
    if not os.path.exists(p):
        p = f'{WORK}/txt/{i:02d}.txt'
    return open(p).read()

from fonti_util import url_fonte

def url(i):
    return url_fonte(BASE, LINKS[i]['url'])

# Refusi dei PDF sorgenti corretti in estrazione, documentati in data/report.md.
# Chiave: (file, inizio ISO, fine ISO errata) -> (fine corretta, motivazione).
# Le correzioni sono ammesse solo quando la sequenza settimanale del documento
# le rende inequivocabili; in caso di dubbio il record viene scartato, non corretto.
CORREZIONI_FONTE = {
    (74, '2027-12-27', '2027-01-03'): ('2028-01-03',
        'PDF sorgente riporta AL 03/01/2027 invece di 03/01/2028: la riga precedente '
        'termina AL 27/12/2027 e la sezione parallela dello stesso documento riporta '
        'AL 03/01/2028 per la stessa settimana.'),
    (60, '2027-12-20', '2027-01-27'): ('2027-12-27',
        'PDF sorgente riporta AL 27/01/2027 invece di 27/12/2027: la riga successiva '
        'inizia DAL 27/12/2027, in sequenza settimanale continua.'),
}
CORREZIONI_APPLICATE = []

def correggi_range(i, d1, d2):
    chiave = (i, d1.isoformat(), d2.isoformat())
    if chiave in CORREZIONI_FONTE:
        nuova_fine, motivo = CORREZIONI_FONTE[chiave]
        CORREZIONI_APPLICATE.append({'file': i, 'inizio': d1.isoformat(),
                                     'fineErrata': d2.isoformat(), 'fineCorretta': nuova_fine,
                                     'motivo': motivo})
        return dt.date.fromisoformat(nuova_fine), 'Fine corretta da refuso del PDF sorgente (dettagli in data/report.md).'
    return d2, ''

def add(ambito, inizio, fine, tipo, farmacie, orario='', note='', fonte=None,
        fine_inclusiva=False, check_weekday=None):
    if isinstance(inizio, dt.date): inizio = inizio.isoformat()
    if isinstance(fine, dt.date): fine = fine.isoformat()
    entry = {'ambito': ambito, 'inizio': inizio, 'fine': fine, 'tipo': tipo,
             'orario': orario, 'farmacie': farmacie, 'note': note,
             'fonte': fonte, 'fineInclusiva': fine_inclusiva}
    if fine < inizio:
        entry['ErroreValidazione'] = 'range invertito (inizio > fine): record scartato'
        ERRORI.append(entry)
        return entry
    if check_weekday is not None:
        d = dt.date.fromisoformat(inizio)
        if d.weekday() != check_weekday:
            entry['ErroreValidazione'] = f"weekday atteso {check_weekday}, reale {d.weekday()}"
            ERRORI.append(entry)
            return entry
    OUT_TURN.append(entry)
    return entry

def note(ambito, text):
    text = norm(text)
    if not text: return
    OUT_NOTE.setdefault(ambito, [])
    if text not in OUT_NOTE[ambito]:
        OUT_NOTE[ambito].append(text)

def report(i, parser, n_ok, skipped):
    REPORT.append({'file': i, 'ambito': LINKS[i]['comune_guess'], 'periodo': LINKS[i]['text'],
                   'parser': parser, 'record': n_ok, 'righeSaltate': skipped})

def split_farmacia_riga(raw_line):
    line = raw_line.strip()
    m = list(TELEFONO.finditer(line))
    if not m:
        return None
    tel = m[-1].group(1)
    rest = line[:m[-1].start()].strip()
    parts = [p.strip() for p in re.split(r'\s{2,}', rest) if p.strip()]
    if not parts:
        return None
    nome = parts[0]
    indirizzo_parti = []
    for p in parts[1:]:
        if re.fullmatch(r'[\d.,\s\-*]+', p) and '-' in p:
            continue  # orario della riga, gia' cubierto dal contesto
        if p.upper().startswith(('IL FESTIVO', 'ORARIO', 'FESTIVO')):
            continue
        indirizzo_parti.append(p)
    return {'nome': norm(nome), 'indirizzo': norm(' '.join(indirizzo_parti)), 'telefono': tel}

# ---------------------------------------------------------------------------
def parse_festivo_annuale(i, ambito, orario):
    n0 = len(OUT_TURN); skipped = []
    for raw in txt(i).splitlines():
        line = norm(raw); low = low_norm(raw)
        if not line: continue
        m = re.match(r'^([a-zàèéìòù]+)\s+(\d{1,2})\s+([a-zàèéìòù]+)\s+(\d{4})\s+(.+)$', low)
        if m and m.group(1) in GIORNI and m.group(3) in MESI:
            wd, day, mon, year, _ = m.groups()
            nome = norm(raw)[m.end(4):].strip()
            d = dt.date(int(year), MESI[mon], int(day))
            add(ambito, d, d, 'festivo', [{'nome': nome}], orario=orario,
                fonte=url(i), fine_inclusiva=True, check_weekday=GIORNI[wd])
        elif re.search(r'[A-Za-z]', line) and not any(k in line.upper() for k in
                ('FARMACIE DI', 'ORARIO GIORNO', 'TURNI', 'APP:', 'SCARICA')):
            skipped.append(line)
    report(i, 'festivo_annuale', len(OUT_TURN)-n0, skipped[:8])

# ---------------------------------------------------------------------------
def parse_settimanale(i, ambito, tipo='settimanale', orario=''):
    """Norcia / Nocera: DAL ... AL ... NOME, con note a piè di pagina."""
    n0 = len(OUT_TURN); skipped = []
    for raw in txt(i).splitlines():
        line = norm(raw)
        m = re.match(r'^DAL\s+(\d{2}/\d{2}/\d{4})\s+AL\s+(\d{2}/\d{2}/\d{4})\s*:?\s*(.+)$', line)
        if m:
            d1 = dt.datetime.strptime(m.group(1), '%d/%m/%Y').date()
            d2 = dt.datetime.strptime(m.group(2), '%d/%m/%Y').date()
            add(ambito, d1, d2, tipo, [{'nome': norm(m.group(3))}], orario=orario, fonte=url(i))
        elif line and re.search(r'[A-Za-z]{3}', line):
            skipped.append(line)
            if any(k in low_norm(line) for k in ('reperibil', 'orario', 'servizio', 'aperta', 'turno')):
                note(ambito, line)
    report(i, 'settimanale', len(OUT_TURN)-n0, skipped[:10])

# ---------------------------------------------------------------------------
def parse_mensile_giornaliero(i, ambito, mese, anno, notturno=True):
    """Foligno / Spoleto: righe giornaliere con colonne separate da 2+ spazi."""
    n0 = len(OUT_TURN); skipped = []
    for raw in txt(i).splitlines():
        line = norm(raw)
        m = re.match(r'^(\d{1,2})\s+([A-ZÀÈÉÌÒÙa-zàèéìòù]+)\s+', raw.strip())
        if not m: continue
        day, wd = m.group(1), m.group(2)
        if low_norm(wd) not in GIORNI: continue
        try:
            d = dt.date(anno, mese, int(day))
        except ValueError:
            continue
        if d.weekday() != GIORNI[low_norm(wd)]:
            skipped.append('WEEKDAY-MISMATCH: ' + line); continue
        resto = raw.strip()[m.end():]
        campi = [c.strip() for c in re.split(r'\s{2,}', resto) if c.strip()]
        if not campi: continue
        # campo telefono separato?
        if len(campi) >= 2 and TELEFONO.fullmatch(campi[1].replace(' ', '')):
            diurno = {'nome': norm(campi[0]), 'telefono': campi[1]}
            altri = campi[2:]
        else:
            diurno = split_farmacia_riga(campi[0]) or {'nome': norm(campi[0])}
            altri = campi[1:]
        add(ambito, d, d, 'diurno', [diurno], orario='09:00-09:00 (continuato)',
            fonte=url(i), fine_inclusiva=True)
        if altri:
            secondo = split_farmacia_riga(altri[0]) or {'nome': norm(altri[0])}
            tipo2 = 'notturno' if notturno else 'supporto'
            orario2 = '20:00-09:00' if notturno else 'sabato pomeriggio'
            add(ambito, d, d, tipo2, [secondo], orario=orario2,
                fonte=url(i), fine_inclusiva=True)
    report(i, 'mensile_giornaliero', len(OUT_TURN)-n0, skipped[:8])

# ---------------------------------------------------------------------------
def assegna_mesi(groups, day, anno, mesi):
    """Assegna i gruppi (giorno-settimana + nomi) ai mesi usando il calendario.
    Ritorna lista di (mese, group) oppure None se ambigua/impossibile."""
    n = len(groups)
    solutions = []
    for idxs in combinations(range(len(mesi)), n):
        ok = True
        for g, mi in zip(groups, idxs):
            m2 = re.match(r'^(\d{1,2})\s+(lun|mar|mer|gio|ven|sab|dom)(?=\s|[A-ZÀÈÉÌÒÙ])', g, re.I)
            if not m2: ok = False; break
            try:
                d = dt.date(anno, MESI[mesi[mi]], int(m2.group(1)))
            except ValueError:
                ok = False; break
            if d.weekday() != GIORNI_BREVI[m2.group(2).lower()]:
                ok = False; break
        if ok:
            solutions.append(idxs)
    if len(solutions) == 1:
        return list(zip([mesi[k] for k in solutions[0]], groups))
    return None

def parse_griglia(i, ambito, anno, mesi_bande, modalita):
    """modalita: 'diurno_notturno' (Gualdo Tadino) oppure 'localita' (Cerreto)."""
    n0 = len(OUT_TURN); skipped = []
    banda = -1
    for raw in txt(i).splitlines():
        line = norm(raw); low = low_norm(raw)
        if not re.match(r'^\d{1,2}\s', line):
            for bi, banda_mesi in enumerate(mesi_bande):
                if any(re.search(r'\b'+m+r'\b', low) for m in banda_mesi):
                    banda = bi
            continue
        if banda < 0: continue
        mesi = mesi_bande[banda]
        # gruppi: numero + weekday (anche attaccato alla locality, es. "gioSCHEGGINO")
        matches = list(re.finditer(r'(\d{1,2})\s+(lun|mar|mer|gio|ven|sab|dom)(?=\s|[A-ZÀÈÉÌÒÙ])', line, re.I))
        if not matches: continue
        groups = []
        for k, m in enumerate(matches):
            end = matches[k+1].start() if k+1 < len(matches) else len(line)
            groups.append(line[m.start():end].strip())
        day = int(matches[0].group(1))
        if any(int(re.match(r'^(\d{1,2})', g).group(1)) != day for g in groups):
            skipped.append('GIORNI-MISTI: ' + line[:120]); continue
        assegnazione = assegna_mesi(groups, day, anno, mesi)
        if assegnazione is None:
            skipped.append('MESE-AMBIGUO: ' + line[:120]); continue
        for mese_nome, g in assegnazione:
            m2 = re.match(r'^(\d{1,2})\s+(lun|mar|mer|gio|ven|sab|dom)\s*(.+)$', g, re.I)
            day2, wd, nomi = m2.groups()
            d = dt.date(anno, MESI[mese_nome], int(day2))
            if modalita == 'diurno_notturno':
                tokens = norm(nomi).split()
                if len(tokens) != 2:
                    skipped.append('NOMI-AMBIGUI: ' + g); continue
                add(ambito, d, d, 'diurno', [{'nome': tokens[0].upper()}], fonte=url(i), fine_inclusiva=True)
                add(ambito, d, d, 'notturno', [{'nome': tokens[1].upper()}], fonte=url(i), fine_inclusiva=True)
            else:
                loc = norm(nomi).title()
                add(ambito, d, d, 'reperibilita', [{'nome': 'Farmacia di ' + loc}],
                    note='Locale di turno: ' + loc, fonte=url(i), fine_inclusiva=True)
    # validazione di copertura: ogni giorno dei mesi della banda deve essere presente
    for banda_mesi in mesi_bande:
        for mese_nome in banda_mesi:
            mese = MESI[mese_nome]
            if mese == 12:
                d = dt.date(anno, 12, 31); fine_mese = d
                d = dt.date(anno, mese, 1)
            else:
                d = dt.date(anno, mese, 1)
                fine_mese = dt.date(anno, mese + 1, 1) - dt.timedelta(days=1)
            while d <= fine_mese:
                presenti = [t for t in OUT_TURN[n0:] if t['inizio'] == d.isoformat()]
                if not presenti:
                    skipped.append('COPERTURA-MANCANTE: ' + d.isoformat())
                d += dt.timedelta(days=1)
    report(i, 'griglia_' + modalita, len(OUT_TURN)-n0, skipped[:14])

# ---------------------------------------------------------------------------
GUALDO_TADINO_VOCABOLARIO = ['CAPECI', 'COMUNALE']
GUALDO_TADINO_ROTAZIONE = GUALDO_TADINO_VOCABOLARIO

def parse_gualdo_tadino_2027_ocr():
    """File 21: griglia 2027 con diurno e notturno quotidiani."""
    from verifica_ocr import carica_csv, valida
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'gualdo-tadino-2027.csv')
    righe = carica_csv(percorso)
    errori, rotture_notturno, avvisi = valida(
        righe, GUALDO_TADINO_VOCABOLARIO, rotazione=GUALDO_TADINO_ROTAZIONE,
        diurno_quotidiano=True, rotazione_settimanale=True)
    solo_diurno = [{'data': r['data'], 'diurno': r['diurno'], 'notturno': ''}
                   for r in righe]
    errori_diurno, rotture_diurno, avvisi_diurno = valida(
        solo_diurno, GUALDO_TADINO_VOCABOLARIO, rotazione=GUALDO_TADINO_ROTAZIONE,
        rotazione_settimanale=True, solo_diurno=True)
    errori.extend(errori_diurno)
    avvisi.extend(avvisi_diurno)
    if errori:
        raise SystemExit('Validazione OCR Gualdo Tadino 2027 fallita:\n' + '\n'.join(errori))
    note('gualdo-tadino',
         'PDF 2027 scannerizzato vettorizzato senza text layer: 365 giorni e 730 record, '
         'con diurno e notturno quotidiani. 1.093 celle su 1.095 concordanti tra OCR '
         'integrale e blocchi mensili; tutte le 730 celle farmacia concordano. I weekday '
         'del 27/10 e del 02/12, letti in modo errato dall\'OCR integrale, sono confermati '
         'da blocco mensile, calendario e zoom 3x. Base settimanale alternata CAPECI/COMUNALE: '
         f'{len(rotture_diurno)} deviazioni diurne e {len(rotture_notturno)} notturne, '
         'tutte confermate dai due canali. Diurno e notturno divergono il 05/01, 14/01, '
         '24/12 e 31/12/2027, come stampato. Nessun orario inventato.')
    for r in righe:
        iso = r['data'].isoformat()
        add('gualdo-tadino', iso, iso, 'diurno', [{'nome': r['diurno']}],
            fonte=url(21), fine_inclusiva=True)
        add('gualdo-tadino', iso, iso, 'notturno', [{'nome': r['notturno']}],
            fonte=url(21), fine_inclusiva=True)
    report(21, 'gualdo_tadino_2027_ocr', 2 * len(righe), [])
    print(f'  OCR Gualdo Tadino 2027: {len(righe)} giorni, {2 * len(righe)} record, '
          f'deviazioni diurne {len(rotture_diurno)}, notturne {len(rotture_notturno)}, '
          f'avvisi {len(avvisi)}')

# ---------------------------------------------------------------------------
SAN_TERENZIANO_VOCABOLARIO = [
    'Comunale Giano', 'Farchioni Bastardo',
    'Pontini Ponte di Ferro G.Cattaneo', 'Graziani S.Terenziano']
SAN_TERENZIANO_ORARIO = (
    'Notturno 20:00-24:00 su ricetta medica urgente (reperibilità entro 30 minuti); '
    'festivo 09:00-13:00 e 16:00-20:00, 13:00-16:00 su chiamata con obbligo '
    'di ricetta medica urgente')
SAN_TERENZIANO_NOTA = (
    'Turno notturno e festivo dal lunedì al lunedì. Dopo le 24:00: Farmacia Bartoli, '
    'via M. Arcamone 19/21, Foligno, aperta 24 ore.')

def parse_san_terenziano_settimanale_ocr():
    """File 18 e 19: turni notturni e festivi dal lunedì al lunedì."""
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'san-terenziano-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    precedente = None
    for r in righe:
        try:
            inizio = dt.date.fromisoformat(r['inizio'])
            fonte = int(r['fonte'])
        except ValueError:
            errori.append(f"riga non valida: {r}")
            continue
        r['data'] = inizio
        r['fonte'] = fonte
        if inizio.weekday() != 0:
            errori.append(f"{inizio}: inizio non di lunedì")
        if r['farmacia'] not in SAN_TERENZIANO_VOCABOLARIO:
            errori.append(f"{inizio}: farmacia fuori vocabolario: {r['farmacia']}")
        if precedente is not None and inizio != precedente + dt.timedelta(days=7):
            errori.append(f"{precedente} → {inizio}: settimana mancante o duplicata")
        fonte_attesa = 18 if inizio <= dt.date(2027, 6, 28) else 19
        if fonte != fonte_attesa:
            errori.append(f"{inizio}: fonte {fonte}, attesa {fonte_attesa}")
        if fonte == 19 and r['festivita']:
            errori.append(f"{inizio}: festività non presente nella fonte 19")
        precedente = inizio
    if len(righe) != 79:
        errori.append(f"attese 79 settimane, lette {len(righe)}")
    if righe and (righe[0].get('data') != dt.date(2026, 6, 29)
                  or righe[-1].get('data') != dt.date(2027, 12, 27)):
        errori.append('estremi del periodo non corretti')
    if errori:
        raise SystemExit('Validazione San Terenziano fallita:\n' + '\n'.join(errori))
    note('san-terenziano-et-altri',
         '79 turni settimanali dal lunedì al lunedì, 53 dalla fonte 18 confermati da '
         'text layer e OCR e 26 dalla fonte 19 confermati da OCR integrale e quattro '
         'blocchi. La prima pagina della fonte 19 duplica 26 righe già presenti nella '
         'fonte 18 e non è stata contata due volte. Nell\'intestazione della seconda '
         'pagina della fonte 19 è stampato 2025, ma date, calendario e link ufficiale '
         'indicano 2027: anomalia documentata in data/report.md. Nomi abbreviati '
         'uniformati alle forme complete delle fonti ufficiali. Rotazione dominante '
         'a quattro farmacie con 14 deviazioni confermate dai due canali; nessun ciclo '
         'imposto ai dati.')
    for r in righe:
        inizio = r['data']
        fine = inizio + dt.timedelta(days=7)
        nota_record = SAN_TERENZIANO_NOTA
        if r['festivita']:
            nota_record += ' Festività: ' + r['festivita']
        add('san-terenziano-et-altri', inizio, fine, 'settimanale',
            [{'nome': r['farmacia']}], orario=SAN_TERENZIANO_ORARIO,
            note=nota_record, fonte=url(r['fonte']), fine_inclusiva=False)
    report(18, 'san_terenziano_settimanale_ocr',
           sum(1 for r in righe if r['fonte'] == 18), [])
    report(19, 'san_terenziano_settimanale_ocr',
           sum(1 for r in righe if r['fonte'] == 19), [])
    print(f'  San Terenziano: {len(righe)} turni settimanali, '
          f'{sum(1 for r in righe if r["fonte"] == 19)} aggiunti dal II semestre 2027')

# ---------------------------------------------------------------------------
PORANO_VOCABOLARIO = {'DRAGONI'}
PORANO_ORARIO = '09:00-09:00 (da sabato a sabato)'

def parse_porano_settimanale_ocr():
    """File 57 e 58: turni dal sabato 09:00 al sabato successivo 09:00."""
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'porano.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    visti = set()
    attesi = {57: 8, 58: 7}
    conteggi = {57: 0, 58: 0}
    for r in righe:
        try:
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if r.get('nome_fonte') != 'PORANO':
            errori.append(f"{inizio}: nome nella fonte non riconosciuto: {r.get('nome_fonte')}")
        if r.get('farmacia') not in PORANO_VOCABOLARIO:
            errori.append(f"{inizio}: farmacia fuori vocabolario: {r.get('farmacia')}")
        if fonte not in attesi:
            errori.append(f"{inizio}: fonte non valida: {fonte}")
            continue
        if inizio.year != (2026 if fonte == 57 else 2027):
            errori.append(f"{inizio}: anno non coerente con la fonte {fonte}")
        if inizio.weekday() != 5 or fine.weekday() != 5:
            errori.append(f"{inizio} → {fine}: estremi non di sabato")
        if fine != inizio + dt.timedelta(days=7):
            errori.append(f"{inizio} → {fine}: turno non di sette giorni")
        if inizio in visti:
            errori.append(f"{inizio}: turno duplicato")
        visti.add(inizio)
        conteggi[fonte] += 1
    for fonte, atteso in attesi.items():
        if conteggi[fonte] != atteso:
            errori.append(f"fonte {fonte}: attesi {atteso} turni, letti {conteggi[fonte]}")
    if len(righe) != 15:
        errori.append(f"attesi 15 turni settimanali, letti {len(righe)}")
    if errori:
        raise SystemExit('Validazione Porano fallita:\n' + '\n'.join(errori))
    for testo in (
        'LA FARMACIA IN TURNO ASSICURA IL SERVIZIO DURANTE LA CHIUSURA POMERIDIANA',
        'DALLE 13 ALLE 16, IL SABATO DALLE 13 ALLE 20, LA DOMENICA, IL NOTTURNO.',
        'NEGLI ALTRI PERIODI IL SERVIZIO È ASSICURATO DALLE FARMACIE IN TURNO NEL COMUNE DI ORVIETO',
        'Nei PDF il campo della farmacia riporta PORANO, che indica la località: '
        'il nome è normalizzato in DRAGONI, unica farmacia del comune; dettagli in data/report.md.',
    ):
        note('porano', testo)
    for r in righe:
        add('porano', r['inizio'], r['fine'], 'settimanale',
            [{'nome': r['farmacia']}], orario=PORANO_ORARIO,
            fonte=url(int(r['fonte'])), fine_inclusiva=False)
    report(57, 'porano_settimanale_ocr', conteggi[57], [])
    report(58, 'porano_settimanale_ocr', conteggi[58], [])
    print(f"  Porano: {len(righe)} turni settimanali, "
          f"{conteggi[57]} nel 2026 e {conteggi[58]} nel 2027")

# ---------------------------------------------------------------------------
NARNI_CICLO = ['ALBERTI', 'COMUNALE', 'CARDUCCI', 'PALLOTTA']
NARNI_ORARIO_SETTIMANALE = '08:30-08:30 (da lunedì a lunedì)'
NARNI_ORARIO_SABATO = '16:00-20:00 (2ª farmacia del sabato)'
NARNI_ORARIO_FESTIVO = '08:30-08:30 (dalla festa infrasettimanale al giorno successivo)'
NARNI_NOTA_DOPPIA = 'Il PDF elenca due farmacie nella stessa riga festiva, senza specificare ruoli.'

def parse_narni_settimanale_ocr():
    """File 59 e 60: turni settimanali, seconde farmacie del sabato e festività."""
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'narni.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {59: [0, 0, 0], 60: [0, 0, 0]}
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine_grezza = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo not in ('settimanale', 'festivo') or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        if r['farmacia'] not in NARNI_CICLO:
            errori.append(f"{inizio}: farmacia fuori vocabolario: {r['farmacia']}")
        fine, nota_correzione = correggi_range(fonte, inizio, fine_grezza)
        sabato = None
        if tipo == 'settimanale':
            if inizio.weekday() != 0:
                errori.append(f"{inizio}: inizio settimanale non di lunedì")
            if fine != inizio + dt.timedelta(days=7):
                errori.append(f"{inizio} → {fine}: settimana non di sette giorni")
            if bool(r['data_sabato']) != bool(r['farmacia_sabato']):
                errori.append(f"{inizio}: data e farmacia del sabato non accoppiate")
            elif r['data_sabato']:
                try:
                    sabato = dt.date.fromisoformat(r['data_sabato'])
                except ValueError:
                    errori.append(f"{inizio}: data sabato non valida: {r['data_sabato']}")
                if r['farmacia_sabato'] not in NARNI_CICLO:
                    errori.append(f"{inizio}: farmacia del sabato fuori vocabolario")
                if sabato and (sabato.weekday() != 5 or not inizio <= sabato < fine):
                    errori.append(f"{sabato}: sabato fuori dalla settimana {inizio} → {fine}")
            conteggi[fonte][0] += 1
            if sabato:
                conteggi[fonte][1] += 1
        else:
            if fine != inizio + dt.timedelta(days=1):
                errori.append(f"{inizio} → {fine}: festività non fino al giorno successivo")
            if r['data_sabato'] or r['farmacia_sabato']:
                errori.append(f"{inizio}: campi del sabato in una riga festiva")
            conteggi[fonte][2] += 1
        preparate.append({'tipo': tipo, 'inizio': inizio, 'fine': fine,
                          'farmacia': r['farmacia'], 'sabato': sabato,
                          'farmacia_sabato': r['farmacia_sabato'], 'fonte': fonte,
                          'nota_correzione': nota_correzione})
    attesi = {59: (53, 50, 11), 60: (53, 50, 13)}
    for fonte, valori_attesi in attesi.items():
        if tuple(conteggi[fonte]) != valori_attesi:
            errori.append(f"fonte {fonte}: conteggi {conteggi[fonte]}, attesi {valori_attesi}")
    if len(righe) != 130:
        errori.append(f"attese 130 righe sorgenti, lette {len(righe)}")
    if errori:
        raise SystemExit('Validazione Narni fallita:\n' + '\n'.join(errori))
    uniche = {}
    for p in (p for p in preparate if p['tipo'] == 'settimanale'):
        precedente = uniche.get(p['inizio'])
        if precedente and any(precedente[k] != p[k] for k in
                              ('fine', 'farmacia', 'sabato', 'farmacia_sabato')):
            errori.append(f"{p['inizio']}: sovrapposizione non identica tra le fonti")
        uniche[p['inizio']] = p
    settimane = sorted(uniche.values(), key=lambda p: p['inizio'])
    if len(settimane) != 105:
        errori.append(f"attese 105 settimane uniche, lette {len(settimane)}")
    rotture = 0
    rotture_sabato = 0
    for i, p in enumerate(settimane):
        if i:
            precedente = settimane[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: settimana mancante")
            attesa = NARNI_CICLO[(NARNI_CICLO.index(precedente['farmacia']) + 1) % 4]
            if p['farmacia'] != attesa:
                rotture += 1
        if p['sabato']:
            attesa_sabato = NARNI_CICLO[(NARNI_CICLO.index(p['farmacia']) + 1) % 4]
            if p['farmacia_sabato'] != attesa_sabato:
                rotture_sabato += 1
    if settimane and (settimane[0]['inizio'] != dt.date(2025, 12, 29)
                      or settimane[-1]['inizio'] != dt.date(2027, 12, 27)):
        errori.append('estremi delle settimane non corretti')
    festive = [p for p in preparate if p['tipo'] == 'festivo']
    if len({(p['inizio'], p['farmacia']) for p in festive}) != 23:
        errori.append('attese 23 assegnazioni festive uniche')
    per_riga = {}
    for p in festive:
        chiave = (p['fonte'], p['inizio'])
        per_riga[chiave] = per_riga.get(chiave, 0) + 1
    doppie = {chiave for chiave, n in per_riga.items() if n > 1}
    doppie_attese = {(59, dt.date(2026, 5, 3)), (60, dt.date(2027, 5, 3))}
    if doppie != doppie_attese:
        errori.append(f"righe festive doppie inattese: {sorted(doppie)}")
    if errori:
        raise SystemExit('Validazione Narni fallita:\n' + '\n'.join(errori))
    note('narni',
         'LA FARMACIA IN TURNO SETTIMANALE ASSICURA IL SERVIZIO DURANTE LA CHIUSURA '
         'POMERIDIANA, IL SABATO POMERIGGIO, LA DOMENICA E LA REPERIBILITÀ NOTTURNA '
         'SECONDO GLI ORARI STAGIONALI DI APERTURA E CHIUSURA')
    note('narni', 'DALLE 8.30 DELLA FESTA INFRASETTIMANALE ALLE 8.30 DEL GIORNO SUCCESSIVO')
    note('narni',
         'Il 03/05/2026 e il 03/05/2027 il PDF elenca due farmacie nella riga festiva, '
         'senza specificare ruoli: sono pubblicate come assegnazioni separate.')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'], p['tipo'])):
        fonte = url(p['fonte'])
        if p['tipo'] == 'settimanale':
            add('narni', p['inizio'], p['fine'], 'settimanale',
                [{'nome': p['farmacia']}], orario=NARNI_ORARIO_SETTIMANALE,
                note=p['nota_correzione'], fonte=fonte, fine_inclusiva=False)
            if p['sabato']:
                add('narni', p['sabato'], p['sabato'], 'diurno',
                    [{'nome': p['farmacia_sabato']}], orario=NARNI_ORARIO_SABATO,
                    fonte=fonte, fine_inclusiva=True)
        else:
            nota = NARNI_NOTA_DOPPIA if (p['fonte'], p['inizio']) in doppie else ''
            add('narni', p['inizio'], p['fine'], 'festivo',
                [{'nome': p['farmacia']}], orario=NARNI_ORARIO_FESTIVO,
                note=nota, fonte=fonte, fine_inclusiva=False)
    report(59, 'narni_settimanale_ocr', sum(conteggi[59]), [])
    report(60, 'narni_settimanale_ocr', sum(conteggi[60]), [])
    print(f"  Narni: {len(settimane)} settimane, "
          f"{sum(conteggi[f][1] for f in conteggi)} sabati grezzi, "
          f"{len(festive)} festività grezze; rotture rotazione {rotture}, "
          f"sabato {rotture_sabato}")

# ---------------------------------------------------------------------------
AMELIA_FARMACIE = {
    'VIA DELLA REPUBBLICA 11': {'nome': 'BONANNI', 'indirizzo': 'Via della Repubblica 11'},
    'VIA RIMEMBRANZE 38': {'nome': 'BONANNI ALTA', 'indirizzo': 'Via Rimembranze 38'},
}
AMELIA_ORARIO_SETTIMANALE = '08:30-08:30 (da sabato a sabato)'
AMELIA_ORARIO_FESTIVO = '09:00-20:00'
AMELIA_ORARIO_NOTTURNO = '20:00-09:00 (fino al giorno successivo)'

def parse_amelia_settimanale_ocr():
    """File 61 e 62: settimane del sabato e festività con diurno e notturno."""
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'amelia.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {61: [0, 0], 62: [0, 0]}
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo not in ('settimanale', 'festivo') or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        if r['indirizzo'] not in AMELIA_FARMACIE:
            errori.append(f"{inizio}: indirizzo fuori vocabolario: {r['indirizzo']}")
            continue
        if r['farmacia'] != AMELIA_FARMACIE[r['indirizzo']]['nome']:
            errori.append(f"{inizio}: associazione indirizzo/farmacia non valida")
        if tipo == 'settimanale':
            if inizio.weekday() != 5:
                errori.append(f"{inizio}: inizio settimanale non di sabato")
            if fine != inizio + dt.timedelta(days=7):
                errori.append(f"{inizio} → {fine}: settimana non di sette giorni")
            conteggi[fonte][0] += 1
        else:
            if fine != inizio + dt.timedelta(days=1):
                errori.append(f"{inizio} → {fine}: notturno non fino al giorno successivo")
            conteggi[fonte][1] += 1
        preparate.append({'tipo': tipo, 'inizio': inizio, 'fine': fine,
                          'indirizzo': r['indirizzo'], 'fonte': fonte})
    attesi = {61: (53, 12), 62: (53, 11)}
    for fonte, valori_attesi in attesi.items():
        if tuple(conteggi[fonte]) != valori_attesi:
            errori.append(f"fonte {fonte}: conteggi {conteggi[fonte]}, attesi {valori_attesi}")
    if len(righe) != 129:
        errori.append(f"attese 129 righe sorgenti, lette {len(righe)}")
    if errori:
        raise SystemExit('Validazione Amelia fallita:\n' + '\n'.join(errori))
    uniche = {}
    for p in (p for p in preparate if p['tipo'] == 'settimanale'):
        precedente = uniche.get(p['inizio'])
        if precedente and (precedente['fine'] != p['fine']
                           or precedente['indirizzo'] != p['indirizzo']):
            errori.append(f"{p['inizio']}: sovrapposizione non identica")
        uniche[p['inizio']] = p
    settimane = sorted(uniche.values(), key=lambda p: p['inizio'])
    if len(settimane) != 106:
        errori.append(f"attese 106 settimane, lette {len(settimane)}")
    rotture = 0
    for i, p in enumerate(settimane):
        if i:
            precedente = settimane[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: settimana mancante")
            if p['indirizzo'] == precedente['indirizzo']:
                rotture += 1
    if settimane and (settimane[0]['inizio'] != dt.date(2025, 12, 27)
                      or settimane[-1]['inizio'] != dt.date(2028, 1, 1)):
        errori.append('estremi delle settimane non corretti')
    festive = [p for p in preparate if p['tipo'] == 'festivo']
    if len({(p['inizio'], p['indirizzo']) for p in festive}) != 22:
        errori.append('attese 22 assegnazioni festive uniche')
    per_assegnazione = {}
    for p in festive:
        chiave = (p['inizio'], p['indirizzo'])
        per_assegnazione[chiave] = per_assegnazione.get(chiave, 0) + 1
    duplicati = {chiave for chiave, n in per_assegnazione.items() if n > 1}
    duplicato_atteso = {(dt.date(2027, 1, 1), 'VIA RIMEMBRANZE 38')}
    if duplicati != duplicato_atteso:
        errori.append(f"duplicati festivi inattesi: {sorted(duplicati)}")
    if errori:
        raise SystemExit('Validazione Amelia fallita:\n' + '\n'.join(errori))
    note('amelia',
         'LA FARMACIA IN TURNO ASSICURA IL SERVIZIO DURANTE LA CHIUSURA POMERIDIANA, '
         'IL SABATO POMERIGGIO, LA DOMENICA E IL NOTTURNO')
    note('amelia',
         'FESTE INFRASETTIMANALI DALLE ORE 9 ALLE ORE 20 E NOTTURNO DALLE 20 ALLE 9 '
         'DEL GIORNO SUCCESSIVO')
    note('amelia',
         'Nel PDF le sedi sono indicate per indirizzo: VIA DELLA REPUBBLICA 11 è '
         'BONANNI (Maria Cristina); VIA RIMEMBRANZE 38 è BONANNI ALTA (Daniela).')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'], p['tipo'])):
        farmacia = dict(AMELIA_FARMACIE[p['indirizzo']])
        fonte = url(p['fonte'])
        if p['tipo'] == 'settimanale':
            add('amelia', p['inizio'], p['fine'], 'settimanale', [farmacia],
                orario=AMELIA_ORARIO_SETTIMANALE, fonte=fonte, fine_inclusiva=False)
        else:
            add('amelia', p['inizio'], p['inizio'], 'festivo', [dict(farmacia)],
                orario=AMELIA_ORARIO_FESTIVO, fonte=fonte, fine_inclusiva=True)
            add('amelia', p['inizio'], p['fine'], 'notturno', [farmacia],
                orario=AMELIA_ORARIO_NOTTURNO, fonte=fonte, fine_inclusiva=False)
    report(61, 'amelia_settimanale_ocr', conteggi[61][0] + 2 * conteggi[61][1], [])
    report(62, 'amelia_settimanale_ocr', conteggi[62][0] + 2 * conteggi[62][1], [])
    print(f"  Amelia: {len(settimane)} settimane, {len(festive)} righe festive grezze, "
          f"22 assegnazioni uniche; rotture rotazione {rotture}")

ACQUASPARTA_FARMACIE = {
    'ACQUASPARTA': 'BRUTTI',
    'AVIGLIANO': 'BETTELLI SNC',
    "CASTEL DELL'AQUILA": 'ROTINI',
    'CASTELTODINO': 'BETTELLI MARTA',
    'MONTECASTRILLI': 'CATASTINI',
    'SANGEMINI': 'CARINI',
}
ACQUASPARTA_CICLO = [
    'SANGEMINI', 'MONTECASTRILLI', 'AVIGLIANO', 'ACQUASPARTA',
    "CASTEL DELL'AQUILA", 'CASTELTODINO',
]
ACQUASPARTA_ORARIO_SETTIMANALE = '09:00-09:00 (da sabato a sabato)'
ACQUASPARTA_ORARIO_FESTIVO = '09:00-20:00'

def parse_acquasparta_settimanale_ocr():
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'acquasparta-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {63: [0, 0], 64: [0, 0]}
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo not in ('settimanale', 'festivo') or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        localita = r['localita']
        if localita not in ACQUASPARTA_FARMACIE:
            errori.append(f"{inizio}: località fuori vocabolario: {localita}")
            continue
        if r['farmacia'] != ACQUASPARTA_FARMACIE[localita]:
            errori.append(f"{inizio}: associazione località/farmacia non valida")
        if tipo == 'settimanale':
            if inizio.weekday() != 5:
                errori.append(f"{inizio}: inizio settimanale non di sabato")
            if fine != inizio + dt.timedelta(days=7):
                errori.append(f"{inizio} → {fine}: settimana non di sette giorni")
            conteggi[fonte][0] += 1
        else:
            if fine != inizio:
                errori.append(f"{inizio} → {fine}: festività non di un solo giorno")
            conteggi[fonte][1] += 1
        preparate.append({'tipo': tipo, 'inizio': inizio, 'fine': fine,
                          'localita': localita, 'fonte': fonte})
    attesi = {63: (53, 11), 64: (53, 10)}
    for fonte, valori_attesi in attesi.items():
        if tuple(conteggi[fonte]) != valori_attesi:
            errori.append(f"fonte {fonte}: conteggi {conteggi[fonte]}, attesi {valori_attesi}")
    if len(righe) != 127:
        errori.append(f"attese 127 righe sorgenti, lette {len(righe)}")
    if errori:
        raise SystemExit('Validazione Acquasparta fallita:\n' + '\n'.join(errori))
    per_settimana = {}
    for p in (p for p in preparate if p['tipo'] == 'settimanale'):
        chiave = (p['inizio'], p['fine'])
        per_settimana.setdefault(chiave, []).append(p)
    for chiave, items in per_settimana.items():
        if len({p['localita'] for p in items}) != 1:
            errori.append(f"{chiave[0]}: sovrapposizione con località differenti")
    settimane = sorted((items[0] for items in per_settimana.values()),
                       key=lambda p: p['inizio'])
    if len(settimane) != 105:
        errori.append(f"attese 105 settimane uniche, lette {len(settimane)}")
    duplicati = {chiave for chiave, items in per_settimana.items() if len(items) > 1}
    duplicato_atteso = {(dt.date(2026, 12, 26), dt.date(2027, 1, 2))}
    if duplicati != duplicato_atteso:
        errori.append(f"duplicati settimanali inattesi: {sorted(duplicati)}")
    else:
        items = per_settimana[next(iter(duplicato_atteso))]
        if {p['fonte'] for p in items} != {63, 64} or len(items) != 2:
            errori.append('duplicato 26/12/2026 non presente una volta per fonte')
    rotture = 0
    for i, p in enumerate(settimane):
        if i:
            precedente = settimane[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: settimana mancante")
            attesa = ACQUASPARTA_CICLO[
                (ACQUASPARTA_CICLO.index(precedente['localita']) + 1) % 6]
            if p['localita'] != attesa:
                rotture += 1
    if settimane and (settimane[0]['inizio'] != dt.date(2025, 12, 27)
                      or settimane[-1]['fine'] != dt.date(2028, 1, 1)):
        errori.append('estremi delle settimane non corretti')
    if rotture:
        errori.append(f"rotture di rotazione non documentate: {rotture}")
    festive = [p for p in preparate if p['tipo'] == 'festivo']
    if len({(p['inizio'], p['localita']) for p in festive}) != 21:
        errori.append('attese 21 assegnazioni festive uniche')
    if len({p['inizio'] for p in festive}) != 21:
        errori.append('attese 21 date festive uniche')
    if errori:
        raise SystemExit('Validazione Acquasparta fallita:\n' + '\n'.join(errori))
    note('acquasparta-et-altri',
         'LA FARMACIA IN TURNO ASSICURA IL SERVIZIO DURANTE LA CHIUSURA POMERIDIANA '
         'DALLE 13 ALLE 16, IL SABATO DALLE 13 ALLE 20. LA DOMENICA E IL NOTTURNO')
    note('acquasparta-et-altri',
         'FARMACIE APERTE IL SABATO (FERIALE) DALLE ORE 16 ALLE ORE 20: ACQUASPARTA, '
         'AVIGLIANO UMBRO, CASTEL DELL\'AQUILA, SANGEMINI E CASTELTODINO — DAL 1° '
         'GENNAIO AL 31 DICEMBRE')
    note('acquasparta-et-altri', 'FESTE INFRASETTIMANALI DALLE ORE 09 ALLE ORE 20')
    note('acquasparta-et-altri',
         'Nei PDF il turno è indicato per località: ACQUASPARTA = BRUTTI; AVIGLIANO = '
         'BETTELLI SNC; CASTEL DELL\'AQUILA = ROTINI; CASTELTODINO = BETTELLI MARTA; '
         'MONTECASTRILLI = CATASTINI; SANGEMINI = CARINI.')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'], p['tipo'])):
        farmacia = {'nome': ACQUASPARTA_FARMACIE[p['localita']]}
        fonte = url(p['fonte'])
        if p['tipo'] == 'settimanale':
            add('acquasparta-et-altri', p['inizio'], p['fine'], 'settimanale', [farmacia],
                orario=ACQUASPARTA_ORARIO_SETTIMANALE, fonte=fonte, fine_inclusiva=False)
        else:
            add('acquasparta-et-altri', p['inizio'], p['inizio'], 'festivo', [farmacia],
                orario=ACQUASPARTA_ORARIO_FESTIVO, fonte=fonte, fine_inclusiva=True)
    report(63, 'acquasparta_settimanale_ocr', sum(conteggi[63]), [])
    report(64, 'acquasparta_settimanale_ocr', sum(conteggi[64]), [])
    print(f"  Acquasparta e altri: {len(settimane)} settimane uniche, "
          f"{len(festive)} festività; rotture rotazione {rotture}, duplicati {len(duplicati)}")

ARRONE_FARMACIE = {
    'ARRONE': 'ANGELICI',
    'COLLESTATTE': 'FATATI',
    'FERENTILLO': 'CASCELLI',
    'MARMORE': 'COMUNALE 3',
    'MONTEFRANCO': 'MONTEFRANCO',
    'PAPIGNO': 'MARCHETTI',
    'PIEDILUCO': 'LE NAIADI',
}
ARRONE_CICLO = [
    'MONTEFRANCO', 'ARRONE', 'COLLESTATTE', 'PAPIGNO',
    'MARMORE', 'PIEDILUCO', 'FERENTILLO',
]
ARRONE_DEVIAZIONI_CONFERMATE = {
    dt.date(2026, 1, 3): 'PAPIGNO',
    dt.date(2026, 1, 10): 'COLLESTATTE',
    dt.date(2026, 1, 17): 'ARRONE',
    dt.date(2026, 1, 24): 'MARMORE',
}
ARRONE_ORARIO_SETTIMANALE = '09:00-09:00 (da sabato a sabato)'
ARRONE_ORARIO_FESTIVO = '09:00-20:00'

def parse_arrone_settimanale_ocr():
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'arrone-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {65: [0, 0], 66: [0, 0]}
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo not in ('settimanale', 'festivo') or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        localita = r['localita']
        if localita not in ARRONE_FARMACIE:
            errori.append(f"{inizio}: località fuori vocabolario: {localita}")
            continue
        if r['farmacia'] != ARRONE_FARMACIE[localita]:
            errori.append(f"{inizio}: associazione località/farmacia non valida")
        if tipo == 'settimanale':
            if inizio.weekday() != 5:
                errori.append(f"{inizio}: inizio settimanale non di sabato")
            if fine != inizio + dt.timedelta(days=7):
                errori.append(f"{inizio} → {fine}: settimana non di sette giorni")
            conteggi[fonte][0] += 1
        else:
            if fine != inizio:
                errori.append(f"{inizio} → {fine}: festività non di un solo giorno")
            conteggi[fonte][1] += 1
        preparate.append({'tipo': tipo, 'inizio': inizio, 'fine': fine,
                          'localita': localita, 'fonte': fonte})
    attesi = {65: (53, 11), 66: (54, 12)}
    for fonte, valori_attesi in attesi.items():
        if tuple(conteggi[fonte]) != valori_attesi:
            errori.append(f"fonte {fonte}: conteggi {conteggi[fonte]}, attesi {valori_attesi}")
    if len(righe) != 130:
        errori.append(f"attese 130 righe sorgenti, lette {len(righe)}")
    if errori:
        raise SystemExit('Validazione Arrone fallita:\n' + '\n'.join(errori))
    per_settimana = {}
    for p in (p for p in preparate if p['tipo'] == 'settimanale'):
        chiave = (p['inizio'], p['fine'])
        per_settimana.setdefault(chiave, []).append(p)
    for chiave, items in per_settimana.items():
        if len({p['localita'] for p in items}) != 1:
            errori.append(f"{chiave[0]}: sovrapposizione con località differenti")
    settimane = sorted((items[0] for items in per_settimana.values()),
                       key=lambda p: p['inizio'])
    if len(settimane) != 106:
        errori.append(f"attese 106 settimane uniche, lette {len(settimane)}")
    duplicati = {chiave for chiave, items in per_settimana.items() if len(items) > 1}
    duplicato_atteso = {(dt.date(2026, 12, 26), dt.date(2027, 1, 2))}
    if duplicati != duplicato_atteso:
        errori.append(f"duplicati settimanali inattesi: {sorted(duplicati)}")
    else:
        items = per_settimana[next(iter(duplicato_atteso))]
        if {p['fonte'] for p in items} != {65, 66} or len(items) != 2:
            errori.append('duplicato 26/12/2026 non presente una volta per fonte')
    rotture = 0
    for i, p in enumerate(settimane):
        if i:
            precedente = settimane[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: settimana mancante")
            attesa = ARRONE_CICLO[(ARRONE_CICLO.index(precedente['localita']) + 1) % 7]
            if p['localita'] != attesa:
                rotture += 1
                if ARRONE_DEVIAZIONI_CONFERMATE.get(p['inizio']) != p['localita']:
                    errori.append(f"{p['inizio']}: deviazione non documentata {p['localita']}")
            elif p['inizio'] in ARRONE_DEVIAZIONI_CONFERMATE:
                errori.append(f"{p['inizio']}: deviazione documentata non più presente")
    if settimane and (settimane[0]['inizio'] != dt.date(2025, 12, 27)
                      or settimane[-1]['fine'] != dt.date(2028, 1, 8)):
        errori.append('estremi delle settimane non corretti')
    per_festivita = {}
    for p in (p for p in preparate if p['tipo'] == 'festivo'):
        chiave = (p['inizio'], p['localita'])
        per_festivita.setdefault(chiave, []).append(p)
    if len(per_festivita) != 21:
        errori.append(f"attese 21 assegnazioni festive uniche, lette {len(per_festivita)}")
    if len({p['inizio'] for p in preparate if p['tipo'] == 'festivo'}) != 21:
        errori.append('attese 21 date festive uniche')
    duplicati_festivi = {chiave for chiave, items in per_festivita.items() if len(items) > 1}
    duplicati_festivi_attesi = {
        (dt.date(2026, 12, 26), 'MONTEFRANCO'),
        (dt.date(2027, 1, 1), 'PIEDILUCO'),
    }
    if duplicati_festivi != duplicati_festivi_attesi:
        errori.append(f"duplicati festivi inattesi: {sorted(duplicati_festivi)}")
    else:
        for chiave in duplicati_festivi_attesi:
            items = per_festivita[chiave]
            if {p['fonte'] for p in items} != {65, 66} or len(items) != 2:
                errori.append(f"duplicato festivo {chiave} non presente una volta per fonte")
    if errori:
        raise SystemExit('Validazione Arrone fallita:\n' + '\n'.join(errori))
    note('arrone-et-altri',
         'LA FARMACIA IN TURNO ASSICURA IL SERVIZIO DURANTE LA CHIUSURA POMERIDIANA '
         'DALLE 13 ALLE 16, IL SABATO DALLE 13 ALLE 20. LA DOMENICA DALLE 9 ALLE 20 '
         'E IL NOTTURNO')
    note('arrone-et-altri',
         'FARMACIE APERTE IL SABATO (FERIALE) DALLE ORE 16 ALLE ORE 20: ARRONE, '
         'COLLESTATTE, FERENTILLO, MONTEFRANCO, PIEDILUCO, MARMORE E PAPIGNO')
    note('arrone-et-altri', 'FESTE INFRASETTIMANALI DALLE ORE 09 ALLE ORE 20')
    note('arrone-et-altri',
         'Nei PDF il turno è indicato per località: ARRONE = ANGELICI; COLLESTATTE = '
         'FATATI; FERENTILLO = CASCELLI; MARMORE = COMUNALE 3; MONTEFRANCO = '
         'MONTEFRANCO; PAPIGNO = MARCHETTI; PIEDILUCO = LE NAIADI.')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'], p['tipo'])):
        farmacia = {'nome': ARRONE_FARMACIE[p['localita']]}
        fonte = url(p['fonte'])
        if p['tipo'] == 'settimanale':
            add('arrone-et-altri', p['inizio'], p['fine'], 'settimanale', [farmacia],
                orario=ARRONE_ORARIO_SETTIMANALE, fonte=fonte, fine_inclusiva=False)
        else:
            add('arrone-et-altri', p['inizio'], p['inizio'], 'festivo', [farmacia],
                orario=ARRONE_ORARIO_FESTIVO, fonte=fonte, fine_inclusiva=True)
    report(65, 'arrone_settimanale_ocr', sum(conteggi[65]), [])
    report(66, 'arrone_settimanale_ocr', sum(conteggi[66]), [])
    print(f"  Arrone e altri: {len(settimane)} settimane uniche, "
          f"{len(per_festivita)} festività uniche; rotture rotazione {rotture} confermate, "
          f"duplicati {len(duplicati) + len(duplicati_festivi)}")

BASCHI_FARMACIE = {
    'BASCHI': 'BARTELLA',
    'GUARDEA': 'TRIPPETTA',
    'CIVITELLA DEL LAGO': 'SCUDERO',
    'MONTECCHIO': 'PASSERI',
    'MORRE': 'TROTTA',
}
BASCHI_CICLO = ['CIVITELLA DEL LAGO', 'GUARDEA', 'BASCHI', 'MORRE', 'MONTECCHIO']
BASCHI_ORARIO_SETTIMANALE = '09:00-09:00 (da sabato a sabato)'

def parse_baschi_settimanale_ocr():
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'baschi-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {67: 0, 68: 0}
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo != 'settimanale' or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        localita = r['localita']
        if localita not in BASCHI_FARMACIE:
            errori.append(f"{inizio}: località fuori vocabolario: {localita}")
            continue
        if r['farmacia'] != BASCHI_FARMACIE[localita]:
            errori.append(f"{inizio}: associazione località/farmacia non valida")
        if inizio.weekday() != 5:
            errori.append(f"{inizio}: inizio settimanale non di sabato")
        if fine != inizio + dt.timedelta(days=7):
            errori.append(f"{inizio} → {fine}: settimana non di sette giorni")
        conteggi[fonte] += 1
        preparate.append({'inizio': inizio, 'fine': fine,
                          'localita': localita, 'fonte': fonte})
    attesi = {67: 53, 68: 54}
    for fonte, valore_atteso in attesi.items():
        if conteggi[fonte] != valore_atteso:
            errori.append(f"fonte {fonte}: conteggio {conteggi[fonte]}, atteso {valore_atteso}")
    if len(righe) != 107:
        errori.append(f"attese 107 righe sorgenti, lette {len(righe)}")
    if errori:
        raise SystemExit('Validazione Baschi fallita:\n' + '\n'.join(errori))
    per_settimana = {}
    for p in preparate:
        chiave = (p['inizio'], p['fine'])
        per_settimana.setdefault(chiave, []).append(p)
    for chiave, items in per_settimana.items():
        if len({p['localita'] for p in items}) != 1:
            errori.append(f"{chiave[0]}: sovrapposizione con località differenti")
    settimane = sorted((items[0] for items in per_settimana.values()),
                       key=lambda p: p['inizio'])
    if len(settimane) != 106:
        errori.append(f"attese 106 settimane uniche, lette {len(settimane)}")
    duplicati = {chiave for chiave, items in per_settimana.items() if len(items) > 1}
    duplicato_atteso = {(dt.date(2026, 12, 26), dt.date(2027, 1, 2))}
    if duplicati != duplicato_atteso:
        errori.append(f"duplicati settimanali inattesi: {sorted(duplicati)}")
    else:
        items = per_settimana[next(iter(duplicato_atteso))]
        if ({p['fonte'] for p in items} != {67, 68} or len(items) != 2
                or {p['localita'] for p in items} != {'BASCHI'}):
            errori.append('duplicato 26/12/2026 BASCHI non presente una volta per fonte')
    rotture = 0
    for i, p in enumerate(settimane):
        if i:
            precedente = settimane[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: settimana mancante")
            attesa = BASCHI_CICLO[(BASCHI_CICLO.index(precedente['localita']) + 1) % 5]
            if p['localita'] != attesa:
                rotture += 1
                errori.append(f"{p['inizio']}: deviazione non documentata {p['localita']}")
    if settimane and (settimane[0]['inizio'] != dt.date(2025, 12, 27)
                      or settimane[-1]['fine'] != dt.date(2028, 1, 8)):
        errori.append('estremi delle settimane non corretti')
    if errori:
        raise SystemExit('Validazione Baschi fallita:\n' + '\n'.join(errori))
    note('baschi-et-altri',
         'LE FARMACIE IN TURNO ASSICURANO IL SERVIZIO DURANTE LA CHIUSURA POMERIDIANA '
         'DALLE 13 ALLE 16, IL SABATO DALLE 13 ALLE 20, LA DOMENICA, IL NOTTURNO E LE '
         'FESTIVITÀ INFRASETTIMANALI RICADENTI NELL’INTERVALLO')
    note('baschi-et-altri',
         'FARMACIE APERTE IL SABATO POMERIGGIO (FERIALE) DALLE ORE 16 ALLE ORE 20: '
         'BASCHI, GUARDEA, MONTECCHIO, MORRE')
    note('baschi-et-altri',
         'Nei PDF il turno è indicato per località: BASCHI = BARTELLA; GUARDEA = '
         'TRIPPETTA; CIVITELLA DEL LAGO = SCUDERO; MONTECCHIO = PASSERI; MORRE = TROTTA.')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'])):
        add('baschi-et-altri', p['inizio'], p['fine'], 'settimanale',
            [{'nome': BASCHI_FARMACIE[p['localita']]}],
            orario=BASCHI_ORARIO_SETTIMANALE, fonte=url(p['fonte']), fine_inclusiva=False)
    report(67, 'baschi_settimanale_ocr', conteggi[67], [])
    report(68, 'baschi_settimanale_ocr', conteggi[68], [])
    print(f"  Baschi e altri: {len(settimane)} settimane uniche; "
          f"rotture rotazione {rotture}, duplicati {len(duplicati)}; nessuna tabella festiva")

ALVIANO_FARMACIE = {
    'ALVIANO': 'DEL CASTELLO',
    'ATTIGLIANO': 'LUPATTELLI',
    'GIOVE': 'GALENICA DR. NICOLA JEVA',
    'LUGNANO': 'FARMAPUBBLISANITARIA LUGNANO IN TEVERINA',
    'PENNA': 'SAN VALENTINO',
}
ALVIANO_CICLO = ['GIOVE', 'ATTIGLIANO', 'LUGNANO', 'PENNA', 'ALVIANO']
ALVIANO_ORARIO_SETTIMANALE = '09:00-09:00 (da sabato a sabato)'
ALVIANO_ORARIO_FESTIVO = '09:00-20:00'

def parse_alviano_settimanale_ocr():
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'alviano-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {69: [0, 0], 70: [0, 0]}
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo not in ('settimanale', 'festivo') or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        localita = r['localita']
        if localita not in ALVIANO_FARMACIE:
            errori.append(f"{inizio}: località fuori vocabolario: {localita}")
            continue
        if r['farmacia'] != ALVIANO_FARMACIE[localita]:
            errori.append(f"{inizio}: associazione località/farmacia non valida")
        if tipo == 'settimanale':
            if inizio.weekday() != 5:
                errori.append(f"{inizio}: inizio settimanale non di sabato")
            if fine != inizio + dt.timedelta(days=7):
                errori.append(f"{inizio} → {fine}: settimana non di sette giorni")
            conteggi[fonte][0] += 1
        else:
            if fine != inizio:
                errori.append(f"{inizio} → {fine}: festività non di un solo giorno")
            conteggi[fonte][1] += 1
        preparate.append({'tipo': tipo, 'inizio': inizio, 'fine': fine,
                          'localita': localita, 'fonte': fonte})
    attesi = {69: (53, 11), 70: (54, 11)}
    for fonte, valori_attesi in attesi.items():
        if tuple(conteggi[fonte]) != valori_attesi:
            errori.append(f"fonte {fonte}: conteggi {conteggi[fonte]}, attesi {valori_attesi}")
    if len(righe) != 129:
        errori.append(f"attese 129 righe sorgenti, lette {len(righe)}")
    if errori:
        raise SystemExit('Validazione Alviano fallita:\n' + '\n'.join(errori))
    per_settimana = {}
    for p in (p for p in preparate if p['tipo'] == 'settimanale'):
        chiave = (p['inizio'], p['fine'])
        per_settimana.setdefault(chiave, []).append(p)
    for chiave, items in per_settimana.items():
        if len({p['localita'] for p in items}) != 1:
            errori.append(f"{chiave[0]}: sovrapposizione con località differenti")
    settimane = sorted((items[0] for items in per_settimana.values()),
                       key=lambda p: p['inizio'])
    if len(settimane) != 106:
        errori.append(f"attese 106 settimane uniche, lette {len(settimane)}")
    duplicati = {chiave for chiave, items in per_settimana.items() if len(items) > 1}
    duplicato_atteso = {(dt.date(2026, 12, 26), dt.date(2027, 1, 2))}
    if duplicati != duplicato_atteso:
        errori.append(f"duplicati settimanali inattesi: {sorted(duplicati)}")
    else:
        items = per_settimana[next(iter(duplicato_atteso))]
        if ({p['fonte'] for p in items} != {69, 70} or len(items) != 2
                or {p['localita'] for p in items} != {'LUGNANO'}):
            errori.append('duplicato 26/12/2026 LUGNANO non presente una volta per fonte')
    rotture = 0
    for i, p in enumerate(settimane):
        if i:
            precedente = settimane[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: settimana mancante")
            attesa = ALVIANO_CICLO[(ALVIANO_CICLO.index(precedente['localita']) + 1) % 5]
            if p['localita'] != attesa:
                rotture += 1
                errori.append(f"{p['inizio']}: deviazione non documentata {p['localita']}")
    if settimane and (settimane[0]['inizio'] != dt.date(2025, 12, 27)
                      or settimane[-1]['fine'] != dt.date(2028, 1, 8)):
        errori.append('estremi delle settimane non corretti')
    per_festivita = {}
    for p in (p for p in preparate if p['tipo'] == 'festivo'):
        chiave = (p['inizio'], p['localita'])
        per_festivita.setdefault(chiave, []).append(p)
    if len(per_festivita) != 21:
        errori.append(f"attese 21 assegnazioni festive uniche, lette {len(per_festivita)}")
    if len({p['inizio'] for p in preparate if p['tipo'] == 'festivo'}) != 21:
        errori.append('attese 21 date festive uniche')
    duplicati_festivi = {chiave for chiave, items in per_festivita.items() if len(items) > 1}
    duplicati_festivi_attesi = {(dt.date(2027, 1, 1), 'ALVIANO')}
    if duplicati_festivi != duplicati_festivi_attesi:
        errori.append(f"duplicati festivi inattesi: {sorted(duplicati_festivi)}")
    else:
        items = per_festivita[next(iter(duplicati_festivi_attesi))]
        if {p['fonte'] for p in items} != {69, 70} or len(items) != 2:
            errori.append('duplicato festivo 01/01/2027 ALVIANO non presente una volta per fonte')
    if errori:
        raise SystemExit('Validazione Alviano fallita:\n' + '\n'.join(errori))
    note('alviano-et-altri',
         'LA FARMACIA IN TURNO ASSICURA IL SERVIZIO DURANTE LA CHIUSURA POMERIDIANA '
         'DALLE 13 ALLE 16, IL SABATO DALLE 13 ALLE 20. LA DOMENICA E IL NOTTURNO')
    note('alviano-et-altri',
         'FARMACIE APERTE IL SABATO (FERIALE) DALLE ORE 16 ALLE ORE 20: '
         'ATTIGLIANO, GIOVE E PENNA IN TEVERINA')
    note('alviano-et-altri', 'FESTE INFRASETTIMANALI DALLE ORE 09 ALLE ORE 20')
    note('alviano-et-altri',
         'Nei PDF il turno è indicato per località: ALVIANO = DEL CASTELLO; ATTIGLIANO = '
         'LUPATTELLI; GIOVE = GALENICA DR. NICOLA JEVA; LUGNANO = FARMAPUBBLISANITARIA '
         'LUGNANO IN TEVERINA; PENNA = SAN VALENTINO.')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'], p['tipo'])):
        farmacia = {'nome': ALVIANO_FARMACIE[p['localita']]}
        fonte = url(p['fonte'])
        if p['tipo'] == 'settimanale':
            add('alviano-et-altri', p['inizio'], p['fine'], 'settimanale', [farmacia],
                orario=ALVIANO_ORARIO_SETTIMANALE, fonte=fonte, fine_inclusiva=False)
        else:
            add('alviano-et-altri', p['inizio'], p['inizio'], 'festivo', [farmacia],
                orario=ALVIANO_ORARIO_FESTIVO, fonte=fonte, fine_inclusiva=True)
    report(69, 'alviano_settimanale_ocr', sum(conteggi[69]), [])
    report(70, 'alviano_settimanale_ocr', sum(conteggi[70]), [])
    print(f"  Alviano e altri: {len(settimane)} settimane uniche, "
          f"{len(per_festivita)} festività uniche; rotture rotazione {rotture}, "
          f"duplicati {len(duplicati) + len(duplicati_festivi)}")

FABRO_FARMACIE = {
    'FABRO': 'TEDESCHINI',
    'FICULLE': 'PROSPERINI',
    'MONTEGABBIONE': 'VALERI',
    'MONTELEONE': 'TRIPPETTA',
    'PARRANO': 'COMUNALE',
}
FABRO_CICLO_INIZIALE = ['FABRO', 'FICULLE', 'MONTELEONE', 'PARRANO', 'MONTEGABBIONE']
FABRO_RANGE_ECCEZIONI = {
    (dt.date(2026, 8, 8), dt.date(2026, 8, 16)): 'MONTEGABBIONE',
    (dt.date(2026, 8, 16), dt.date(2026, 8, 22)): 'PARRANO',
    (dt.date(2027, 11, 27), dt.date(2027, 12, 5)): 'FICULLE',
    (dt.date(2027, 12, 5), dt.date(2027, 12, 11)): 'MONTEGABBIONE',
}
FABRO_TRANSIZIONI_ATTESE = {
    ('FABRO', 'FICULLE'): 19,
    ('PARRANO', 'MONTELEONE'): 11,
    ('MONTEGABBIONE', 'FABRO'): 10,
    ('MONTELEONE', 'MONTEGABBIONE'): 10,
    ('MONTEGABBIONE', 'PARRANO'): 9,
    ('FICULLE', 'MONTELEONE'): 8,
    ('FICULLE', 'PARRANO'): 6,
    ('PARRANO', 'MONTEGABBIONE'): 5,
    ('FICULLE', 'MONTEGABBIONE'): 5,
    ('PARRANO', 'FABRO'): 5,
    ('MONTELEONE', 'PARRANO'): 4,
    ('MONTELEONE', 'FABRO'): 4,
    ('FICULLE', 'FABRO'): 2,
    ('FABRO', 'PARRANO'): 2,
    ('MONTEGABBIONE', 'MONTELEONE'): 1,
    ('MONTELEONE', 'FICULLE'): 1,
    ('FABRO', 'MONTEGABBIONE'): 1,
    ('MONTEGABBIONE', 'FICULLE'): 1,
}
FABRO_ORARIO_SETTIMANALE = '20:00-20:00 (da sabato a sabato)'
FABRO_ORARIO_FESTIVO = '09:00-20:00'
FABRO_ORARIO_NOTTURNO = '20:00-09:00 (fino al giorno successivo)'

def parse_fabro_settimanale_ocr():
    from collections import Counter
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'fabro-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {71: [0, 0], 72: [0, 0]}
    eccezioni_viste = set()
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo not in ('settimanale', 'festivo') or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        localita = r['localita']
        if localita not in FABRO_FARMACIE:
            errori.append(f"{inizio}: località fuori vocabolario: {localita}")
            continue
        if r['farmacia'] != FABRO_FARMACIE[localita]:
            errori.append(f"{inizio}: associazione località/farmacia non valida")
        if tipo == 'settimanale':
            chiave = (inizio, fine)
            if chiave in FABRO_RANGE_ECCEZIONI:
                eccezioni_viste.add(chiave)
                if localita != FABRO_RANGE_ECCEZIONI[chiave]:
                    errori.append(f"{inizio} → {fine}: eccezione di calendario non corrispondente")
            else:
                if inizio.weekday() != 5:
                    errori.append(f"{inizio}: inizio settimanale non di sabato")
                if fine != inizio + dt.timedelta(days=7):
                    errori.append(f"{inizio} → {fine}: settimana non di sette giorni")
            conteggi[fonte][0] += 1
        else:
            if fine != inizio + dt.timedelta(days=1):
                errori.append(f"{inizio} → {fine}: notturno non fino al giorno successivo")
            conteggi[fonte][1] += 1
        preparate.append({'tipo': tipo, 'inizio': inizio, 'fine': fine,
                          'localita': localita, 'fonte': fonte})
    attesi = {71: (53, 12), 72: (52, 11)}
    for fonte, valori_attesi in attesi.items():
        if tuple(conteggi[fonte]) != valori_attesi:
            errori.append(f"fonte {fonte}: conteggi {conteggi[fonte]}, attesi {valori_attesi}")
    if len(righe) != 128:
        errori.append(f"attese 128 righe sorgenti, lette {len(righe)}")
    if eccezioni_viste != set(FABRO_RANGE_ECCEZIONI):
        errori.append('eccezioni di calendario stampate non presenti tutte')
    if errori:
        raise SystemExit('Validazione Fabro fallita:\n' + '\n'.join(errori))
    per_settimana = {}
    for p in (p for p in preparate if p['tipo'] == 'settimanale'):
        chiave = (p['inizio'], p['fine'])
        per_settimana.setdefault(chiave, []).append(p)
    for chiave, items in per_settimana.items():
        if len(items) != 1 or len({p['localita'] for p in items}) != 1:
            errori.append(f"{chiave[0]}: sovrapposizione settimanale non ammessa")
    settimane = sorted((items[0] for items in per_settimana.values()),
                       key=lambda p: p['inizio'])
    if len(settimane) != 105:
        errori.append(f"attese 105 settimane uniche, lette {len(settimane)}")
    rotture = 0
    for i, p in enumerate(settimane):
        if i:
            precedente = settimane[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: settimana mancante")
            attesa = FABRO_CICLO_INIZIALE[
                (FABRO_CICLO_INIZIALE.index(precedente['localita']) + 1) % 5]
            if p['localita'] != attesa:
                rotture += 1
    if rotture != 58:
        errori.append(f"profilo della rotazione non ciclica inatteso: {rotture} cambi")
    transizioni = Counter((a['localita'], b['localita'])
                          for a, b in zip(settimane, settimane[1:]))
    if dict(transizioni) != FABRO_TRANSIZIONI_ATTESE:
        errori.append('profilo delle transizioni settimanale inatteso')
    if settimane and (settimane[0]['inizio'] != dt.date(2025, 12, 27)
                      or settimane[-1]['fine'] != dt.date(2028, 1, 1)):
        errori.append('estremi delle settimane non corretti')
    per_festivita = {}
    for p in (p for p in preparate if p['tipo'] == 'festivo'):
        chiave = (p['inizio'], p['localita'])
        per_festivita.setdefault(chiave, []).append(p)
    if len(per_festivita) != 22:
        errori.append(f"attese 22 assegnazioni festive uniche, lette {len(per_festivita)}")
    if len({p['inizio'] for p in preparate if p['tipo'] == 'festivo'}) != 22:
        errori.append('attese 22 date festive uniche')
    duplicati_festivi = {chiave for chiave, items in per_festivita.items() if len(items) > 1}
    duplicati_festivi_attesi = {(dt.date(2027, 1, 1), 'MONTEGABBIONE')}
    if duplicati_festivi != duplicati_festivi_attesi:
        errori.append(f"duplicati festivi inattesi: {sorted(duplicati_festivi)}")
    else:
        items = per_festivita[next(iter(duplicati_festivi_attesi))]
        if {p['fonte'] for p in items} != {71, 72} or len(items) != 2:
            errori.append('duplicato festivo 01/01/2027 MONTEGABBIONE non presente per fonte')
    if errori:
        raise SystemExit('Validazione Fabro fallita:\n' + '\n'.join(errori))
    note('fabro-et-altri',
         'LA FARMACIA IN TURNO ASSICURA IL SERVIZIO DURANTE LA CHIUSURA POMERIDIANA, '
         'IL SABATO POMERIGGIO, LA DOMENICA E IL NOTTURNO')
    note('fabro-et-altri',
         'FESTE INFRASETTIMANALI: DIURNO DALLE ORE 9 ALLE ORE 20 E NOTTURNO DALLE 20 '
         'ALLE 9 DEL GIORNO SUCCESSIVO')
    note('fabro-et-altri',
         'Nei PDF il turno è indicato per località: FABRO = TEDESCHINI; FICULLE = '
         'PROSPERINI; MONTEGABBIONE = VALERI; MONTELEONE = TRIPPETTA; PARRANO = COMUNALE.')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'], p['tipo'])):
        farmacia = {'nome': FABRO_FARMACIE[p['localita']]}
        fonte = url(p['fonte'])
        if p['tipo'] == 'settimanale':
            add('fabro-et-altri', p['inizio'], p['fine'], 'settimanale', [farmacia],
                orario=FABRO_ORARIO_SETTIMANALE, fonte=fonte, fine_inclusiva=False)
        else:
            add('fabro-et-altri', p['inizio'], p['inizio'], 'festivo', [dict(farmacia)],
                orario=FABRO_ORARIO_FESTIVO, fonte=fonte, fine_inclusiva=True)
            add('fabro-et-altri', p['inizio'], p['fine'], 'notturno', [farmacia],
                orario=FABRO_ORARIO_NOTTURNO, fonte=fonte, fine_inclusiva=False)
    report(71, 'fabro_settimanale_ocr', conteggi[71][0] + 2 * conteggi[71][1], [])
    report(72, 'fabro_settimanale_ocr', conteggi[72][0] + 2 * conteggi[72][1], [])
    print(f"  Fabro e altri: {len(settimane)} settimane, {len(per_festivita)} festività "
          f"uniche; rotazione non ciclica {rotture} cambi, eccezioni calendario "
          f"{len(eccezioni_viste)}, duplicati {len(duplicati_festivi)}")

COLLESCIPOLI_FARMACIE = {
    'COLLESCIPOLI': 'COCCHI',
    'STRONCONE': 'BRANCALI',
    'VASCIGLIANO': 'BONIFAZI',
    'MODERNA': 'MODERNA',
    'COMUNALE 6': 'COMUNALE 6',
    'OSPEDALE 2': 'OSPEDALE 2',
    'GRILLI': 'GRILLI',
    'SABBIONE': 'SABBIONE',
    'PROPERZI': 'PROPERZI',
}
COLLESCIPOLI_CICLO_NOTTURNO = ['COLLESCIPOLI', 'VASCIGLIANO', 'STRONCONE']
COLLESCIPOLI_ORARIO_NOTTURNO = '20:00-09:00 (da lunedì a lunedì)'
COLLESCIPOLI_ORARIO_FESTIVO = '09:00-20:00'

def parse_collescipoli_notturno_ocr():
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'collescipoli-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    conteggi = {73: [0, 0], 74: [0, 0]}
    for r in righe:
        try:
            tipo = r['tipo']
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if tipo not in ('notturno', 'festivo') or fonte not in conteggi:
            errori.append(f"riga non riconosciuta: {r}")
            continue
        nome_fonte = r['nome_fonte']
        if nome_fonte not in COLLESCIPOLI_FARMACIE:
            errori.append(f"{inizio}: nome fuori vocabolario: {nome_fonte}")
            continue
        if r['farmacia'] != COLLESCIPOLI_FARMACIE[nome_fonte]:
            errori.append(f"{inizio}: associazione nome/farmacia non valida")
        nota_correzione = ''
        if tipo == 'notturno':
            fine, nota_correzione = correggi_range(fonte, inizio, fine)
            if inizio.weekday() != 0:
                errori.append(f"{inizio}: inizio notturno non di lunedì")
            if fine != inizio + dt.timedelta(days=7):
                errori.append(f"{inizio} → {fine}: notte non di sette giorni")
            conteggi[fonte][0] += 1
        else:
            if fine != inizio:
                errori.append(f"{inizio} → {fine}: festività non di un solo giorno")
            if inizio == dt.date(2027, 1, 1):
                errori.append('01/01/2027: conflitto tra fonti non pubblicato')
            conteggi[fonte][1] += 1
        preparate.append({'tipo': tipo, 'inizio': inizio, 'fine': fine,
                          'nome_fonte': nome_fonte, 'fonte': fonte,
                          'nota_correzione': nota_correzione})
    attesi = {73: (53, 10), 74: (53, 9)}
    for fonte, valori_attesi in attesi.items():
        if tuple(conteggi[fonte]) != valori_attesi:
            errori.append(f"fonte {fonte}: conteggi {conteggi[fonte]}, attesi {valori_attesi}")
    if len(righe) != 125:
        errori.append(f"attese 125 righe sorgenti, lette {len(righe)}")
    if errori:
        raise SystemExit('Validazione Collescipoli fallita:\n' + '\n'.join(errori))
    per_notte = {}
    for p in (p for p in preparate if p['tipo'] == 'notturno'):
        chiave = (p['inizio'], p['fine'])
        per_notte.setdefault(chiave, []).append(p)
    for chiave, items in per_notte.items():
        if len({p['nome_fonte'] for p in items}) != 1:
            errori.append(f"{chiave[0]}: sovrapposizione notturna con nomi differenti")
    notti = sorted((items[0] for items in per_notte.values()), key=lambda p: p['inizio'])
    if len(notti) != 105:
        errori.append(f"attese 105 notti uniche, lette {len(notti)}")
    duplicati = {chiave for chiave, items in per_notte.items() if len(items) > 1}
    duplicato_atteso = {(dt.date(2026, 12, 28), dt.date(2027, 1, 4))}
    if duplicati != duplicato_atteso:
        errori.append(f"duplicati notturni inattesi: {sorted(duplicati)}")
    else:
        items = per_notte[next(iter(duplicato_atteso))]
        if ({p['fonte'] for p in items} != {73, 74} or len(items) != 2
                or {p['nome_fonte'] for p in items} != {'VASCIGLIANO'}):
            errori.append('duplicato notte 28/12/2026 VASCIGLIANO non presente per fonte')
    rotture = 0
    for i, p in enumerate(notti):
        if i:
            precedente = notti[i - 1]
            if p['inizio'] != precedente['fine']:
                errori.append(f"{precedente['inizio']} → {p['inizio']}: notte mancante")
            attesa = COLLESCIPOLI_CICLO_NOTTURNO[
                (COLLESCIPOLI_CICLO_NOTTURNO.index(precedente['nome_fonte']) + 1) % 3]
            if p['nome_fonte'] != attesa:
                rotture += 1
                errori.append(f"{p['inizio']}: deviazione notturna non documentata {p['nome_fonte']}")
    if notti and (notti[0]['inizio'] != dt.date(2025, 12, 29)
                  or notti[-1]['fine'] != dt.date(2028, 1, 3)):
        errori.append('estremi delle notti non corretti')
    festive = [p for p in preparate if p['tipo'] == 'festivo']
    if len(festive) != 19 or len({p['inizio'] for p in festive}) != 19:
        errori.append('attese 19 festività uniche pubblicabili')
    if errori:
        raise SystemExit('Validazione Collescipoli fallita:\n' + '\n'.join(errori))
    note('collescipoli-et-altri',
         'DIURNI DA LUNEDÌ A VENERDÌ DALLE 13 ALLE 16: MODERNA, COMUNALE 6, OSPEDALE 2 '
         '(elenchi senza date, nessun record generato)')
    note('collescipoli-et-altri',
         'SABATO: NEL 2026 DALLE 13 ALLE 16, NEL 2027 DALLE 13 ALLE 20: COMUNALE 6, '
         'OSPEDALE 2 (elenchi senza date)')
    note('collescipoli-et-altri',
         'SEZIONE 2026 SABATO POMERIGGIO E DOMENICA / 2027 DOMENICA: i range settimanali '
         'non sono convertiti in record perché il PDF non stampa l’orario e la UI non '
         'rappresenta la ricorrenza senza derivare nuove date; consultare i PDF.')
    note('collescipoli-et-altri', 'FESTE INFRASETTIMANALI DALLE ORE 09 ALLE ORE 20')
    note('collescipoli-et-altri',
         'SERVIZIO NOTTURNO DALLE ORE 20 DEL LUNEDÌ ALLE ORE 9 DEL LUNEDÌ SUCCESSIVO')
    note('collescipoli-et-altri',
         'Corrispondenza dei nomi stampati: COLLESCIPOLI = COCCHI; STRONCONE = BRANCALI; '
         'VASCIGLIANO = BONIFAZI; MODERNA = MODERNA; COMUNALE 6 = COMUNALE 6; '
         'OSPEDALE 2 = OSPEDALE 2; GRILLI = GRILLI; SABBIONE = SABBIONE; PROPERZI = PROPERZI.')
    note('collescipoli-et-altri',
         '01/01/2027: il PDF 73 assegna VASCIGLIANO (BONIFAZI), il PDF 74 COMUNALE 6; '
         'conflitto irrisolto, nessuna assegnazione festiva pubblicata per quella data.')
    for p in sorted(preparate, key=lambda p: (p['inizio'], -p['fonte'], p['tipo'])):
        farmacia = {'nome': COLLESCIPOLI_FARMACIE[p['nome_fonte']]}
        if p['tipo'] == 'notturno':
            add('collescipoli-et-altri', p['inizio'], p['fine'], 'notturno', [farmacia],
                orario=COLLESCIPOLI_ORARIO_NOTTURNO, note=p['nota_correzione'],
                fonte=url(p['fonte']), fine_inclusiva=False)
        else:
            add('collescipoli-et-altri', p['inizio'], p['inizio'], 'festivo', [farmacia],
                orario=COLLESCIPOLI_ORARIO_FESTIVO, fonte=url(p['fonte']), fine_inclusiva=True)
    report(73, 'collescipoli_notturno_ocr', sum(conteggi[73]),
           ['01/01/2027 VASCIGLIANO = BONIFAZI: conflitto con PDF 74 (COMUNALE 6), record non pubblicato'])
    report(74, 'collescipoli_notturno_ocr', sum(conteggi[74]),
           ['01/01/2027 COMUNALE 6: conflitto con PDF 73 (VASCIGLIANO = BONIFAZI), record non pubblicato'])
    print(f"  Collescipoli e altri: {len(notti)} notti uniche, {len(festive)} festività; "
          f"rotture rotazione {rotture}, duplicati {len(duplicati)}, conflitti 1; "
          "range DOMENICA non pubblicati")

# ---------------------------------------------------------------------------
CALVI_VOCABOLARIO = {'GENOVESI', 'DE BELLA'}
CALVI_ORARIO = ('Reperibilità diurna e notturna durante tutto il periodo; '
                'turno diurno Domenicale e festivo assicurato dalla farmacia in turno a Narni')

def parse_calvi_reperibilita_ocr():
    """File 77 (2026): prospetto reperibilità Calvi e Otricoli, rotazione bisettimanale."""
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'calvi-otricoli.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    if len(righe) != 24:
        errori.append(f"attese 24 righe, lette {len(righe)}")
    preparate = []
    for r in righe:
        try:
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if fonte != 77:
            errori.append(f"{inizio}: fonte inattesa {fonte}")
            continue
        nome = r['nome_fonte']
        if nome not in CALVI_VOCABOLARIO:
            errori.append(f"{inizio}: nome fuori vocabolario: {nome}")
            continue
        if r['farmacia'] != nome:
            errori.append(f"{inizio}: farmacia {r['farmacia']} != nome_fonte {nome}")
        if inizio.year != 2026 or fine.year != 2026:
            errori.append(f"{inizio} → {fine}: anno non 2026")
        if fine < inizio:
            errori.append(f"{inizio} → {fine}: range invertito")
        if nome == 'GENOVESI':
            if inizio.day != 1 or fine.day != 15 or inizio.month != fine.month:
                errori.append(f"{inizio} → {fine}: GENOVESI atteso 1-15 dello stesso mese")
        else:
            if inizio.day != 16 or inizio.month != fine.month:
                errori.append(f"{inizio} → {fine}: DE BELLA atteso 16-fine dello stesso mese")
            import calendar
            if fine.day != calendar.monthrange(fine.year, fine.month)[1]:
                errori.append(f"{inizio} → {fine}: DE BELLA fine non è ultimo giorno del mese")
        preparate.append({'inizio': inizio, 'fine': fine, 'farmacia': nome})
    preparate.sort(key=lambda p: p['inizio'])
    for prec, succ in zip(preparate, preparate[1:]):
        atteso = prec['fine'] + dt.timedelta(days=1)
        if succ['inizio'] != atteso:
            errori.append(f"{prec['fine']} → {succ['inizio']}: gap o sovrapposizione (atteso {atteso})")
    if preparate:
        if preparate[0]['inizio'] != dt.date(2026, 1, 1):
            errori.append(f"inizio inatteso: {preparate[0]['inizio']}")
        if preparate[-1]['fine'] != dt.date(2026, 12, 31):
            errori.append(f"fine inattesa: {preparate[-1]['fine']}")
    for i, p in enumerate(preparate):
        atteso = 'GENOVESI' if i % 2 == 0 else 'DE BELLA'
        if p['farmacia'] != atteso:
            errori.append(f"{p['inizio']}: attesa {atteso}, letta {p['farmacia']}")
    if errori:
        raise SystemExit('Validazione Calvi fallita:\n' + '\n'.join(errori))
    note('calvi-otricoli',
         'LE FARMACIE EFFETTUANO REPERIBILITÀ DIURNA E NOTTURNA DURANTE TUTTO IL PERIODO, '
         'AD ECCEZIONE DEL TURNO DIURNO DOMENICALE E FESTIVO CHE È ASSICURATO DALLA FARMACIA '
         'IN TURNO A NARNI')
    note('calvi-otricoli',
         'Prospetto reperibilità 2026 estratto da scansione raster con OCR assistito a due '
         'canali indipendenti (pagina intera e ritagli di riga), 24 range concordanti. '
         'Rotazione bisettimanale: GENOVESI 1-15 di ogni mese, DE BELLA 16-fine mese. '
         'I range DAL/AL sono pubblicati con estremi inclusivi (fineInclusiva=true). '
         'Il PDF 2027 (text layer) usa tipo=settimanale e fineInclusiva=false dal parser '
         'generico parse_terni_rurale: i due anni hanno codifica diversa, documentata in '
         'data/report.md.')
    for p in preparate:
        add('calvi-otricoli', p['inizio'], p['fine'], 'reperibilita',
            [{'nome': p['farmacia']}], orario=CALVI_ORARIO,
            fonte=url(77), fine_inclusiva=True)
    report(77, 'calvi_reperibilita_ocr', len(preparate), [])
    print(f"  Calvi e Otricoli: {len(preparate)} range di reperibilità 2026 "
          f"(GENOVESI/DE BELLA bisettimanale)")

# ---------------------------------------------------------------------------
ALLERONA_VOCABOLARIO = {'ALLERONA', 'CASTEL GIORGIO', 'CASTELVISCARDO'}
ALLERONA_CICLO_INIZIALE = ['CASTEL GIORGIO', 'ALLERONA', 'CASTELVISCARDO']
ALLERONA_ORARIO = '13:00-13:00 (da sabato a sabato)'
ALLERONA_RANGE_ECCEZIONI = {
    (dt.date(2026, 8, 22), dt.date(2026, 8, 24)): 'CASTEL GIORGIO',
    (dt.date(2026, 8, 24), dt.date(2026, 9, 5)): 'ALLERONA',
}
ALLERONA_TRANSIZIONI_ATTESE = {
    ('ALLERONA', 'CASTEL GIORGIO'): 7,
    ('ALLERONA', 'CASTELVISCARDO'): 10,
    ('CASTEL GIORGIO', 'ALLERONA'): 11,
    ('CASTEL GIORGIO', 'CASTELVISCARDO'): 7,
    ('CASTELVISCARDO', 'ALLERONA'): 6,
    ('CASTELVISCARDO', 'CASTEL GIORGIO'): 11,
}

def parse_allerona_settimanale_ocr():
    """File 75 (2026): turni settimanali Allerona/Castelgiorgio/Castelviscardo.

    Rotazione non ciclica: il ciclo iniziale CASTEL GIORGIO → ALLERONA →
    CASTELVISCARDO si inverte a fine marzo 2026; further deviazioni ad agosto
    per ferie stampate (note *, **, ***, ****). Tutte confermate da due canali.
    """
    from collections import Counter
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'allerona-et-altri.csv')
    with open(percorso, newline='', encoding='utf-8') as f:
        righe = list(csv.DictReader(f))
    errori = []
    preparate = []
    eccezioni_viste = set()
    for r in righe:
        try:
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
        except (KeyError, ValueError):
            errori.append(f"riga non valida: {r}")
            continue
        if fonte != 75:
            errori.append(f"{inizio}: fonte inattesa {fonte}")
            continue
        nome = r['nome_fonte']
        if nome not in ALLERONA_VOCABOLARIO:
            errori.append(f"{inizio}: nome fuori vocabolario: {nome}")
            continue
        if r['farmacia'] != nome:
            errori.append(f"{inizio}: farmacia {r['farmacia']} != nome_fonte {nome}")
        chiave = (inizio, fine)
        if chiave in ALLERONA_RANGE_ECCEZIONI:
            eccezioni_viste.add(chiave)
            if nome != ALLERONA_RANGE_ECCEZIONI[chiave]:
                errori.append(f"{inizio} → {fine}: eccezione non corrispondente")
        else:
            if inizio.weekday() != 5:
                errori.append(f"{inizio}: inizio non di sabato")
            if fine != inizio + dt.timedelta(days=7):
                errori.append(f"{inizio} → {fine}: settimana non di 7 giorni")
        preparate.append({'inizio': inizio, 'fine': fine, 'farmacia': nome})
    if len(righe) != 53:
        errori.append(f"attese 53 righe, lette {len(righe)}")
    if eccezioni_viste != set(ALLERONA_RANGE_ECCEZIONI):
        errori.append('eccezioni di calendario stampate non presenti tutte')
    preparate.sort(key=lambda p: p['inizio'])
    for prec, succ in zip(preparate, preparate[1:]):
        if succ['inizio'] != prec['fine']:
            errori.append(f"{prec['fine']} → {succ['inizio']}: gap o sovrapposizione")
    if preparate:
        if preparate[0]['inizio'] != dt.date(2025, 12, 27):
            errori.append(f"inizio inatteso: {preparate[0]['inizio']}")
        if preparate[-1]['fine'] != dt.date(2027, 1, 2):
            errori.append(f"fine inattesa: {preparate[-1]['fine']}")
    rotture = 0
    for i, p in enumerate(preparate):
        if i:
            precedente = preparate[i - 1]
            attesa = ALLERONA_CICLO_INIZIALE[
                (ALLERONA_CICLO_INIZIALE.index(precedente['farmacia']) + 1) % 3]
            if p['farmacia'] != attesa:
                rotture += 1
    if rotture != 20:
        errori.append(f"profilo rotazione inatteso: {rotture} cambi (attesi 20)")
    transizioni = Counter((a['farmacia'], b['farmacia'])
                          for a, b in zip(preparate, preparate[1:]))
    if dict(transizioni) != ALLERONA_TRANSIZIONI_ATTESE:
        errori.append(f"transizioni inattese: {dict(transizioni)}")
    if errori:
        raise SystemExit('Validazione Allerona fallita:\n' + '\n'.join(errori))
    note('allerona-et-altri',
         'DA SABATO ORE 13 AL SABATO SUCCESSIVO ORE 13')
    note('allerona-et-altri',
         'LA FARMACIA IN TURNO ASSICURA IL SERVIZIO DURANTE: CHIUSURA POMERIDIANA, '
         'SABBATO POMERIGGIO, DOMENICA, FESTE INFRASETTIMANALI E NOTTURNO '
         'RICADENTI NELL’INTERVALLO')
    note('allerona-et-altri',
         'QUANDO APERTA DI TURNO IL SABATO POMERIGGIO LA FARMACIA È CHIUSA: '
         'ALLERONA SCALO GIOVEDÌ MATTINA; CASTEL GIORGIO GIOVEDÌ POMERIGGIO; '
         'CASTELVISCARDO MERCOLEDÌ POMERIGGIO')
    note('allerona-et-altri',
         'Note ferie stampate nel PDF 2026: * dal 13/07 al 19/07 compresi ferie '
         'Castel Visardo; ** dal 14/08 al 23/08 compresi ferie Allerona; *** Castel '
         'Giorgio aperto solo 22-23/08, poi ferie dal 24 al 31/08 compresi, dalle '
         'ore 09:00 del 24/08 copre Allerona; **** dal 14/09 al 20/09 compresi '
         'ferie Castelviscardo')
    note('allerona-et-altri',
         'Prospetto 2026 estratto da scansione raster con OCR assistito a due '
         'canali indipendenti (pagine intere a 300 dpi + ritagli di riga), 53 range '
         'concordanti. Rotazione non ciclica: 20 deviazioni dal ciclo iniziale '
         'CASTEL GIORGIO → ALLERONA → CASTELVISCARDO, confermate da entrambi i '
         'canali; due range di durata non standard (22–24/08 e 24/08–05/09) '
         'documentati dalla nota ***. Il PDF 2027 (text layer) usa orario '
         '09:00-09:00 dal parser generico parse_terni_rurale, ma l’header di '
         'entrambi gli anni stampa «DA SABATO ORE 13 AL SABATO SUCCESSIVO ORE 13»: '
         'il 2026 usa 13:00-13:00, differenza documentata in data/report.md.')
    for p in preparate:
        add('allerona-et-altri', p['inizio'], p['fine'], 'settimanale',
            [{'nome': p['farmacia']}], orario=ALLERONA_ORARIO,
            fonte=url(75), fine_inclusiva=False)
    report(75, 'allerona_settimanale_ocr', len(preparate), [])
    print(f"  Allerona e altri: {len(preparate)} settimane 2026 "
          f"(rotazione non ciclica, {rotture} deviazioni confermate)")

# ---------------------------------------------------------------------------
def parse_terni_rurale(i, ambito, due_colonne=False):
    """File ASL Umbria 2 (Terni, Orvieto e comuni rurali): parser a sezioni."""
    n0 = len(OUT_TURN); skipped = []
    sezione = 'settimanale'
    orario_sezione = ''
    for raw in txt(i).splitlines():
        line = norm(raw); low = low_norm(raw)
        if not line: continue
        if any(k in low for k in ('azienda unità', 'dipartimento assistenza', 'turni delle farmacie',
                                   'gennaio 20', 'da sabato ore 9')):
            continue
        if 'diurni da luned' in low:
            sezione = 'diurni'; continue
        if low.startswith('sabato') and 'dalle' in low:
            sezione = 'sabato'; continue
        if low == 'sabato':
            sezione = 'sabato'; continue
        if 'domeniche e feste infrasettimanali' in low:
            sezione = 'feste'; orario_sezione = '09:00-20:00'; continue
        if low == 'domenica' or low.startswith('domenica '):
            sezione = 'domenica'; orario_sezione = '09:00-20:00'; continue
        if 'feste infrasettimanali' in low:
            sezione = 'feste'; orario_sezione = '09:00-20:00'; continue
        if 'servizio notturno' in low or 'reperibilità notturna' in low:
            sezione = 'notturno'; orario_sezione = '20:00-09:00'; continue
        if 'da luned' in low and 'ore' in low:
            sezione = 'notturno'; orario_sezione = norm(raw); continue
        # date singole "IL 01/01/2027 PALLOTTA"
        m = re.match(r'^IL\s+(\d{2}/\d{2}/\d{4})\s+(.+)$', line)
        if m:
            d = dt.datetime.strptime(m.group(1), '%d/%m/%Y').date()
            add(ambito, d, d, 'festivo', [{'nome': norm(m.group(2))}],
                orario=orario_sezione, fonte=url(i), fine_inclusiva=True)
            continue
        # range settimanali (sulla riga grezza per preservare le colonne)
        m = re.match(r'^DAL\s+(\d{2}/\d{2}/\d{4})\s+AL\s+(\d{2}/\d{2}/\d{4})\s*:?\s*(.+)$', raw.strip())
        if m:
            d1 = dt.datetime.strptime(m.group(1), '%d/%m/%Y').date()
            d2 = dt.datetime.strptime(m.group(2), '%d/%m/%Y').date()
            d2, nota_correzione = correggi_range(i, d1, d2)
            parti = [p.strip() for p in re.split(r'\s{2,}', m.group(3)) if p.strip()]
            tipo = {'domenica':'festivo','feste':'festivo','notturno':'notturno'}.get(sezione, 'settimanale')
            if due_colonne and len(parti) >= 2:
                farmacie = [{'nome': norm(parti[0]), 'ruolo': 'turno'},
                            {'nome': norm(' '.join(parti[1:])), 'ruolo': 'appoggio'}]
            else:
                farmacie = [{'nome': norm(' '.join(parti))}] if parti else []
            add(ambito, d1, d2, tipo, farmacie,
                orario=orario_sezione or ('09:00-09:00 (da sabato a sabato)' if tipo=='settimanale' else ''),
                note=nota_correzione, fonte=url(i))
            continue
        # liste di rotazione senza date -> note
        if sezione in ('diurni', 'sabato') and re.search(r'[A-Za-z]{3}', line):
            note(ambito, f"Rotazione {sezione}: {line}")
        elif re.search(r'[A-Za-z]{4}', line) and len(line) > 25:
            if any(k in low for k in ('farmacia', 'servizio', 'reperibil', 'orari', 'assicurato',
                                      'chiusura', 'ferie', 'aperta', 'turno')):
                note(ambito, line)
            else:
                skipped.append(line)
    report(i, 'terni_rurale', len(OUT_TURN)-n0, skipped[:10])

# ---------------------------------------------------------------------------
def parse_terni_urbane(i, ambito):
    n0 = len(OUT_TURN)
    sezione = None
    for raw in txt(i).splitlines():
        line = norm(raw); low = low_norm(raw)
        if 'domeniche e feste infrasettimanali' in low:
            sezione = 'feste'; continue
        if 'servizio notturno' in low or 'servizio nuiturno' in low:
            sezione = 'notturno'; continue
        if 'diurni da luned' in low:
            sezione = 'diurni'; continue
        if 'sabato pomeriggio' in low:
            sezione = 'sabato'; continue
        if sezione == 'feste':
            m = re.match(r'^(\d{2}/\d{2}/\d{4})(\*)?\s+(.+)$', line)
            if m:
                d = dt.datetime.strptime(m.group(1), '%d/%m/%Y').date()
                parti = [p.strip() for p in re.split(r'\s{2,}', raw.strip()) if p.strip()]
                parti = [p for p in parti if not re.match(r'^\d{2}/\d{2}/\d{4}', p)]
                farmacie = []
                if len(parti) >= 1: farmacie.append({'nome': norm(parti[0]), 'ruolo': 'turno'})
                if len(parti) >= 2: farmacie.append({'nome': norm(parti[1]), 'ruolo': 'appoggio'})
                add(ambito, d, d, 'festivo', farmacie, orario='09:00-20:00',
                    note='Festività infrasettimanale' if m.group(2) else '',
                    fonte=url(i), fine_inclusiva=True)
                continue
        if sezione == 'notturno':
            m = re.match(r'^DAL\s+(\d{2}/\d{2}/\d{4})\s+AL\s+(\d{2}/\d{2}/\d{4})\s+(.+)$', line)
            if m:
                d1 = dt.datetime.strptime(m.group(1), '%d/%m/%Y').date()
                d2 = dt.datetime.strptime(m.group(2), '%d/%m/%Y').date()
                add(ambito, d1, d2, 'notturno', [{'nome': norm(m.group(3))}],
                    orario='20:00-09:00 (di lunedì)', fonte=url(i))
                continue
        if sezione in ('diurni', 'sabato') and line and not line.startswith(('AZIENDA','DIPARTIMENTO')):
            if re.search(r'[A-Za-z]{3}', line) and not re.match(r'^\d{2}/\d{2}/\d{4}', line):
                note(ambito, f"Rotazione {sezione}: {line}")
    report(i, 'terni_urbane', len(OUT_TURN)-n0, [])

# ---------------------------------------------------------------------------
def parse_cascia(i, ambito):
    n0 = len(OUT_TURN)
    for raw in txt(i).splitlines():
        line = norm(raw)
        m = re.match(r'^DAL\s+(\d{2}/\d{2}/\d{4})\s+AL\s+(\d{2}/\d{2}/\d{4})\s*:?\s*(.+)$', line)
        if m:
            d1 = dt.datetime.strptime(m.group(1), '%d/%m/%Y').date()
            d2 = dt.datetime.strptime(m.group(2), '%d/%m/%Y').date()
            add(ambito, d1, d2, 'reperibilita', [{'nome': norm(m.group(3))}],
                orario='Reperibilità diurna e notturna; domeniche e festività aperta 09:30-13:00',
                fonte=url(i), fine_inclusiva=True)
        elif 'reperibilità' in low_norm(line) or 'sempre aperta' in low_norm(line):
            note(ambito, line)
    report(i, 'cascia', len(OUT_TURN)-n0, [])

# ---------------------------------------------------------------------------
def parse_date_header(line, anno_base, periodo):
    """periodo: 'dic' (file di dicembre) oppure 'gen' (file di gennaio)."""
    low = low_norm(line)
    def anno_per(mese):
        if periodo == 'dic':
            return anno_base + 1 if mese == 1 else anno_base
        else:
            return anno_base - 1 if mese == 12 else anno_base
    m = re.match(rf"^dal\s+(\d{{1,2}})°?\s+al\s+(\d{{1,2}})\s+{MESI_PAT}\b", low)
    if m:
        d1, d2, mon = int(m.group(1)), int(m.group(2)), MESI[m.group(3)]
        return ('range', dt.date(anno_per(mon), mon, d1), dt.date(anno_per(mon), mon, d2), True)
    m = re.match(rf"^da\s+{GIORNI_PAT}?\s*(\d{{1,2}})?\s*{MESI_PAT}?\s*a\s+{GIORNI_PAT}?\s*(\d{{1,2}})\s+{MESI_PAT}", low)
    if m and m.group(3) and m.group(6):
        d1, mon1 = int(m.group(2)), MESI[m.group(3)]
        d2, mon2 = int(m.group(5)), MESI[m.group(6)]
        return ('range', dt.date(anno_per(mon1), mon1, d1), dt.date(anno_per(mon2), mon2, d2), True)
    m = re.match(rf"^da\s+{GIORNI_PAT}\s+(\d{{1,2}})\s+a\s+{GIORNI_PAT}\s+(\d{{1,2}})\s+{MESI_PAT}", low)
    if m:
        d1, d2, mon = int(m.group(2)), int(m.group(4)), MESI[m.group(5)]
        return ('range', dt.date(anno_per(mon), mon, d1), dt.date(anno_per(mon), mon, d2), False)
    if re.search(MESI_PAT, low) and re.search(GIORNI_PAT, low):
        # ogni data appartiene al mese che la SEGUE nell'header
        tokens = re.findall(rf"{GIORNI_PAT}'?\s+(\d{{1,2}})|{MESI_PAT}", low)
        pending = []
        date_list = []
        for wd_str, day, mon_str in tokens:
            if mon_str:
                mon = MESI[mon_str]
                for w, dy in pending:
                    try:
                        date_list.append((dt.date(anno_per(mon), mon, int(dy)), GIORNI.get(w)))
                    except ValueError:
                        pass
                pending = []
            elif wd_str:
                pending.append((wd_str, day))
        if date_list:
            return ('date', date_list)
    return None

def parse_distretto(i, ambito, anno_base, periodo):
    n0 = len(OUT_TURN); skipped = []
    ctx_date = None
    ctx_servizio = None
    for raw in txt(i).splitlines():
        line = norm(raw); low = low_norm(raw)
        if not line: continue
        if any(k in low for k in ('decisione amministrativa', 'regolamentazione dei turni',
                                  "scarica l'app", 'app: "turni', 'situato', 'situate nei',
                                  'situate nel', 'guardia medica', 'emergen')) or low.startswith('tel'):
            continue
        is_header_servizio = any(k in low for k in ('sono aperte', 'servizio', 'orario apertura',
                                                     'reperibilit'))
        farm = None if is_header_servizio else split_farmacia_riga(raw)
        if farm and ctx_date is not None:
            tipo, orario = ctx_servizio if ctx_servizio else ('festivo', '09:00-13:00 e 16:00-20:00')
            if ctx_date[0] == 'range':
                _, d1, d2, incl = ctx_date
                add(ambito, d1, d2, tipo, [farm], orario=orario, fonte=url(i), fine_inclusiva=incl)
            else:
                for d, wd in ctx_date[1]:
                    add(ambito, d, d, tipo, [farm], orario=orario, fonte=url(i),
                        fine_inclusiva=True, check_weekday=wd)
            continue
        parsed = parse_date_header(line, anno_base, periodo)
        if parsed:
            ctx_date = parsed
            ctx_servizio = None
            continue
        if 'reperibilit' in low:
            ctx_servizio = ('reperibilita', '13:00-16:00 e 20:00-09:00'); continue
        if 'servizio' in low and 'tutti i giorni' in low:
            # servizio esteso a tutto il mese del documento
            mese = 12 if periodo == 'dic' else 1
            inizio_mese = dt.date(anno_base, mese, 1)
            fine_mese = (dt.date(anno_base + (1 if mese == 12 else 0), (mese % 12) + 1, 1)
                         - dt.timedelta(days=1))
            ctx_date = ('range', inizio_mese, fine_mese, True)
        if 'servizio notturno' in low:
            ctx_servizio = ('notturno', '20:00-09:00')
            if ctx_date is None:
                mese = 12 if periodo == 'dic' else 1
                ctx_date = ('range', dt.date(anno_base,mese,1),
                            (dt.date(anno_base + (1 if mese==12 else 0), (mese % 12) + 1, 1)
                             - dt.timedelta(days=1)), True)
            continue
        if 'diurno continuato' in low:
            ctx_servizio = ('diurno_continuato', '13:00-16:00'); continue
        if 'servizio' in low and '13' in low and '16' in low and '20' in low and '24' in low:
            ctx_servizio = ('diurno_notturno', '13:00-16:00 e 20:00-24:00'); continue
        if 'servizio' in low and '13' in low and '16' in low:
            ctx_servizio = ('diurno_continuato', '13:00-16:00'); continue
        if 'sono aperte' in low or 'orario apertura' in low:
            ctx_servizio = ('festivo', '09:00-13:00 e 16:00-20:00'); continue
        if re.search(r'[A-Za-z]{4}', line):
            skipped.append(line)
    report(i, 'distretto', len(OUT_TURN)-n0, skipped[:12])

# ---------------------------------------------------------------------------
# PDF scannerizzati vettorizzati (famiglia "ALL. A 11/12-70"): OCR assistito.
# I PDF non hanno text layer: i dati vengono estratti con doppio canale
# (OCR integrale + OCR per blocco mensile) e validati con scripts/verifica_ocr.py;
# il CSV verificato viene committato in scripts/dati_ocr/ come dato di staging.

GUBBIO_VOCABOLARIO = ['LUCONI', 'CECCARELLI', 'PIEROTTI', 'COMUNALE GUBBIO', 'DEL CENTRO']
GUBBIO_ROTAZIONE = ['LUCONI', 'CECCARELLI', 'PIEROTTI', 'COMUNALE GUBBIO', 'DEL CENTRO']

def parse_gubbio_ocr():
    """File 22 (2026) e 23 (2027): turni delle farmacie urbane di Gubbio.

    Estrazione OCR assistita dai PDF vettorizzati (pagine ruotate di 90°,
    senza text layer), con verifica a canali indipendenti; metodologia e
    anomalie documentate in data/report.md e scripts/README.md.
    """
    from verifica_ocr import carica_csv, valida
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'gubbio.csv')
    righe = carica_csv(percorso)
    errori, rotture, avvisi = valida(
        righe, GUBBIO_VOCABOLARIO, festivi_locali=('05-16',),
        eccezioni_diurno=('2027-10-04',), rotazione=GUBBIO_ROTAZIONE)
    if errori:
        raise SystemExit('Validazione OCR Gubbio fallita:\n' + '\n'.join(errori))
    note('gubbio',
         'PDF scannerizzato vettorizzato senza text layer: dati estratti con OCR assistito '
         'a canali indipendenti e validati (calendario, festività incl. Sant\'Ubaldo 16/5, '
         'rotazione). Deviazioni dalla rotazione in coincidenza dei festivi confermate '
         'da almeno due letture indipendenti; il 4/10/2027 il PDF stampa un diurno '
         'in lunedì non festivo (COMUNALE GUBBIO), riportato come da fonte.')
    per_anno = {2026: 0, 2027: 0}
    for r in righe:
        i = 22 if r['data'].year == 2026 else 23
        per_anno[r['data'].year] += 1
        iso = r['data'].isoformat()
        if r['diurno']:
            add('gubbio', iso, iso, 'diurno',
                [{'nome': r['diurno']}], note='', fonte=url(i), fine_inclusiva=True)
        add('gubbio', iso, iso, 'notturno',
            [{'nome': r['notturno']}], note='', fonte=url(i), fine_inclusiva=True)
    report(22, 'gubbio_ocr', sum(1 for r in righe if r['data'].year == 2026), [])
    report(23, 'gubbio_ocr', sum(1 for r in righe if r['data'].year == 2027), [])
    print(f'  OCR Gubbio: {len(righe)} giorni, rotture rotazione confermate: {len(rotture)}, '
          f'avvisi: {len(avvisi)}')

UMBERTIDE_VOCABOLARIO = ['COMUNALE 1', 'COMUNALE 2', 'BURELLI']
UMBERTIDE_ROTAZIONE = ['COMUNALE 2', 'BURELLI', 'COMUNALE 1']

def parse_umbertide_ocr():
    """File 85 (2026) e 86 (2027): turni quotidiani di Umbertide."""
    from verifica_ocr import carica_csv, valida
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'umbertide.csv')
    righe = carica_csv(percorso)
    errori, rotture, avvisi = valida(
        righe, UMBERTIDE_VOCABOLARIO, festivi_locali=('09-08',),
        rotazione=UMBERTIDE_ROTAZIONE, diurno_quotidiano=True,
        rotazione_settimanale=True)
    if errori:
        raise SystemExit('Validazione OCR Umbertide fallita:\n' + '\n'.join(errori))
    note('umbertide',
         'PDF scannerizzato vettorizzato senza text layer: 730 giorni con diurno e notturno '
         'quotidiani coincidenti, estratti con OCR assistito a canali indipendenti. 708 giorni '
         'concordanti tra OCR integrale e blocchi mensili; i conflitti dell\'11/01/2026, '
         '03/03/2026 e 01/11/2026 e le 19 code di dicembre lette da un solo canale sono stati '
         'confermati con OCR del blocco e zoom 3x. Rotazione settimanale lunedì-domenica '
         'COMUNALE 2 → BURELLI → COMUNALE 1: 16 deviazioni, tutte in festività (incluse '
         'Pasquetta, Ognissanti e Madonna della Reggia 08/09) e confermate da almeno due '
         'letture. L\'08/12/2027 il NOTTURNO stampa "COMUNALE1" senza spazio: normalizzazione '
         'tipografica a "COMUNALE 1", senza cambiare farmacia.')
    for r in righe:
        i = 85 if r['data'].year == 2026 else 86
        iso = r['data'].isoformat()
        add('umbertide', iso, iso, 'diurno',
            [{'nome': r['diurno']}], note='', fonte=url(i), fine_inclusiva=True)
        add('umbertide', iso, iso, 'notturno',
            [{'nome': r['notturno']}], note='', fonte=url(i), fine_inclusiva=True)
    report(85, 'umbertide_ocr', sum(2 for r in righe if r['data'].year == 2026), [])
    report(86, 'umbertide_ocr', sum(2 for r in righe if r['data'].year == 2027), [])
    print(f'  OCR Umbertide: {len(righe)} giorni, {2 * len(righe)} record, '
          f'rotture rotazione confermate: {len(rotture)}, avvisi: {len(avvisi)}')

FASCIA_APPENNINICA_VOCABOLARIO = ['RENZI', 'DI SIGILLO', 'CLEMENTI', 'DEL SAGITTARIO']

def parse_fascia_appenninica_ocr():
    """File 14 (2026) e 15 (2027): turni della Fascia Appenninica.

    Costacciaro · Fossato di Vico · Scheggia e Pascelupo · Sigillo.
    Diurno e notturno quotidiani: coincidono in 723 giorni su 730; nei 7
    giorni di vigilia di festività (Epifania, 1° maggio, 2 giugno, Natale,
    Capodanno) il PDF assegna diurno e notturno a farmacie diverse.
    La rotazione notturna è settimanale (ven→gio) ma non ciclica: l'ordine
    delle farmacie varia di settimana in settimana nel documento sorgente,
    quindi non si impone alcun ciclo in validazione.
    """
    from verifica_ocr import carica_csv, valida
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'fascia-appenninica.csv')
    righe = carica_csv(percorso)
    errori, rotture, avvisi = valida(
        righe, FASCIA_APPENNINICA_VOCABOLARIO, diurno_quotidiano=True)
    if errori:
        raise SystemExit('Validazione OCR Fascia Appenninica fallita:\n' + '\n'.join(errori))
    note('fascia-appenninica',
         'PDF scannerizzato vettorizzato senza text layer: 730 giorni con diurno e notturno '
         'quotidiani, estratti con OCR assistito a canali indipendenti. 1.458 celle su 1.460 '
         'concordanti tra OCR integrale e blocchi mensili; il conflitto del 05/01/2026 '
         '(notturno CLEMENTI) è confermato da OCR del blocco e zoom 3x. La riga "31 novembre" '
         'letta dall\'OCR integrale 2027 è un artefatto: il blocco di novembre termina al '
         'giorno 30, confermato da OCR del blocco e zoom 3x. Diurno e notturno coincidono in '
         '723 giorni su 730; nei 7 giorni di vigilia di festività (05/01/2026, 30/04/2026, '
         '01/06/2026, 24/12/2026, 31/12/2026, 05/01/2027, 01/06/2027) il PDF assegna diurno '
         'e notturno a farmacie diverse, riportato come da fonte. Rotazione notturna '
         'settimanale (ven→gio) non ciclica: l\'ordine delle farmacie varia nel documento '
         'sorgente, nessuna interpolazione applicata. Nomi normalizzati al vocabolario chiuso: '
         '"DI SEGULO"→DI SIGILLO, "CLENENTI"→CLEMENTI (refusi OCR, non del PDF).')
    for r in righe:
        i = 14 if r['data'].year == 2026 else 15
        iso = r['data'].isoformat()
        add('fascia-appenninica', iso, iso, 'diurno',
            [{'nome': r['diurno']}], note='', fonte=url(i), fine_inclusiva=True)
        add('fascia-appenninica', iso, iso, 'notturno',
            [{'nome': r['notturno']}], note='', fonte=url(i), fine_inclusiva=True)
    report(14, 'fascia_appenninica_ocr', sum(2 for r in righe if r['data'].year == 2026), [])
    report(15, 'fascia_appenninica_ocr', sum(2 for r in righe if r['data'].year == 2027), [])
    print(f'  OCR Fascia Appenninica: {len(righe)} giorni, {2 * len(righe)} record, '
          f'rotture rotazione: {len(rotture)}, avvisi: {len(avvisi)}')

CITTA_DI_CASTELLO_URBANE_VOCABOLARIO = [
    'LA TINA', 'BOTTEGHI', 'DUCCI', 'FRANCESCHETTI', 'ORTALLI', 'TIFERNATI SRL N. 2']
CITTA_DI_CASTELLO_URBANE_ROTAZIONE = CITTA_DI_CASTELLO_URBANE_VOCABOLARIO

def parse_citta_di_castello_urbane_ocr():
    """File 8 (2026) e 11 (2027): farmacie urbane di Città di Castello.

    Notturno quotidiano e diurno nei weekend e nei festivi. La rotazione
    notturna giornaliera ha 28 deviazioni, tutte confermate dai due canali.
    """
    from verifica_ocr import carica_csv, valida
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'citta-di-castello-urbane.csv')
    righe = carica_csv(percorso)
    errori, rotture, avvisi = valida(
        righe, CITTA_DI_CASTELLO_URBANE_VOCABOLARIO, festivi_locali=('11-13',),
        eccezioni_diurno=('2026-11-30', '2027-10-04'),
        rotazione=CITTA_DI_CASTELLO_URBANE_ROTAZIONE, diurno_sabato=True)
    if errori:
        raise SystemExit('Validazione OCR Città di Castello urbane fallita:\n' + '\n'.join(errori))
    note('citta-di-castello-urbane',
         'PDF scannerizzato vettorizzato senza text layer: 730 giorni, 954 record '
         '(224 diurni + 730 notturni), estratti con OCR assistito a canali indipendenti. '
         'Tutte le 1.460 celle concordano tra OCR integrale e blocchi mensili dopo la '
         'normalizzazione al vocabolario chiuso. Il weekday del 13/01/2027 letto come VEN '
         'dall\'OCR integrale è MER, confermato da blocco mensile, calendario e zoom 3x. '
         'Diurno presente in tutti i sabati, domeniche e festivi; festività locale dei '
         'Santi Florido e Amanzio il 13/11. Il PDF stampa inoltre un diurno feriale il '
         '30/11/2026 (TIFERNATI SRL N. 2) e il 04/10/2027 (BOTTEGHI), senza indicarne la '
         'causale: valori riportati come da fonte. Rotazione giornaliera LA TINA → BOTTEGHI '
         '→ DUCCI → FRANCESCHETTI → ORTALLI → TIFERNATI SRL N. 2: 28 deviazioni confermate '
         'da entrambi i canali. Varianti OCR normalizzate: TRERNATI/TPERNATI → TIFERNATI, '
         'DUCOI → DUCCI, FRANCESCCHETTI → FRANCESCHETTI; spazio tipografico uniformato in '
         '"TIFERNATI SRL N. 2".')
    for r in righe:
        i = 8 if r['data'].year == 2026 else 11
        iso = r['data'].isoformat()
        if r['diurno']:
            add('citta-di-castello-urbane', iso, iso, 'diurno',
                [{'nome': r['diurno']}], note='', fonte=url(i), fine_inclusiva=True)
        add('citta-di-castello-urbane', iso, iso, 'notturno',
            [{'nome': r['notturno']}], note='', fonte=url(i), fine_inclusiva=True)
    report(8, 'citta_di_castello_urbane_ocr',
           sum(2 if r['diurno'] else 1 for r in righe if r['data'].year == 2026), [])
    report(11, 'citta_di_castello_urbane_ocr',
           sum(2 if r['diurno'] else 1 for r in righe if r['data'].year == 2027), [])
    print(f'  OCR Città di Castello urbane: {len(righe)} giorni, '
          f'{sum(2 if r["diurno"] else 1 for r in righe)} record, '
          f'rotture rotazione confermate: {len(rotture)}, avvisi: {len(avvisi)}')

CITTA_DI_CASTELLO_NORD_VOCABOLARIO = [
    'TIFERNATI SRL N.1', 'ROSATI', 'EREDI CRISTINI SNC', 'EREDI POLVERINI']
CITTA_DI_CASTELLO_NORD_ROTAZIONE = CITTA_DI_CASTELLO_NORD_VOCABOLARIO

def parse_citta_di_castello_nord_ocr():
    """File 10 (2026) e 13 (2027): farmacie della zona nord.

    Il PDF contiene solo il DIURNO quotidiano: nessun notturno viene inventato.
    La rotazione settimanale ha 16 deviazioni confermate da almeno due canali.
    """
    from verifica_ocr import carica_csv, valida
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'citta-di-castello-nord.csv')
    righe = carica_csv(percorso)
    errori, rotture, avvisi = valida(
        righe, CITTA_DI_CASTELLO_NORD_VOCABOLARIO,
        rotazione=CITTA_DI_CASTELLO_NORD_ROTAZIONE,
        rotazione_settimanale=True, solo_diurno=True)
    if errori:
        raise SystemExit('Validazione OCR Città di Castello zona nord fallita:\n' + '\n'.join(errori))
    note('citta-di-castello-nord',
         'PDF scannerizzato vettorizzato senza text layer: 730 giorni e 730 record '
         'diurni, senza notturni perché la colonna non esiste nel documento. 727 celle '
         'concordanti tra OCR integrale e blocchi mensili; i giorni 29-31/03/2027, '
         'mancanti nell\'OCR integrale, sono confermati da blocco mensile e zoom 3x. '
         'La riga "31 settembre 2026" letta dall\'OCR integrale è un artefatto: il '
         'blocco termina al giorno 30, confermato da OCR e zoom. Rotazione settimanale '
         'TIFERNATI SRL N.1 → ROSATI → EREDI CRISTINI SNC → EREDI POLVERINI, con 16 '
         'deviazioni confermate da almeno due canali. Nel 2027 il PDF stampa la forma '
         'breve "EREDI CRISTINI", uniformata alla ragione sociale "EREDI CRISTINI SNC" '
         'già stampata nel 2026 e verificata sul web; varianti OCR TIFERNAITI→TIFERNATI '
         'e ROSAITI→ROSATI documentate.')
    for r in righe:
        i = 10 if r['data'].year == 2026 else 13
        iso = r['data'].isoformat()
        add('citta-di-castello-nord', iso, iso, 'diurno',
            [{'nome': r['diurno']}], note='', fonte=url(i), fine_inclusiva=True)
    report(10, 'citta_di_castello_nord_ocr',
           sum(1 for r in righe if r['data'].year == 2026), [])
    report(13, 'citta_di_castello_nord_ocr',
           sum(1 for r in righe if r['data'].year == 2027), [])
    print(f'  OCR Città di Castello zona nord: {len(righe)} giorni, '
          f'{len(righe)} record diurni, rotture rotazione confermate: {len(rotture)}, '
          f'avvisi: {len(avvisi)}')

CITTA_DI_CASTELLO_SUD_VOCABOLARIO = [
    'BONDI', 'CIMA', 'PASCUCCI', 'TIFERNATI SRL N.3']
CITTA_DI_CASTELLO_SUD_ROTAZIONI = (
    (dt.date(2026, 1, 1), dt.date(2026, 5, 31),
     ('BONDI', 'CIMA', 'PASCUCCI', 'TIFERNATI SRL N.3')),
    (dt.date(2026, 6, 1), dt.date(2026, 12, 31),
     ('BONDI', 'CIMA', 'TIFERNATI SRL N.3', 'PASCUCCI')),
    (dt.date(2027, 1, 1), dt.date(2027, 12, 31),
     ('BONDI', 'TIFERNATI SRL N.3', 'CIMA', 'PASCUCCI')),
)

def parse_citta_di_castello_sud_ocr():
    """File 9 (2026) e 12 (2027): farmacie della zona sud, solo diurno."""
    from verifica_ocr import carica_csv, valida
    percorso = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'dati_ocr', 'citta-di-castello-sud.csv')
    righe = carica_csv(percorso)
    errori, _, avvisi = valida(
        righe, CITTA_DI_CASTELLO_SUD_VOCABOLARIO, solo_diurno=True)
    rotture = []
    for inizio, fine, rotazione in CITTA_DI_CASTELLO_SUD_ROTAZIONI:
        segmento = [r for r in righe if inizio <= r['data'] <= fine]
        errori_segmento, rotture_segmento, avvisi_segmento = valida(
            segmento, CITTA_DI_CASTELLO_SUD_VOCABOLARIO, rotazione=rotazione,
            rotazione_settimanale=True, solo_diurno=True)
        errori.extend(errori_segmento)
        rotture.extend(rotture_segmento)
        avvisi.extend(avvisi_segmento)
    if errori:
        raise SystemExit('Validazione OCR Città di Castello zona sud fallita:\n' + '\n'.join(errori))
    note('citta-di-castello-sud',
         'PDF scannerizzato vettorizzato senza text layer: 730 giorni e 730 record '
         'diurni, senza notturni perché la colonna non esiste nel documento. Tutte le '
         '730 celle DIURNO e tutti i weekday concordano tra OCR integrale e blocchi '
         'mensili dopo la normalizzazione al vocabolario chiuso, e i weekday corrispondono '
         'al calendario. La rotazione settimanale cambia nel documento: dal 01/01 al '
         '31/05/2026 BONDI → CIMA → PASCUCCI → TIFERNATI SRL N.3; dal 01/06/2026 '
         'BONDI → CIMA → TIFERNATI SRL N.3 → PASCUCCI; nel 2027 BONDI → TIFERNATI '
         'SRL N.3 → CIMA → PASCUCCI. Dieci deviazioni confermate da entrambi i canali: '
         '26/12/2026; 29/03, 05/04, 12/04, 19/04, 26/04, 09/08, 16/08, 23/08 e 25/12/2027. '
         'Nel 2027 le forme stampate FARMACIA BONDI, FARMACIE TIFERNATI 3, FARMACIA CIMA '
         'e FARMACIA PASCUCCI sono uniformate al vocabolario; SONDI, TIPERNATI e PASCUCO '
         'sono varianti OCR corrette solo dopo zoom del vocabolario. Nessun valore interpolato.')
    for r in righe:
        i = 9 if r['data'].year == 2026 else 12
        iso = r['data'].isoformat()
        add('citta-di-castello-sud', iso, iso, 'diurno',
            [{'nome': r['diurno']}], note='', fonte=url(i), fine_inclusiva=True)
    report(9, 'citta_di_castello_sud_ocr',
           sum(1 for r in righe if r['data'].year == 2026), [])
    report(12, 'citta_di_castello_sud_ocr',
           sum(1 for r in righe if r['data'].year == 2027), [])
    print(f'  OCR Città di Castello zona sud: {len(righe)} giorni, '
          f'{len(righe)} record diurni, rotture rotazione confermate: {len(rotture)}, '
          f'avvisi: {len(avvisi)}')

# ---------------------------------------------------------------------------
def main():
    for i, amb in [(2,'bevagna'),(3,'bevagna'),(26,'montefalco'),(27,'montefalco'),
                   (49,'spello'),(50,'spello'),(83,'trevi'),(84,'trevi')]:
        parse_festivo_annuale(i, amb, '09:00-13:00')
    for i, amb in [(28,'norcia'),(29,'norcia'),(30,'nocera-valtopina'),(31,'nocera-valtopina')]:
        parse_settimanale(i, amb)
    parse_mensile_giornaliero(16, 'foligno', 12, 2026, notturno=True)
    parse_mensile_giornaliero(17, 'foligno', 1, 2027, notturno=True)
    parse_mensile_giornaliero(51, 'spoleto', 12, 2026, notturno=False)
    parse_mensile_giornaliero(52, 'spoleto', 1, 2027, notturno=False)
    parse_griglia(20, 'gualdo-tadino', 2026,
        [['gennaio','febbraio','marzo','aprile','maggio','giugno'],
         ['luglio','agosto','settembre','ottobre','novembre','dicembre']], 'diurno_notturno')
    parse_gualdo_tadino_2027_ocr()
    parse_griglia(6, 'cerreto-scheggino-sellano', 2026,
        [['luglio','agosto','settembre','ottobre','novembre','dicembre']], 'localita')
    parse_griglia(7, 'cerreto-scheggino-sellano', 2027,
        [['gennaio','febbraio','marzo','aprile','maggio','giugno'],
         ['luglio','agosto','settembre','ottobre','novembre','dicembre']], 'localita')
    parse_san_terenziano_settimanale_ocr()
    parse_porano_settimanale_ocr()
    parse_narni_settimanale_ocr()
    parse_amelia_settimanale_ocr()
    parse_acquasparta_settimanale_ocr()
    parse_arrone_settimanale_ocr()
    parse_baschi_settimanale_ocr()
    parse_alviano_settimanale_ocr()
    parse_fabro_settimanale_ocr()
    parse_collescipoli_notturno_ocr()
    parse_calvi_reperibilita_ocr()
    parse_allerona_settimanale_ocr()
    parse_cascia(4, 'cascia-monteleone')
    parse_cascia(5, 'cascia-monteleone')
    parse_terni_urbane(53, 'terni')
    parse_terni_urbane(54, 'terni')
    parse_terni_rurale(55, 'orvieto', due_colonne=True)
    parse_terni_rurale(56, 'orvieto', due_colonne=True)
    for i, amb in [(76,'allerona-et-altri'),(78,'calvi-otricoli')]:
        parse_terni_rurale(i, amb)
    parse_distretto(0, 'assisi-et-altri', 2026, 'dic')
    parse_distretto(1, 'assisi-et-altri', 2027, 'gen')
    parse_distretto(24, 'media-valle-del-tevere', 2026, 'dic')
    parse_distretto(25, 'media-valle-del-tevere', 2027, 'gen')
    parse_distretto(81, 'trasimeno', 2026, 'dic')
    parse_distretto(82, 'trasimeno', 2027, 'gen')
    for k in range(32, 49):
        if k <= 36:
            parse_distretto(k, 'perugia-et-altri', 2026, 'dic')
        else:
            parse_distretto(k, 'perugia-et-altri', 2027, 'gen')
    parse_gubbio_ocr()
    parse_umbertide_ocr()
    parse_fascia_appenninica_ocr()
    parse_citta_di_castello_urbane_ocr()
    parse_citta_di_castello_nord_ocr()
    parse_citta_di_castello_sud_ocr()

    # deduplicazione: stesso ambito/periodo/tipo/orario/farmacie (nomi normalizzati)
    seen = set()
    deduped = []
    for t in OUT_TURN:
        key = (t['ambito'], t['inizio'], t['fine'], t['tipo'], t['orario'],
               tuple(sorted(re.sub(r'[^a-z0-9]', '', f['nome'].lower()) for f in t['farmacie'])))
        if key in seen:
            continue
        seen.add(key)
        deduped.append(t)
    print(f"Deduplicazione: {len(OUT_TURN)} -> {len(deduped)}")
    OUT_TURN.clear()
    OUT_TURN.extend(deduped)

    json.dump(OUT_TURN, open(f'{WORK}/turni_raw.json','w'), indent=1, ensure_ascii=False)
    json.dump(OUT_NOTE, open(f'{WORK}/note_raw.json','w'), indent=1, ensure_ascii=False)
    json.dump(REPORT, open(f'{WORK}/report_raw.json','w'), indent=1, ensure_ascii=False)
    json.dump(ERRORI, open(f'{WORK}/errori_raw.json','w'), indent=1, ensure_ascii=False)
    json.dump(CORREZIONI_APPLICATE, open(f'{WORK}/correzioni.json','w'), indent=1, ensure_ascii=False)
    print(f"Record totali: {len(OUT_TURN)}  |  Errori di validazione: {len(ERRORI)}")
    for r in REPORT:
        print(f"  file {r['file']:02d} [{r['parser']:22s}] record={r['record']:4d} saltate={len(r['righeSaltate'])}")

if __name__ == '__main__':
    main()
