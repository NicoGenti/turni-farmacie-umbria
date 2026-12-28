#!/usr/bin/env python3
"""Validazione generale dei dati estratti con OCR assistito dai PDF scannerizzati.

Un dato OCR è pubblicabile solo se supera tutte le verifiche di questa libreria:
- nomi delle farmacie appartenenti a un vocabolario chiuso (niente trascrizioni libere);
- un turno notturno per ogni giorno del periodo, senza buchi, oppure il solo
  diurno quotidiano quando è attivo `solo_diurno`;
- turni diurni solo nei giorni festivi (domeniche e festività nazionali/locali),
  nei weekend quando è attivo `diurno_sabato`, oppure in ogni giorno quando è
  attivo `diurno_quotidiano`;
- coerenza con la rotazione ciclica giornaliera o settimanale dei turni: le deviazioni
  vengono segnalate e devono essere confermate da almeno due canali indipendenti.

Il file di staging (es. scripts/dati_ocr/gubbio.csv) ha formato:
    data,diurno,notturno
    2026-01-01,LUCONI,LUCONI
    2026-01-02,,CECCARELLI

Uso: python3 scripts/verifica_ocr.py scripts/dati_ocr/gubbio.csv \
        --vocabolario LUCONI CECCARELLI PIEROTTI "COMUNALE GUBBIO" "DEL CENTRO" \
        --festivi-locali 05-16
"""
import argparse
import csv
import datetime as dt
import sys
from collections import Counter

FESTIVI_FISSI = [(1, 1), (1, 6), (4, 25), (5, 1), (6, 2), (8, 15),
                 (11, 1), (12, 8), (12, 25), (12, 26)]


def pasqua(anno):
    """Domenica di Pasqua (algoritmo di Gauss/Meeus)."""
    a = anno % 19
    b, c = anno // 100, anno % 100
    d, e = b // 4, b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    mese = (h + l - 7 * m + 114) // 31
    giorno = (h + l - 7 * m + 114) % 31 + 1
    return dt.date(anno, mese, giorno)


def festivo(giorno, festivi_locali=()):
    """True se il giorno è domenica, festività nazionale, Pasqua/Pasquetta
    o una festività locale nel formato MM-DD."""
    if giorno.weekday() == 6:
        return True
    if (giorno.month, giorno.day) in FESTIVI_FISSI:
        return True
    if f'{giorno.month:02d}-{giorno.day:02d}' in festivi_locali:
        return True
    p = pasqua(giorno.year)
    return giorno in (p, p + dt.timedelta(days=1))


def carica_csv(percorso):
    """Carica il CSV di staging: lista di dict con data (date), diurno, notturno."""
    righe = []
    with open(percorso, newline='', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            righe.append({
                'data': dt.date.fromisoformat(r['data'].strip()),
                'diurno': r.get('diurno', '').strip(),
                'notturno': r.get('notturno', '').strip(),
            })
    righe.sort(key=lambda r: r['data'])
    return righe


def valida(righe, vocabolario, festivi_locali=(), eccezioni_diurno=(), rotazione=None,
           diurno_quotidiano=False, rotazione_settimanale=False, diurno_sabato=False,
           solo_diurno=False):
    """Valida le righe di staging. Ritorna (errori, rotture_ciclo, avvisi).

    errori: problemi bloccanti (il dato NON va pubblicato);
    rotture_ciclo: deviazioni dalla rotazione (se fornita), pubblicabili solo
        se confermate da almeno due canali di lettura indipendenti;
    avvisi: anomalie documentate sul PDF sorgente (es. diurno fuori festivo).

    Con rotazione_settimanale, la base è la farmacia dominante nella settimana
    lunedì-domenica: serve solo a segnalare deviazioni, non a modificare i dati.
    Una settimana con base ambigua produce un errore bloccante.
    Con solo_diurno il diurno è obbligatorio, il notturno deve essere assente
    e la rotazione viene calcolata sul diurno.
    """
    errori, rotture, avvisi = [], [], []
    vocab = set(vocabolario)

    # copertura: un giorno per riga, consecutivi, senza duplicati
    if not righe:
        return ['nessuna riga'], [], []
    for prec, succ in zip(righe, righe[1:]):
        if succ['data'] == prec['data']:
            errori.append(f"{prec['data']}: giorno duplicato")
        elif succ['data'] != prec['data'] + dt.timedelta(days=1):
            errori.append(f"{prec['data']} → {succ['data']}: giorni mancanti")

    for r in righe:
        d = r['data']
        for campo in ('diurno', 'notturno'):
            v = r[campo]
            if v and v not in vocab:
                errori.append(f"{d}: {campo} fuori vocabolario: {v!r}")
        if solo_diurno:
            if not r['diurno']:
                errori.append(f"{d}: diurno mancante")
            if r['notturno']:
                errori.append(f"{d}: notturno non ammesso nel formato solo diurno")
        else:
            if not r['notturno']:
                errori.append(f"{d}: turno notturno mancante")
            if diurno_quotidiano:
                if not r['diurno']:
                    errori.append(f"{d}: diurno mancante")
            elif r['diurno']:
                if (not festivo(d, festivi_locali)
                        and not (diurno_sabato and d.weekday() == 5)
                        and d.isoformat() not in eccezioni_diurno):
                    avvisi.append(f"{d}: diurno in giorno non festivo: {r['diurno']} (verificare sul PDF)")
            elif festivo(d, festivi_locali) and d.isoformat() not in eccezioni_diurno:
                errori.append(f"{d}: diurno mancante in giorno festivo")
            elif diurno_sabato and d.weekday() == 5 and d.isoformat() not in eccezioni_diurno:
                errori.append(f"{d}: diurno mancante il sabato")

    # rotazione ciclica: deviazioni segnalate, non bloccanti
    if not rotazione:
        return errori, rotture, avvisi
    ciclo = list(rotazione)
    campo_turno = 'diurno' if solo_diurno else 'notturno'
    if rotazione_settimanale:
        settimane = []
        for r in righe:
            lunedi = r['data'] - dt.timedelta(days=r['data'].weekday())
            if not settimane or settimane[-1][0] != lunedi:
                settimane.append((lunedi, []))
            settimane[-1][1].append(r)
        basi = []
        for lunedi, items in settimane:
            conteggi = Counter(r[campo_turno] for r in items if r[campo_turno] in ciclo)
            if not conteggi:
                continue
            massimo = max(conteggi.values())
            candidati = sorted(nome for nome, n in conteggi.items() if n == massimo)
            if len(candidati) > 1:
                errori.append(f"{lunedi}: rotazione settimanale ambigua ({', '.join(candidati)})")
                continue
            base = candidati[0]
            basi.append((lunedi, base))
            for r in items:
                if r[campo_turno] in ciclo and r[campo_turno] != base:
                    rotture.append(f"{r['data']}: {r[campo_turno]} (base settimanale {base})")
        for (prec_lunedi, prec_base), (lunedi, base) in zip(basi, basi[1:]):
            if lunedi != prec_lunedi + dt.timedelta(days=7):
                continue
            atteso = ciclo[(ciclo.index(prec_base) + 1) % len(ciclo)]
            if base != atteso:
                rotture.append(f"{lunedi}: base settimanale {base} (atteso {atteso})")
        return errori, rotture, avvisi
    for prec, succ in zip(righe, righe[1:]):
        if succ['data'] != prec['data'] + dt.timedelta(days=1):
            continue
        if prec[campo_turno] not in ciclo:
            continue
        atteso = ciclo[(ciclo.index(prec[campo_turno]) + 1) % len(ciclo)]
        if succ[campo_turno] != atteso:
            rotture.append(f"{succ['data']}: {succ[campo_turno]} (atteso {atteso})")
    return errori, rotture, avvisi


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('csv', help='file di staging (data,diurno,notturno)')
    ap.add_argument('--vocabolario', nargs='+', required=True,
                    help='nomi esatti delle farmacie dell\'ambito')
    ap.add_argument('--festivi-locali', nargs='*', default=[],
                    help='festività locali nel formato MM-DD (es. 05-16 per Sant\'Ubaldo a Gubbio)')
    ap.add_argument('--eccezioni-diurno', nargs='*', default=[],
                    help='date ISO con diurno stampato fuori dai festivi, verificate sul PDF')
    ap.add_argument('--rotazione', nargs='*', default=None,
                    help='ordine della rotazione dei turni, se ciclica')
    ap.add_argument('--diurno-quotidiano', action='store_true',
                    help='richiede il diurno in ogni giorno, senza vincolo ai soli festivi')
    ap.add_argument('--diurno-sabato', action='store_true',
                    help='richiede il diurno anche il sabato e lo consente nei weekend')
    ap.add_argument('--solo-diurno', action='store_true',
                    help='valida un documento con solo diurno quotidiano, senza notturno')
    ap.add_argument('--rotazione-settimanale', action='store_true',
                    help='valida la rotazione sulle settimane lunedì-domenica')
    args = ap.parse_args()

    righe = carica_csv(args.csv)
    errori, rotture, avvisi = valida(righe, args.vocabolario,
                                     tuple(args.festivi_locali), tuple(args.eccezioni_diurno),
                                     rotazione=tuple(args.rotazione) if args.rotazione else None,
                                     diurno_quotidiano=args.diurno_quotidiano,
                                     rotazione_settimanale=args.rotazione_settimanale,
                                     diurno_sabato=args.diurno_sabato,
                                     solo_diurno=args.solo_diurno)
    print(f"Giorni: {len(righe)} ({righe[0]['data']} → {righe[-1]['data']})")
    print(f"Diurni: {sum(1 for r in righe if r['diurno'])}  "
          f"Notturni: {sum(1 for r in righe if r['notturno'])}")
    print(f"Errori bloccanti: {len(errori)}")
    for e in errori:
        print(f"  ERRORE {e}")
    print(f"Rotture della rotazione (confermare con >=2 canali): {len(rotture)}")
    for r in rotture:
        print(f"  ROTTA  {r}")
    print(f"Avvisi: {len(avvisi)}")
    for a in avvisi:
        print(f"  AVVISO {a}")
    return 1 if errori else 0


if __name__ == '__main__':
    sys.exit(main())
