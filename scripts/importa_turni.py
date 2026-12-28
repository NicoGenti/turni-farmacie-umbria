#!/usr/bin/env python3
"""Import amministrato dei turni annuali (issue #25, percorso CLI minimo).

Flusso: staging → preview del diff → conferma atomica → rigenerazione di
data/turni.json → commit e PR. Nessuna cancellazione automatica: un file
parziale non elimina record esistenti. Vedi PROJECT_PROFILE.md.

Uso:
    python3 scripts/importa_turni.py <comando> [opzioni]
"""
import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import os
import re
import sys
import tempfile
import uuid

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DATASET = os.path.join('data', 'turni.json')
STORICO = os.path.join('data', 'importi', 'storico.json')
STAGING_DIR = '.import_state'

HOST_FONTE = 'https://www.umbria.federfarma.it/'
MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_RECORD = 20000

# Allineato a TIPI in src/turni.js (verificato da test_tipi_allineati_al_sito).
TIPI_AMMESSI = (
    'festivo', 'diurno', 'settimanale', 'diurno_continuato',
    'diurno_notturno', 'reperibilita', 'notturno', 'supporto',
)

CAMPI_RECORD = ('id', 'tipo', 'inizio', 'fine', 'fineInclusiva',
                'orario', 'farmacie', 'note', 'fonte')
CAMPI_FARMACIA = ('nome', 'indirizzo', 'telefono', 'ruolo')

_NAMESPACE_ID = uuid.UUID('6f1d2b3a-4c5e-4f6a-8b7c-9d0e1f2a3b4c')
_RE_DATA = re.compile(r'^\d{4}-\d{2}-\d{2}$')


# ---------------------------------------------------------------------------
# Validazione e normalizzazione dei record canonici
# ---------------------------------------------------------------------------

def _data_valida(iso):
    if not isinstance(iso, str) or not _RE_DATA.match(iso):
        return False
    try:
        dt.date.fromisoformat(iso)
    except ValueError:
        return False
    return True


def fonte_valida(fonte):
    """Fonte vuota (file locale) oppure URL sull'host ufficiale Federfarma."""
    if fonte == '':
        return True
    return (isinstance(fonte, str) and fonte.startswith(HOST_FONTE)
            and '@' not in fonte and '\\' not in fonte)


def _uuid_valido(valore):
    if not isinstance(valore, str):
        return False
    try:
        uuid.UUID(valore)
    except (ValueError, AttributeError, TypeError):
        return False
    return True


def normalizza_farmacia(voce, errori, contesto):
    if not isinstance(voce, dict):
        errori.append(f'{contesto}: farmacia non è un oggetto')
        return None
    for campo in voce:
        if campo not in CAMPI_FARMACIA:
            errori.append(f"{contesto}: campo farmacia sconosciuto '{campo}'")
    nome = voce.get('nome')
    if not isinstance(nome, str) or not nome.strip():
        errori.append(f'{contesto}: farmacia senza nome')
        return None
    fuori = {'nome': nome.strip()}
    for campo in ('indirizzo', 'telefono', 'ruolo'):
        valore = voce.get(campo)
        if valore is None:
            continue
        if not isinstance(valore, str):
            errori.append(f'{contesto}: {campo} deve essere una stringa')
            continue
        if valore.strip():
            fuori[campo] = valore.strip()
    return fuori


def normalizza_record(voce, errori, contesto):
    """Valida e normalizza un record canonico; restituisce None se invalido."""
    if not isinstance(voce, dict):
        errori.append(f'{contesto}: record non è un oggetto')
        return None
    for campo in voce:
        if campo not in CAMPI_RECORD:
            errori.append(f"{contesto}: campo sconosciuto '{campo}'")
    ok = True

    _id = voce.get('id')
    if _id is not None:
        if not _uuid_valido(_id):
            errori.append(f'{contesto}: id non è un UUID valido: {_id!r}')
            ok = False
        else:
            _id = str(uuid.UUID(_id))

    tipo = voce.get('tipo')
    if tipo not in TIPI_AMMESSI:
        errori.append(f"{contesto}: tipo non ammesso: {tipo!r} "
                      f"(ammessi: {', '.join(TIPI_AMMESSI)})")
        ok = False

    inizio, fine = voce.get('inizio'), voce.get('fine')
    if not _data_valida(inizio):
        errori.append(f'{contesto}: inizio non è una data ISO valida: {inizio!r}')
        ok = False
    if not _data_valida(fine):
        errori.append(f'{contesto}: fine non è una data ISO valida: {fine!r}')
        ok = False
    if ok and inizio > fine:
        errori.append(f'{contesto}: range invertito: inizio {inizio} > fine {fine}')
        ok = False

    fine_inclusiva = voce.get('fineInclusiva', False)
    if not isinstance(fine_inclusiva, bool):
        errori.append(f'{contesto}: fineInclusiva deve essere booleano')
        ok = False

    farmacie_voci = voce.get('farmacie')
    farmacie = []
    if not isinstance(farmacie_voci, list) or not farmacie_voci:
        errori.append(f'{contesto}: farmacie deve essere una lista non vuota')
        ok = False
    else:
        for i, fvoce in enumerate(farmacie_voci):
            f = normalizza_farmacia(fvoce, errori, f'{contesto} farmacia {i + 1}')
            if f is None:
                ok = False
            else:
                farmacie.append(f)

    testo = {}
    for campo in ('orario', 'note', 'fonte'):
        valore = voce.get(campo, '')
        if valore is None:
            valore = ''
        if not isinstance(valore, str):
            errori.append(f'{contesto}: {campo} deve essere una stringa')
            ok = False
            valore = ''
        testo[campo] = valore.strip()
    if not fonte_valida(testo['fonte']):
        errori.append(f"{contesto}: fonte non ammessa (solo host ufficiale "
                      f"{HOST_FONTE} o vuota): {testo['fonte']!r}")
        ok = False

    if not ok:
        return None
    return {
        'id': _id,
        'tipo': tipo,
        'inizio': inizio,
        'fine': fine,
        'fineInclusiva': fine_inclusiva,
        'orario': testo['orario'],
        'farmacie': farmacie,
        'note': testo['note'],
        'fonte': testo['fonte'],
    }


def parse_documento_json(testo, max_record=MAX_RECORD):
    """Parsing del formato canonico JSON. Restituisce (record, errori, meta).

    meta['fatale'] è True per errori a livello documento (JSON non valido,
    'turni' mancante, limiti superati): in quel caso nessun record è utilisabile.
    Gli errori di singolo record sono in errori e non sono fatali.
    """
    errori = []
    try:
        doc = json.loads(testo)
    except json.JSONDecodeError as exc:
        return [], [f'JSON non valido: {exc}'], {'fatale': True}
    if not isinstance(doc, dict):
        return [], ['il documento JSON deve essere un oggetto'], {'fatale': True}
    meta = {}
    ambito = doc.get('ambito')
    if ambito is not None:
        if not isinstance(ambito, str) or not ambito.strip():
            errori.append('ambito del documento non valido')
        else:
            meta['ambito'] = ambito.strip()
    anno = doc.get('anno')
    if anno is not None:
        if not isinstance(anno, int) or isinstance(anno, bool) or not (2000 <= anno <= 2100):
            errori.append(f'anno del documento non valido: {anno!r}')
        else:
            meta['anno'] = anno
    turni = doc.get('turni')
    if not isinstance(turni, list):
        errori.append("'turni' manca o non è una lista")
        return [], errori, {**meta, 'fatale': True}
    if len(turni) > max_record:
        errori.append(f'limite di {max_record} record per import superato '
                      f'({len(turni)} presenti)')
        return [], errori, {**meta, 'fatale': True}
    record = []
    for i, voce in enumerate(turni):
        r = normalizza_record(voce, errori, f'riga {i + 1}')
        if r is not None:
            record.append(r)
    return record, errori, meta


# ---------------------------------------------------------------------------
# Formato canonico CSV: una riga per farmacia, raggruppate per id_turno
# ---------------------------------------------------------------------------

COLONNE_CSV = ('id_turno', 'ordine_farmacia', 'tipo', 'inizio', 'fine',
               'fine_inclusiva', 'orario', 'nome', 'indirizzo', 'telefono',
               'ruolo', 'note', 'fonte')


def _booleano_csv(valore, errori, contesto):
    v = (valore or '').strip().lower()
    if v in ('', 'false', '0'):
        return False
    if v in ('true', '1'):
        return True
    errori.append(f"{contesto}: fine_inclusiva non valida: {valore!r}")
    return None


def parse_documento_csv(testo, max_record=MAX_RECORD):
    """Parsing del formato canonico CSV. Restituisce (record, errori, meta).

    meta['fatale'] è True per errori a livello documento (intestazione non
    valida, limiti superati); gli errori di singolo gruppo/riga non lo sono.
    """
    errori = []
    meta = {}
    try:
        reader = csv.DictReader(io.StringIO(testo))
        righe = list(reader)
    except csv.Error as exc:
        return [], [f'CSV non valido: {exc}'], {'fatale': True}
    if reader.fieldnames is None:
        return [], ['CSV senza intestazione'], {'fatale': True}
    manque = [c for c in COLONNE_CSV if c not in reader.fieldnames]
    if manque:
        errori.append(f"colonne mancanti: {', '.join(manque)}")
    sconosciute = [c for c in reader.fieldnames if c and c not in COLONNE_CSV]
    if sconosciute:
        errori.append(f"colonne sconosciute: {', '.join(sconosciute)}")
    if errori:
        return [], errori, {'fatale': True}

    gruppi = {}
    ordine_gruppi = []
    for n, riga in enumerate(righe, start=2):  # riga 1 = intestazione
        contesto = f'riga {n}'
        id_turno = (riga.get('id_turno') or '').strip()
        if not id_turno:
            errori.append(f'{contesto}: id_turno obbligatorio')
            continue
        ordine = (riga.get('ordine_farmacia') or '').strip()
        if not ordine.isdigit():
            errori.append(f'{contesto}: ordine_farmacia deve essere un intero')
            continue
        if id_turno not in gruppi:
            gruppi[id_turno] = {'righe': [], 'ordini': set()}
            ordine_gruppi.append(id_turno)
        g = gruppi[id_turno]
        if int(ordine) in g['ordini']:
            errori.append(f'{contesto}: ordine_farmacia {ordine} duplicato '
                          f"per id_turno '{id_turno}'")
            continue
        g['ordini'].add(int(ordine))
        g['righe'].append((int(ordine), riga, contesto))

    if len(ordine_gruppi) > max_record:
        errori.append(f'limite di {max_record} record per import superato '
                      f'({len(ordine_gruppi)} presenti)')
        return [], errori, {'fatale': True}

    record = []
    for id_turno in ordine_gruppi:
        g = gruppi[id_turno]
        contesto = f"id_turno '{id_turno}'"
        g['righe'].sort(key=lambda x: x[0])
        prima = g['righe'][0][1]
        coerente = True
        for _ord, riga, ctx in g['righe'][1:]:
            for campo in ('tipo', 'inizio', 'fine', 'fine_inclusiva',
                          'orario', 'note', 'fonte'):
                if (riga.get(campo) or '').strip() != (prima.get(campo) or '').strip():
                    errori.append(f'{ctx}: campo {campo} incoerente con le altre '
                                  f'righe di {contesto}')
                    coerente = False
        if not coerente:
            continue
        voci = []
        for _ord, riga, ctx in g['righe']:
            voci.append({
                'nome': (riga.get('nome') or '').strip(),
                'indirizzo': (riga.get('indirizzo') or '').strip(),
                'telefono': (riga.get('telefono') or '').strip(),
                'ruolo': (riga.get('ruolo') or '').strip(),
            })
        fine_incl = _booleano_csv(prima.get('fine_inclusiva'), errori, contesto)
        if fine_incl is None:
            continue
        voce = {
            'tipo': (prima.get('tipo') or '').strip(),
            'inizio': (prima.get('inizio') or '').strip(),
            'fine': (prima.get('fine') or '').strip(),
            'fineInclusiva': fine_incl,
            'orario': (prima.get('orario') or '').strip(),
            'farmacie': voci,
            'note': (prima.get('note') or '').strip(),
            'fonte': (prima.get('fonte') or '').strip(),
        }
        if _uuid_valido(id_turno):
            voce['id'] = str(uuid.UUID(id_turno))
        r = normalizza_record(voce, errori, contesto)
        if r is not None:
            record.append(r)
    return record, errori, meta


# ---------------------------------------------------------------------------
# Identità: chiave naturale (solo per proposal in preview) e ID persistenti
# ---------------------------------------------------------------------------

def chiave_naturale(record):
    """Chiave naturale: NON è univoca nel dataset, serve solo a proporre
    corrispondenze in preview per i file privi di ID."""
    return (
        record['tipo'], record['inizio'], record['fine'],
        bool(record.get('fineInclusiva')),
        tuple(f['nome'].strip().upper() for f in record['farmacie']),
    )


def contenuto_record(record):
    """Campi confrontabili per il diff (esclusi id e annoRiferimento)."""
    return {k: record[k] for k in ('tipo', 'inizio', 'fine', 'fineInclusiva',
                                   'orario', 'farmacie', 'note', 'fonte')}


def _nuovo_id_deterministico(ambito, record, indice_duplicato):
    nomi = ','.join(f['nome'].strip().upper() for f in record['farmacie'])
    nome = (f"{ambito}|{record['tipo']}|{record['inizio']}|{record['fine']}|"
            f"{bool(record.get('fineInclusiva'))}|{nomi}|{indice_duplicato}")
    return str(uuid.uuid5(_NAMESPACE_ID, nome))


def migra_dataset(dataset):
    """Assegna id UUID persistenti e annoRiferimento ai record che ne sono privi.

    Deterministica: a parità di input produce gli stessi id. Record con la
    stessa chiave naturale ricevono id distinti (indice di duplicato in ordine
    di file): non vengono mai fusi. Idempotente su dataset già migrati.
    """
    out = dict(dataset)
    turni = []
    visti = {}
    for record in dataset['turni']:
        r = dict(record)
        ambito = r['ambito']
        # L'indice di duplicato conta tutti i record con la stessa chiave
        # naturale in ordine di file, anche quelli con id già assegnato:
        # mantiene la deterministica anche su dataset in stato misto.
        chiave = (ambito,) + chiave_naturale(r)
        indice = visti.get(chiave, 0)
        visti[chiave] = indice + 1
        if 'id' not in r or not r['id']:
            r['id'] = _nuovo_id_deterministico(ambito, r, indice)
        if 'annoRiferimento' not in r or r['annoRiferimento'] is None:
            r['annoRiferimento'] = int(r['inizio'][:4])
        turni.append(_ordina_campi_record(r))
    out['turni'] = turni
    return out


def _ordina_campi_record(r):
    """Ordine canonico: id, ambito, annoRiferimento, poi i campi originali."""
    ordinato = {}
    for campo in ('id', 'ambito', 'annoRiferimento'):
        if campo in r:
            ordinato[campo] = r[campo]
    for campo, valore in r.items():
        if campo not in ordinato:
            ordinato[campo] = valore
    return ordinato


# ---------------------------------------------------------------------------
# Preview: corrispondenza, diff e controllo di esistenza
# ---------------------------------------------------------------------------

def calcola_preview(dataset, record, ambito, anno):
    """Confronta i record in ingresso con il dataset senza scrivere nulla.

    Restituisce una lista di azioni: aggiunto / modificato / invariato / errore.
    Match per ID persistente; in assenza, per chiave naturale (solo proposta:
    se ambigua viene segnalato errore e richiesto l'ID esplicito).
    """
    esistenti_ambito = [t for t in dataset['turni'] if t['ambito'] == ambito]
    per_id = {t['id']: t for t in esistenti_ambito if t.get('id')}
    per_chiave = {}
    for t in esistenti_ambito:
        per_chiave.setdefault(chiave_naturale(t), []).append(t)
    id_altrove = {t['id']: t['ambito'] for t in dataset['turni']
                  if t.get('id') and t['ambito'] != ambito}

    azioni = []
    id_visti = {}
    chiavi_viste = {}
    for i, r in enumerate(record):
        riga = i + 1

        def errore(messaggio):
            azioni.append({'riga': riga, 'azione': 'errore', 'id': r.get('id'),
                           'prima': None, 'dopo': None, 'diff': [],
                           'messaggio': messaggio})

        if r['id']:
            if r['id'] in id_visti:
                errore(f"id '{r['id']}' presente due volte nel file "
                       f"(righe {id_visti[r['id']]} e {riga})")
                continue
            id_visti[r['id']] = riga
            if r['id'] in id_altrove:
                errore(f"id '{r['id']}' appartiene all'ambito "
                       f"'{id_altrove[r['id']]}', non a '{ambito}'")
                continue
            esistente = per_id.get(r['id'])
        else:
            chiave = chiave_naturale(r)
            if chiave in chiavi_viste:
                errore(f'riga duplicata nel file: stessa chiave naturale della '
                       f'riga {chiavi_viste[chiave]}; per mantenere record '
                       f'separati assegnare id diversi')
                continue
            chiavi_viste[chiave] = riga
            candidati = per_chiave.get(chiave, [])
            if len(candidati) > 1:
                errore(f'corrispondenza ambigua: {len(candidati)} record esistenti '
                       f'hanno la stessa chiave naturale; specificare il campo id '
                       f'(si veda il comando esporta)')
                continue
            esistente = candidati[0] if candidati else None

        ownership = ''
        anno_inizio = int(r['inizio'][:4])
        if anno_inizio != anno:
            ownership = (f" Attenzione: il range appartiene al {anno_inizio} "
                         f"(anno di inizio), non al {anno}.")

        if esistente is None:
            nuovo_id = r['id'] or str(uuid.uuid4())
            messaggio = (f"Nuovo record con id {nuovo_id}: riutilizzarlo nei "
                         f'prossimi file per aggiornarlo.') + ownership
            azioni.append({'riga': riga, 'azione': 'aggiunto', 'id': nuovo_id,
                           'prima': None, 'dopo': contenuto_record(r), 'diff': [],
                           'messaggio': messaggio})
            continue

        prima = contenuto_record(esistente)
        dopo = contenuto_record(r)
        diff = [k for k in prima if prima[k] != dopo[k]]
        if diff:
            azioni.append({'riga': riga, 'azione': 'modificato',
                           'id': esistente['id'], 'prima': prima, 'dopo': dopo,
                           'diff': diff,
                           'messaggio': f"Record {esistente['id']} aggiornato: "
                                        f"{', '.join(diff)}." + ownership})
        else:
            azioni.append({'riga': riga, 'azione': 'invariato',
                           'id': esistente['id'], 'prima': prima, 'dopo': dopo,
                           'diff': [],
                           'messaggio': f"Già presente con id {esistente['id']}: "
                                        f'nessuna modifica.' + ownership})
    return azioni


def conteggia_azioni(azioni):
    conteggi = {'aggiunti': 0, 'modificati': 0, 'invariati': 0, 'errori': 0}
    for a in azioni:
        conteggi[{'aggiunto': 'aggiunti', 'modificato': 'modificati',
                  'invariato': 'invariati', 'errore': 'errori'}[a['azione']]] += 1
    return conteggi


def controlla_esistenza(dataset, storico, ambito, anno):
    """Dati e import precedenti per la coppia (ambito, annoRiferimento)."""
    record_esistenti = sum(1 for t in dataset['turni']
                           if t['ambito'] == ambito
                           and t.get('annoRiferimento') == anno)
    importi = [i for i in storico.get('importi', [])
               if i.get('ambito') == ambito and i.get('anno') == anno]
    return {
        'recordEsistenti': record_esistenti,
        'recordNellAmbito': sum(1 for t in dataset['turni'] if t['ambito'] == ambito),
        'ultimoImport': importi[-1] if importi else None,
        'numeroImport': len(importi),
    }


def _ricalcola_record_strutturati(dataset, turni, ambito):
    """Copia gli ambiti ricalcolando recordStrutturati per l'ambito toccato."""
    ambiti = [dict(a) for a in dataset['ambiti']]
    for a in ambiti:
        if a['id'] == ambito:
            a['recordStrutturati'] = sum(1 for t in turni if t['ambito'] == ambito)
    return ambiti


def applica_azioni(dataset, azioni, ambito, anno):
    """Applica le azioni di preview al dataset in memoria (nessuna I/O).

    Nessuna cancellazione: i record assenti dal file restano intatti.
    """
    out = dict(dataset)
    turni = [dict(t) for t in dataset['turni']]
    indice = {t['id']: i for i, t in enumerate(turni) if t.get('id')}
    for a in azioni:
        if a['azione'] == 'aggiunto':
            nuovo = {'id': a['id'], 'ambito': ambito, 'annoRiferimento': anno}
            nuovo.update(a['dopo'])
            turni.append(_ordina_campi_record(nuovo))
            indice[a['id']] = len(turni) - 1
        elif a['azione'] == 'modificato':
            i = indice[a['id']]
            aggiornato = dict(turni[i])
            aggiornato.update(a['dopo'])
            turni[i] = _ordina_campi_record(aggiornato)
    out['turni'] = turni
    out['ambiti'] = _ricalcola_record_strutturati(dataset, turni, ambito)
    return out


def parse_file_percorso(percorso, max_record=MAX_RECORD):
    """Legge un file .json/.csv canonico.

    Restituisce (record, errori, meta, info); info['fatale'] indica errori a
    livello documento/file (nessun record utilisabile).
    """
    info = {'nome': os.path.basename(percorso), 'percorso': os.path.abspath(percorso)}
    try:
        with open(percorso, 'rb') as f:
            grezzo = f.read()
    except OSError as exc:
        info['fatale'] = True
        return [], [f'file non leggibile: {exc}'], {}, info
    info['sha256'] = hashlib.sha256(grezzo).hexdigest()
    info['bytes'] = len(grezzo)
    if len(grezzo) > MAX_FILE_BYTES:
        info['fatale'] = True
        return [], [f'limite di dimensione superato ({MAX_FILE_BYTES} byte)'], {}, info
    try:
        testo = grezzo.decode('utf-8')
    except UnicodeDecodeError as exc:
        info['fatale'] = True
        return [], [f'file non in UTF-8: {exc}'], {}, info
    if percorso.lower().endswith('.csv'):
        record, errori, meta = parse_documento_csv(testo, max_record)
    else:
        record, errori, meta = parse_documento_json(testo, max_record)
    info['fatale'] = bool(meta.get('fatale'))
    return record, errori, meta, info


# ---------------------------------------------------------------------------
# Validazione del dataset risultante
# ---------------------------------------------------------------------------

def valida_dataset(dataset):
    """Controlli di integrità sul dataset (risultato di un import/migrazione)."""
    errori = []
    ids_ambiti = {a['id'] for a in dataset.get('ambiti', [])}
    visti = {}
    for i, t in enumerate(dataset.get('turni', [])):
        ctx = f"turno {i + 1}"
        if t.get('ambito') not in ids_ambiti:
            errori.append(f"{ctx}: ambito sconosciuto {t.get('ambito')!r}")
        _id = t.get('id')
        if not _uuid_valido(_id):
            errori.append(f'{ctx}: id mancante o non UUID')
        elif _id in visti:
            errori.append(f"{ctx}: id {_id} duplicato (già in {visti[_id]})")
        else:
            visti[_id] = ctx
        if not _data_valida(t.get('inizio')) or not _data_valida(t.get('fine')):
            errori.append(f'{ctx}: date non valide')
        elif t['inizio'] > t['fine']:
            errori.append(f'{ctx}: range invertito')
        if not isinstance(t.get('fineInclusiva'), bool):
            errori.append(f'{ctx}: fineInclusiva non booleano')
        farmacie = t.get('farmacie')
        if not isinstance(farmacie, list) or not farmacie:
            errori.append(f'{ctx}: farmacie mancanti')
        else:
            for f in farmacie:
                if not isinstance(f, dict) or not str(f.get('nome', '')).strip():
                    errori.append(f'{ctx}: farmacia senza nome')
        if not fonte_valida(t.get('fonte') or ''):
            errori.append(f'{ctx}: fonte non ammessa')
        anno = t.get('annoRiferimento')
        if not isinstance(anno, int) or isinstance(anno, bool) or not (2000 <= anno <= 2100):
            errori.append(f'{ctx}: annoRiferimento non valido')
    return errori


# ---------------------------------------------------------------------------
# I/O atomico e accesso ai file del repository
# ---------------------------------------------------------------------------

class ErroreImport(Exception):
    """Errore atteso del flusso di import (messaggio mostrato all'utente)."""


def _percorsi(repo):
    return {
        'dataset': os.path.join(repo, DATASET),
        'storico': os.path.join(repo, STORICO),
        'staging': os.path.join(repo, STAGING_DIR),
    }


def _leggi_json(percorso, default=None):
    try:
        with open(percorso, encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return default
    except (OSError, json.JSONDecodeError) as exc:
        raise ErroreImport(f'file non leggibile: {percorso}: {exc}')


def _scrivi_json_atomico(percorso, dati):
    """Scrittura atomica: file temporaneo nella stessa directory + replace."""
    os.makedirs(os.path.dirname(percorso), exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(percorso), suffix='.tmp')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(dati, f, ensure_ascii=False, indent=1)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(tmp, 0o644)
        os.replace(tmp, percorso)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def _sha256_file(percorso):
    with open(percorso, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def _carica_dataset(repo):
    percorso = _percorsi(repo)['dataset']
    dataset = _leggi_json(percorso)
    if dataset is None:
        raise ErroreImport(f'dataset non trovato: {percorso}')
    return dataset, _sha256_file(percorso)


def _carica_storico(repo):
    return _leggi_json(_percorsi(repo)['storico'], default={'importi': []})


def _oggi_iso():
    return dt.datetime.now(dt.timezone.utc).date().isoformat()


def _ora_iso():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')


def _ambito_esiste(dataset, ambito):
    return any(a['id'] == ambito for a in dataset.get('ambiti', []))


def _corrisponde_comune(ambito, comune):
    """True se il comune corrisponde al nome o ai comuni della zona."""
    cercata = comune.lower()
    return (cercata in ambito['nome'].lower()
            or any(cercata in c.lower() for c in ambito.get('comuni', [])))


def _risolvi_ambito(dataset, args, meta_file):
    """Ambito efficace: flag CLI, altrimenti quello dichiarato nel file."""
    if args.ambito and meta_file.get('ambito') and args.ambito != meta_file['ambito']:
        raise ErroreImport(f"ambito del file ('{meta_file['ambito']}') diverso da "
                           f"--ambito ('{args.ambito}')")
    ambito = args.ambito or meta_file.get('ambito')
    if args.comune:
        candidati = [a for a in dataset['ambiti']
                     if _corrisponde_comune(a, args.comune)]
        if len(candidati) > 1:
            elenco = ', '.join(a['id'] for a in candidati)
            raise ErroreImport(f"comune '{args.comune}' ambiguo: più zone corrispondono "
                               f'({elenco}). Specificare --ambito.')
        if not candidati:
            raise ErroreImport(f"nessuna zona trovata per il comune '{args.comune}'")
        if ambito and ambito != candidati[0]['id']:
            raise ErroreImport(f"--ambito ('{ambito}') non corrisponde al comune "
                               f"'{args.comune}' ({candidati[0]['id']})")
        ambito = candidati[0]['id']
    if not ambito:
        raise ErroreImport('specificare --ambito (o --comune, o "ambito" nel file)')
    if not _ambito_esiste(dataset, ambito):
        raise ErroreImport(f"ambito sconosciuto: '{ambito}'")
    return ambito


def _risolvi_anno(args, meta_file):
    if args.anno and meta_file.get('anno') and args.anno != meta_file['anno']:
        raise ErroreImport(f"anno del file ({meta_file['anno']}) diverso da "
                           f"--anno ({args.anno})")
    anno = args.anno or meta_file.get('anno')
    if not anno:
        raise ErroreImport('specificare --anno (o "anno" nel file)')
    if not 2000 <= anno <= 2100:
        raise ErroreImport(f'anno fuori range (2000-2100): {anno}')
    return anno


# ---------------------------------------------------------------------------
# Template canonici
# ---------------------------------------------------------------------------

TEMPLATE_JSON = {
    'ambito': 'narni',
    'anno': 2026,
    'turni': [{
        'tipo': 'festivo',
        'inizio': '2026-01-06',
        'fine': '2026-01-07',
        'fineInclusiva': False,
        'orario': '08:30-08:30',
        'farmacie': [{
            'nome': 'PALLOTTA',
            'indirizzo': 'Via Roma 1',
            'telefono': '0744 123456',
            'ruolo': 'turno',
        }],
        'note': '',
        'fonte': 'https://www.umbria.federfarma.it/getattachment/NARNI.pdf.aspx',
    }],
}

TEMPLATE_CSV = (
    ','.join(COLONNE_CSV) + '\n'
    'T1,1,festivo,2026-01-06,2026-01-07,false,08:30-08:30,PALLOTTA,'
    'Via Roma 1,0744 123456,turno,,'
    'https://www.umbria.federfarma.it/getattachment/NARNI.pdf.aspx\n'
)

GUIDA_TEMPLATE = """\
Guida al formato canonico (issue #25):
- tipo: uno di {tipi}
- inizio/fine: date ISO AAAA-MM-GG, inizio <= fine
- fineInclusiva (JSON) / fine_inclusiva (CSV): true se il giorno di fine è incluso
- farmacie: almeno una, con nome obbligatorio; indirizzo, telefono e ruolo
  (es. "turno", "appoggio") opzionali; l'ordine dell'array/righe è preservato
- fonte: vuota per file locali (la provenienza resta in storico con importId,
  nome file e hash SHA-256); se presente solo host {host}, nessun URL inventato
- id (JSON) / id_turno (CSV): UUID persistente del record, riutilizzare quello
  proposto in preview negli aggiornamenti successivi; in CSV id_turno raggruppa
  le righe delle farmacie dello stesso turno e ordine_farmacia le ordina;
  id_turno diversi mantengono record separati anche con stesse date e tipo
- nessun record viene cancellato: un file parziale non elimina i turni esistenti
""".format(tipi=', '.join(TIPI_AMMESSI), host=HOST_FONTE)


def cmd_template(args, repo):
    if args.formato == 'csv':
        print(TEMPLATE_CSV, end='')
    else:
        print(json.dumps(TEMPLATE_JSON, ensure_ascii=False, indent=1))
    print(GUIDA_TEMPLATE, file=sys.stderr)
    return 0


# ---------------------------------------------------------------------------
# Comandi
# ---------------------------------------------------------------------------

def cmd_ambiti(args, repo):
    dataset, _ = _carica_dataset(repo)
    for a in dataset['ambiti']:
        if args.comune and not _corrisponde_comune(a, args.comune):
            continue
        comuni = ', '.join(a.get('comuni', []))
        print(f"{a['id']}\t{a['nome']}\t[{a['stato']}]\t{comuni}")
    return 0


def cmd_esistenza(args, repo):
    dataset, _ = _carica_dataset(repo)
    if not _ambito_esiste(dataset, args.ambito):
        raise ErroreImport(f"ambito sconosciuto: '{args.ambito}'")
    storico = _carica_storico(repo)
    info = controlla_esistenza(dataset, storico, args.ambito, args.anno)
    print(f"Record esistenti per ({args.ambito}, {args.anno}): {info['recordEsistenti']}")
    print(f"Record totali nell'ambito: {info['recordNellAmbito']}")
    print(f"Import precedenti per ({args.ambito}, {args.anno}): {info['numeroImport']}")
    ultimo = info['ultimoImport']
    if ultimo:
        print(f"Ultimo import: {ultimo['data']} da file '{ultimo['file']['nome']}' "
              f"(aggiunti {ultimo['conteggi']['aggiunti']}, "
              f"modificati {ultimo['conteggi']['modificati']})")
    return 0


def cmd_preview(args, repo):
    dataset, base_sha = _carica_dataset(repo)
    record, errori, meta_file, info_file = parse_file_percorso(args.file)
    if info_file.get('fatale'):
        for e in errori:
            print(f'Errore: {e}', file=sys.stderr)
        return 1
    ambito = _risolvi_ambito(dataset, args, meta_file)
    anno = _risolvi_anno(args, meta_file)
    storico = _carica_storico(repo)
    esistenza = controlla_esistenza(dataset, storico, ambito, anno)
    azioni = calcola_preview(dataset, record, ambito, anno)
    conteggi = conteggia_azioni(azioni)

    import_id = str(uuid.uuid4())
    staging = {
        'importId': import_id,
        'creatoIl': _ora_iso(),
        'stato': 'in_attesa',
        'ambito': ambito,
        'anno': anno,
        'file': info_file,
        'baseSha256': base_sha,
        'azioni': azioni,
        'erroriValidazione': errori,
        'conteggi': conteggi,
        'esistenza': esistenza,
    }
    percorso_staging = os.path.join(_percorsi(repo)['staging'],
                                    f'preview-{import_id}.json')
    _scrivi_json_atomico(percorso_staging, staging)

    print(f"File: {info_file['nome']} (sha256 {info_file.get('sha256', '')[:12]}…, "
          f"{info_file.get('bytes', 0)} byte)")
    print(f"Ambito: {ambito} · Anno di riferimento: {anno}")
    print(f"Record esistenti per ({ambito}, {anno}): {esistenza['recordEsistenti']}")
    if esistenza['ultimoImport']:
        u = esistenza['ultimoImport']
        print(f"Ultimo import: {u['data']} da '{u['file']['nome']}'")
    print('--- Anteprima delle modifiche (nessuna scrittura effettuata) ---')
    for a in azioni:
        if a['azione'] == 'invariato':
            continue
        print(f"[{a['azione'].upper()}] riga {a['riga']} id={a['id']}")
        if a['diff']:
            print(f"  campi modificati: {', '.join(a['diff'])}")
        if a['messaggio']:
            print(f"  {a['messaggio']}")
    for e in errori:
        print(f'[ERRORE] {e}')
    print('--- Riepilogo ---')
    print(f"aggiunti: {conteggi['aggiunti']}")
    print(f"modificati: {conteggi['modificati']}")
    print(f"invariati: {conteggi['invariati']}")
    print(f"errori: {conteggi['errori'] + len(errori)}")
    print(f'ID preview: {import_id}')
    if conteggi['errori'] or errori:
        print('Attenzione: la preview contiene errori; la conferma sarà bloccata '
              'finché non vengono corretti nel file.')
    else:
        print(f"Per confermare: python3 scripts/importa_turni.py conferma "
              f"--preview {import_id}")
    return 0


def _carica_staging(repo, import_id):
    if not re.fullmatch(r'[0-9a-fA-F-]{36}', import_id or ''):
        raise ErroreImport(f'ID preview non valido: {import_id!r}')
    percorso = os.path.join(_percorsi(repo)['staging'], f'preview-{import_id}.json')
    staging = _leggi_json(percorso)
    if staging is None:
        raise ErroreImport(f'preview non trovata: {import_id}')
    return staging, percorso


def cmd_conferma(args, repo):
    staging, percorso_staging = _carica_staging(repo, args.preview)
    if staging['stato'] == 'confermato':
        c = staging['conteggi']
        print(f"Import {staging['importId']} già confermato il "
              f"{staging.get('confermatoIl', '')}: aggiunti {c['aggiunti']}, "
              f"modificati {c['modificati']}, invariati {c['invariati']}. "
              f'Nessuna nuova scrittura (retry idempotente).')
        return 0
    if staging['stato'] != 'in_attesa':
        raise ErroreImport(f"stato preview non confermabile: {staging['stato']}")
    if staging['erroriValidazione'] or staging['conteggi']['errori']:
        raise ErroreImport('la preview contiene errori di validazione: correggere '
                           'il file ed eseguire una nuova preview')

    percorsi = _percorsi(repo)
    # Hash del file sorgente: deve essere quello della preview.
    file_info = staging['file']
    try:
        sha_attuale = _sha256_file(file_info['percorso'])
    except OSError:
        raise ErroreImport(f"file sorgente non più leggibile: {file_info['percorso']}")
    if sha_attuale != file_info.get('sha256'):
        raise ErroreImport('il file sorgente è stato modificato dal momento della '
                           'preview: eseguire una nuova preview')

    dataset, base_sha = _carica_dataset(repo)
    if base_sha != staging['baseSha256']:
        raise ErroreImport('data/turni.json è stato modificato dal momento della '
                           'preview (possibile import concorrente): eseguire una '
                           'nuova preview')

    try:
        risultato = applica_azioni(dataset, staging['azioni'],
                                   staging['ambito'], staging['anno'])
    except (KeyError, ValueError) as exc:
        raise ErroreImport(f'azioni di preview non applicabili: {exc}')
    risultato['meta'] = dict(risultato.get('meta', {}))
    risultato['meta']['generatoIl'] = _oggi_iso()
    errori = valida_dataset(risultato)
    if errori:
        raise ErroreImport('il dataset risultante non supera la validazione, '
                           'nessuna modifica scritta:\n' + '\n'.join(errori[:20]))

    storico = _carica_storico(repo)
    voce = {
        'id': staging['importId'],
        'data': _ora_iso(),
        'ambito': staging['ambito'],
        'anno': staging['anno'],
        'file': {'nome': file_info['nome'], 'sha256': file_info.get('sha256')},
        'baseSha256': staging['baseSha256'],
        'conteggi': staging['conteggi'],
        'azioni': [a for a in staging['azioni']
                   if a['azione'] in ('aggiunto', 'modificato')],
    }
    storico['importi'].append(voce)

    # Scritture atomiche: dataset, poi storico, poi stato della preview.
    _scrivi_json_atomico(percorsi['dataset'], risultato)
    voce['risultatoSha256'] = _sha256_file(percorsi['dataset'])
    _scrivi_json_atomico(percorsi['storico'], storico)
    staging['stato'] = 'confermato'
    staging['confermatoIl'] = voce['data']
    _scrivi_json_atomico(percorso_staging, staging)

    c = staging['conteggi']
    print(f"Import confermato: aggiunti {c['aggiunti']}, modificati {c['modificati']}, "
          f"invariati {c['invariati']}.")
    print('Dataset aggiornato in data/turni.json; storico in data/importi/storico.json.')
    print('Prossimi passi: verificare il diff, committare i due file e aprire una PR; '
          'il merge su main pubblica la nuova versione tramite il workflow Pages.')
    return 0


def cmd_esporta(args, repo):
    """Esporta i record di (ambito, annoRiferimento) in formato canonico JSON."""
    dataset, _ = _carica_dataset(repo)
    if not _ambito_esiste(dataset, args.ambito):
        raise ErroreImport(f"ambito sconosciuto: '{args.ambito}'")
    turni = []
    for t in dataset['turni']:
        if t['ambito'] != args.ambito or t.get('annoRiferimento') != args.anno:
            continue
        voce = {'id': t['id']}
        voce.update(contenuto_record(t))
        turni.append(voce)
    doc = {'ambito': args.ambito, 'anno': args.anno, 'turni': turni}
    testo = json.dumps(doc, ensure_ascii=False, indent=1) + '\n'
    if args.out:
        with open(args.out, 'w', encoding='utf-8') as f:
            f.write(testo)
        print(f'Esportati {len(turni)} record di ({args.ambito}, {args.anno}) '
              f'in {args.out}')
    else:
        print(testo, end='')
    return 0


def cmd_storico(args, repo):
    storico = _carica_storico(repo)
    importi = storico.get('importi', [])
    if args.dettaglio:
        voce = next((i for i in importi if i['id'] == args.dettaglio), None)
        if voce is None:
            raise ErroreImport(f'import non trovato: {args.dettaglio}')
        print(f"Import {voce['id']} del {voce['data']}")
        print(f"Ambito: {voce['ambito']} · Anno: {voce['anno']} · "
              f"File: {voce['file']['nome']} (sha256 {voce['file']['sha256'][:12]}…)")
        c = voce['conteggi']
        print(f"Aggiunti {c['aggiunti']}, modificati {c['modificati']}, "
              f"invariati {c['invariati']}, errori {c['errori']}")
        if voce.get('ripristinatoIl'):
            print(f"Ripristinato il {voce['ripristinatoIl']}")
        for a in voce.get('azioni', []):
            print(f"[{a['azione'].upper()}] riga {a['riga']} id={a['id']}")
            if a['diff']:
                print(f"  campi: {', '.join(a['diff'])}")
            if a['prima'] is not None:
                print(f"  prima: {json.dumps(a['prima'], ensure_ascii=False)}")
            if a['dopo'] is not None:
                print(f"  dopo:  {json.dumps(a['dopo'], ensure_ascii=False)}")
        return 0
    if not importi:
        print('Nessun import registrato.')
        return 0
    for i in importi:
        c = i['conteggi']
        stato = 'ripristinato' if i.get('ripristinatoIl') else 'applicato'
        print(f"{i['id']}  {i['data']}  {i['ambito']}  {i['anno']}  "
              f"{i['file']['nome']}  +{c['aggiunti']} ~{c['modificati']} "
              f"={c['invariati']}  [{stato}]")
    return 0


def cmd_ripristina(args, repo):
    """Ripristina lo stato precedente a un import, se i record sono invariati."""
    if not re.fullmatch(r'[0-9a-fA-F-]{36}', args.import_id or ''):
        raise ErroreImport(f'ID import non valido: {args.import_id!r}')
    percorsi = _percorsi(repo)
    storico = _carica_storico(repo)
    voce = next((i for i in storico.get('importi', []) if i['id'] == args.import_id),
                None)
    if voce is None:
        raise ErroreImport(f'import non trovato: {args.import_id}')
    if voce.get('ripristinatoIl'):
        raise ErroreImport(f"import già ripristinato il {voce['ripristinatoIl']}")

    dataset, _ = _carica_dataset(repo)
    turni = [dict(t) for t in dataset['turni']]
    indice = {t['id']: i for i, t in enumerate(turni) if t.get('id')}
    da_rimuovere = set()
    da_ripristinare = []
    for a in voce.get('azioni', []):
        i = indice.get(a['id'])
        if i is None:
            raise ErroreImport(f"record {a['id']} non più presente: ripristino "
                               f"annullato, nessuna modifica scritta")
        attuale = contenuto_record(turni[i])
        if attuale != a['dopo']:
            raise ErroreImport(f"record {a['id']} modificato dopo l'import: "
                               f"ripristino annullato, nessuna modifica scritta")
        if a['azione'] == 'aggiunto':
            da_rimuovere.add(i)
        elif a['azione'] == 'modificato':
            da_ripristinare.append((i, a['prima']))

    for i, prima in da_ripristinare:
        aggiornato = dict(turni[i])
        aggiornato.update(prima)
        turni[i] = _ordina_campi_record(aggiornato)
    turni = [t for i, t in enumerate(turni) if i not in da_rimuovere]
    risultato = dict(dataset)
    risultato['turni'] = turni
    risultato['ambiti'] = _ricalcola_record_strutturati(dataset, turni, voce['ambito'])
    risultato['meta'] = dict(risultato.get('meta', {}))
    risultato['meta']['generatoIl'] = _oggi_iso()
    errori = valida_dataset(risultato)
    if errori:
        raise ErroreImport('dataset risultante non valido, nessuna modifica scritta:\n'
                           + '\n'.join(errori[:20]))

    _scrivi_json_atomico(percorsi['dataset'], risultato)
    voce['ripristinatoIl'] = _ora_iso()
    _scrivi_json_atomico(percorsi['storico'], storico)
    print(f"Import {voce['id']} ripristinato: rimossi {len(da_rimuovere)} record "
          f"aggiunti, ripristinati {len(da_ripristinare)} record modificati.")
    return 0


def cmd_migrazione(args, repo):
    percorso = _percorsi(repo)['dataset']
    dataset = _leggi_json(percorso)
    if dataset is None:
        raise ErroreImport(f'dataset non trovato: {percorso}')
    migrato = migra_dataset(dataset)
    errori = valida_dataset(migrato)
    if errori:
        raise ErroreImport('dataset migrato non valido:\n' + '\n'.join(errori[:20]))
    if json.dumps(migrato, ensure_ascii=False, indent=1) == \
            json.dumps(dataset, ensure_ascii=False, indent=1):
        print('Dataset già migrato: nessun id/annoRiferimento mancante.')
        return 0
    _scrivi_json_atomico(percorso, migrato)
    mancanti_prima = sum(1 for t in dataset['turni'] if not t.get('id'))
    print(f'Migrazione completata: assegnati id persistenti e annoRiferimento '
          f'a {mancanti_prima} record ({len(migrato["turni"])} totali).')
    return 0


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def _parser():
    p = argparse.ArgumentParser(
        prog='importa_turni.py',
        description='Import amministrato dei turni annuali (issue #25, CLI).')
    sub = p.add_subparsers(dest='comando', required=True)

    t = sub.add_parser('template', help='stampa il template canonico JSON o CSV')
    t.add_argument('--formato', choices=('json', 'csv'), default='json')
    t.set_defaults(func=cmd_template)

    a = sub.add_parser('ambiti', help='elenca le zone, opzionalmente per comune')
    a.add_argument('--comune')
    a.set_defaults(func=cmd_ambiti)

    e = sub.add_parser('esistenza', help='controlla dati/import per ambito e anno')
    e.add_argument('--ambito', required=True)
    e.add_argument('--anno', type=int, required=True)
    e.set_defaults(func=cmd_esistenza)

    pr = sub.add_parser('preview', help='valida il file e mostra il diff senza scrivere')
    pr.add_argument('--file', required=True)
    pr.add_argument('--ambito')
    pr.add_argument('--comune')
    pr.add_argument('--anno', type=int)
    pr.set_defaults(func=cmd_preview)

    c = sub.add_parser('conferma', help='applica atomicamente una preview')
    c.add_argument('--preview', required=True, help='ID della preview')
    c.set_defaults(func=cmd_conferma)

    m = sub.add_parser('migrazione', help='assegna id e annoRiferimento ai record')
    m.set_defaults(func=cmd_migrazione)

    es = sub.add_parser('esporta', help='esporta i record di ambito/anno in JSON canonico')
    es.add_argument('--ambito', required=True)
    es.add_argument('--anno', type=int, required=True)
    es.add_argument('--out')
    es.set_defaults(func=cmd_esporta)

    s = sub.add_parser('storico', help='elenca gli import o mostra il diff di uno')
    s.add_argument('--dettaglio', help='ID dell\'import')
    s.set_defaults(func=cmd_storico)

    r = sub.add_parser('ripristina', help='annulla un import (se i record sono invariati)')
    r.add_argument('import_id')
    r.set_defaults(func=cmd_ripristina)
    return p


def main(argv=None, repo=REPO):
    args = _parser().parse_args(argv)
    try:
        return args.func(args, repo)
    except ErroreImport as exc:
        print(f'Errore: {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
