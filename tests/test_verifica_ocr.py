"""Test del modulo di validazione OCR (scripts/verifica_ocr.py).

Il modulo è generale: serve per qualsiasi PDF scannerizzato della famiglia
«ALL. A 11/12-70» estratto con OCR assistito, incluso quelli che verranno
pubblicati nei prossimi anni. Il CSV di staging deve superare valida() senza
errori prima di essere consumato da estrai_turni.py.

Uso: npm run test:py  (python3 -m unittest discover -s tests -p 'test_*.py' -v)
"""
import datetime as dt
import csv
import unittest
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))

from verifica_ocr import pasqua, festivo, carica_csv, valida  # noqa: E402


class TestPasqua(unittest.TestCase):
    def test_pasqua_anni_nodi(self):
        attese = {2024: (3, 31), 2025: (4, 20), 2026: (4, 5), 2027: (3, 28),
                  2028: (4, 16), 2029: (4, 1), 2030: (4, 21)}
        for anno, (mese, giorno) in attese.items():
            self.assertEqual(pasqua(anno), dt.date(anno, mese, giorno), anno)

    def test_pasqua_sempre_domenica(self):
        for anno in range(2026, 2041):
            self.assertEqual(pasqua(anno).weekday(), 6, anno)


class TestFestivo(unittest.TestCase):
    def test_domenica_e_festivita_nazionali(self):
        self.assertTrue(festivo(dt.date(2026, 1, 1)))
        self.assertTrue(festivo(dt.date(2026, 1, 6)))
        self.assertTrue(festivo(dt.date(2026, 4, 25)))
        self.assertTrue(festivo(dt.date(2027, 8, 15)))
        self.assertTrue(festivo(dt.date(2026, 4, 5)))    # Pasqua 2026
        self.assertTrue(festivo(dt.date(2026, 4, 6)))    # Pasquetta
        self.assertFalse(festivo(dt.date(2026, 7, 14)))

    def test_festivo_locale(self):
        # Sant'Ubaldo, patrono di Gubbio: 16 maggio
        self.assertTrue(festivo(dt.date(2026, 5, 16), festivi_locali=('05-16',)))
        self.assertFalse(festivo(dt.date(2026, 5, 16)))


def riga(iso, diurno='', notturno='FARMACIA A'):
    return {'data': dt.date.fromisoformat(iso), 'diurno': diurno, 'notturno': notturno}


class TestValida(unittest.TestCase):
    VOCAB = ['FARMACIA A', 'FARMACIA B']
    ROTAZIONE = ['FARMACIA A', 'FARMACIA B']

    def test_notturno_mancante(self):
        errori, _, _ = valida([riga('2026-01-01', notturno='')], self.VOCAB)
        self.assertTrue(any('notturno' in e for e in errori))

    def test_nome_fuori_vocabolario(self):
        errori, _, _ = valida([riga('2026-01-01', notturno='FARMACIA Z')], self.VOCAB)
        self.assertTrue(any('vocabolario' in e for e in errori))

    def test_diurno_mancante_su_festivo(self):
        errori, _, _ = valida([riga('2026-01-01')], self.VOCAB)  # 1/1 festivo
        self.assertTrue(any('diurno' in e for e in errori))

    def test_diurno_su_non_festivo_e_avviso(self):
        righe = [riga('2026-01-01', diurno='FARMACIA A'),
                 riga('2026-01-02', diurno='FARMACIA A')]
        errori, _, avvisi = valida(righe, self.VOCAB)
        self.assertFalse(errori)
        self.assertEqual(len(avvisi), 1)

    def test_eccezione_diurno_documentata(self):
        righe = [riga('2026-01-01', diurno='FARMACIA A'),
                 riga('2026-01-02', diurno='FARMACIA A')]
        errori, _, avvisi = valida(righe, self.VOCAB, eccezioni_diurno=('2026-01-02',))
        self.assertFalse(errori)
        self.assertFalse(avvisi)

    def test_diurno_quotidiano_richiede_ogni_giorno_e_consente_feriali(self):
        righe = [riga('2026-01-01', diurno='FARMACIA A'),
                 riga('2026-01-02', diurno='FARMACIA A'),
                 riga('2026-01-03', diurno='')]
        errori, _, avvisi = valida(righe, self.VOCAB, diurno_quotidiano=True)
        self.assertEqual(len(errori), 1)
        self.assertIn('2026-01-03', errori[0])
        self.assertIn('diurno mancante', errori[0])
        self.assertFalse(avvisi)

    def test_diurno_sabato_richiede_e_consente_weekend_e_festivi(self):
        righe = [riga('2026-01-02'),
                 riga('2026-01-03', diurno='FARMACIA A'),
                 riga('2026-01-04', diurno='FARMACIA A'),
                 riga('2026-01-05')]
        errori, _, avvisi = valida(righe, self.VOCAB, diurno_sabato=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)

        righe[1]['diurno'] = ''
        errori, _, _ = valida(righe, self.VOCAB, diurno_sabato=True)
        self.assertTrue(any('2026-01-03' in e and 'diurno mancante' in e for e in errori))

        righe[1]['diurno'] = 'FARMACIA A'
        righe[2]['diurno'] = ''
        errori, _, _ = valida(righe, self.VOCAB, diurno_sabato=True)
        self.assertTrue(any('2026-01-04' in e and 'diurno mancante' in e for e in errori))

    def test_solo_diurno_richiede_diurno_e_vieta_notturno(self):
        righe = [riga('2026-01-02', diurno='FARMACIA A', notturno=''),
                 riga('2026-01-03', diurno='FARMACIA A', notturno='')]
        errori, _, avvisi = valida(righe, self.VOCAB, solo_diurno=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)

        righe[0]['diurno'] = ''
        errori, _, _ = valida(righe, self.VOCAB, solo_diurno=True)
        self.assertTrue(any('diurno mancante' in e for e in errori))

        righe[0]['diurno'] = 'FARMACIA A'
        righe[0]['notturno'] = 'FARMACIA A'
        errori, _, _ = valida(righe, self.VOCAB, solo_diurno=True)
        self.assertTrue(any('notturno non ammesso' in e for e in errori))

    def test_solo_diurno_rotazione_giornaliera_usa_diurno(self):
        righe = [riga('2026-01-01', diurno='FARMACIA A', notturno=''),
                 riga('2026-01-02', diurno='FARMACIA B', notturno=''),
                 riga('2026-01-03', diurno='FARMACIA B', notturno='')]
        errori, rotture, _ = valida(
            righe, self.VOCAB, rotazione=self.ROTAZIONE, solo_diurno=True)
        self.assertFalse(errori)
        self.assertEqual(len(rotture), 1)
        self.assertIn('2026-01-03', rotture[0])

    def test_solo_diurno_rotazione_settimanale_usa_diurno(self):
        righe = []
        for i in range(14):
            d = dt.date(2026, 1, 5) + dt.timedelta(days=i)
            diurno = 'FARMACIA A' if i < 7 else 'FARMACIA B'
            if d == dt.date(2026, 1, 6):
                diurno = 'FARMACIA B'
            righe.append(riga(d.isoformat(), diurno=diurno, notturno=''))
        errori, rotture, avvisi = valida(
            righe, self.VOCAB, rotazione=self.ROTAZIONE,
            rotazione_settimanale=True, solo_diurno=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        self.assertEqual(len(rotture), 1)
        self.assertIn('2026-01-06', rotture[0])
        self.assertIn('base settimanale FARMACIA A', rotture[0])

    def test_giorni_mancanti(self):
        righe = [riga('2026-01-01', diurno='FARMACIA A'),
                 riga('2026-01-05', notturno='FARMACIA B')]
        errori, _, _ = valida(righe, self.VOCAB)
        self.assertTrue(any('giorni mancanti' in e for e in errori))

    def test_rottura_rotazione_rilevata(self):
        # 1/1 festivo con diurno; 3/1 rompe la rotazione A→B
        righe = [riga('2026-01-01', diurno='FARMACIA A', notturno='FARMACIA A'),
                 riga('2026-01-02', notturno='FARMACIA B'),
                 riga('2026-01-03', notturno='FARMACIA B')]
        errori, rotture, _ = valida(righe, self.VOCAB, rotazione=self.ROTAZIONE)
        self.assertFalse(errori)
        self.assertEqual(len(rotture), 1)
        self.assertIn('2026-01-03', rotture[0])

    def test_rotazione_regolare_senza_rotture(self):
        righe = [riga('2026-01-01', diurno='FARMACIA A', notturno='FARMACIA A'),
                 riga('2026-01-02', notturno='FARMACIA B'),
                 riga('2026-01-03', notturno='FARMACIA A')]
        errori, rotture, _ = valida(righe, self.VOCAB, rotazione=self.ROTAZIONE)
        self.assertFalse(errori)
        self.assertFalse(rotture)

    def test_rotazione_settimanale_non_propaga_eccezioni(self):
        righe = []
        for i in range(14):
            d = dt.date(2026, 1, 5) + dt.timedelta(days=i)
            notturno = 'FARMACIA A' if i < 7 else 'FARMACIA B'
            if d == dt.date(2026, 1, 6):
                notturno = 'FARMACIA B'
            righe.append(riga(d.isoformat(), diurno=notturno, notturno=notturno))
        errori, rotture, avvisi = valida(
            righe, self.VOCAB, rotazione=self.ROTAZIONE,
            diurno_quotidiano=True, rotazione_settimanale=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        self.assertEqual(len(rotture), 1)
        self.assertIn('2026-01-06', rotture[0])
        self.assertIn('base settimanale FARMACIA A', rotture[0])

    def test_rotazione_settimanale_ambigua_e_bloccante(self):
        righe = []
        for i in range(6):
            d = dt.date(2026, 1, 5) + dt.timedelta(days=i)
            notturno = 'FARMACIA A' if i < 3 else 'FARMACIA B'
            righe.append(riga(d.isoformat(), diurno=notturno, notturno=notturno))
        errori, _, _ = valida(
            righe, self.VOCAB, rotazione=self.ROTAZIONE,
            diurno_quotidiano=True, rotazione_settimanale=True)
        self.assertTrue(any('ambigua' in e for e in errori))


class TestGubbioStaging(unittest.TestCase):
    """Il CSV committato di Gubbio deve superare tutte le validazioni."""

    VOCAB = ['LUCONI', 'CECCARELLI', 'PIEROTTI', 'COMUNALE GUBBIO', 'DEL CENTRO']
    ROTAZIONE = ['LUCONI', 'CECCARELLI', 'PIEROTTI', 'COMUNALE GUBBIO', 'DEL CENTRO']

    def test_csv_gubbio_valido(self):
        righe = carica_csv(str(ROOT / 'scripts' / 'dati_ocr' / 'gubbio.csv'))
        self.assertEqual(len(righe), 730)
        self.assertEqual(righe[0]['data'], dt.date(2026, 1, 1))
        self.assertEqual(righe[-1]['data'], dt.date(2027, 12, 31))
        errori, rotture, avvisi = valida(
            righe, self.VOCAB, festivi_locali=('05-16',),
            eccezioni_diurno=('2027-10-04',), rotazione=self.ROTAZIONE)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        # le 32 rotture sono tutte confermate da almeno due canali e documentate
        self.assertEqual(len(rotture), 32)
        self.assertTrue(all(r['notturno'] for r in righe))
        self.assertEqual(sum(1 for r in righe if r['diurno']), 124)


class TestUmbertideStaging(unittest.TestCase):
    VOCAB = ['COMUNALE 1', 'COMUNALE 2', 'BURELLI']
    ROTAZIONE = ['COMUNALE 2', 'BURELLI', 'COMUNALE 1']
    DEVIAZIONI = {
        '2026-01-01', '2026-01-06', '2026-05-01', '2026-06-02',
        '2026-08-15', '2026-12-08', '2026-12-25', '2027-01-01',
        '2027-01-06', '2027-03-29', '2027-05-01', '2027-06-02',
        '2027-09-08', '2027-11-01', '2027-12-08', '2027-12-25',
    }

    def test_csv_umbertide_valido(self):
        righe = carica_csv(str(ROOT / 'scripts' / 'dati_ocr' / 'umbertide.csv'))
        self.assertEqual(len(righe), 730)
        self.assertEqual(righe[0]['data'], dt.date(2026, 1, 1))
        self.assertEqual(righe[-1]['data'], dt.date(2027, 12, 31))
        errori, rotture, avvisi = valida(
            righe, self.VOCAB, festivi_locali=('09-08',), rotazione=self.ROTAZIONE,
            diurno_quotidiano=True, rotazione_settimanale=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        self.assertEqual({r.split(':')[0] for r in rotture}, self.DEVIAZIONI)
        for iso in self.DEVIAZIONI:
            self.assertTrue(festivo(dt.date.fromisoformat(iso), festivi_locali=('09-08',)), iso)
        self.assertEqual(sum(1 for r in righe if r['diurno']), 730)
        self.assertEqual(sum(1 for r in righe if r['notturno']), 730)
        self.assertTrue(all(r['diurno'] == r['notturno'] for r in righe))


class TestGubbioDataset(unittest.TestCase):
    """Il dataset finale deve contenere i turni strutturati di Gubbio,
    con un notturno per ogni giorno e diurni solo nei festivi."""

    def test_copertura_gubbio(self):
        import json
        dataset = json.load(open(ROOT / 'data' / 'turni.json'))
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'gubbio')
        self.assertEqual(ambito['stato'], 'strutturato')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'gubbio']
        notturni = [t for t in turni if t['tipo'] == 'notturno']
        diurni = [t for t in turni if t['tipo'] == 'diurno']
        self.assertEqual(len(notturni), 730)
        self.assertEqual(len(diurni), 124)
        giorni = {t['inizio'] for t in notturni}
        for anno in (2026, 2027):
            d = dt.date(anno, 1, 1)
            while d.year == anno:
                self.assertIn(d.isoformat(), giorni, d)
                d += dt.timedelta(days=1)
        for t in diurni:
            d = dt.date.fromisoformat(t['inizio'])
            self.assertTrue(festivo(d, festivi_locali=('05-16',))
                            or d.isoformat() == '2027-10-04', t['inizio'])
            self.assertEqual(t['inizio'], t['fine'])
        nomi = {f['nome'] for t in turni for f in t['farmacie']}
        self.assertTrue(nomi <= set(TestGubbioStaging.VOCAB))


class TestUmbertideDataset(unittest.TestCase):
    def test_copertura_umbertide(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'umbertide')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 1460)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertEqual([f['comune'] for f in ambito['fonti']], ['UMBERTIDE', 'UMBERTIDE'])
        turni = [t for t in dataset['turni'] if t['ambito'] == 'umbertide']
        self.assertEqual(len(turni), 1460)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'diurno'), 730)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'notturno'), 730)
        per_giorno = {}
        for t in turni:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertEqual(len(t['farmacie']), 1)
            per_giorno.setdefault(t['inizio'], {})[t['tipo']] = t['farmacie'][0]['nome']
        self.assertEqual(len(per_giorno), 730)
        for anno in (2026, 2027):
            d = dt.date(anno, 1, 1)
            while d.year == anno:
                giorni = per_giorno[d.isoformat()]
                self.assertEqual(set(giorni), {'diurno', 'notturno'}, d)
                self.assertEqual(giorni['diurno'], giorni['notturno'], d)
                d += dt.timedelta(days=1)
        nomi = {f['nome'] for t in turni for f in t['farmacie']}
        self.assertTrue(nomi <= set(TestUmbertideStaging.VOCAB))
        attesi = {
            '2026-01-11': 'COMUNALE 2',
            '2026-03-03': 'COMUNALE 1',
            '2026-11-01': 'COMUNALE 2',
            '2027-12-08': 'COMUNALE 1',
            '2027-12-25': 'BURELLI',
        }
        for iso, nome in attesi.items():
            self.assertEqual(per_giorno[iso]['notturno'], nome, iso)


class TestFasciaAppenninicaStaging(unittest.TestCase):
    VOCAB = ['RENZI', 'DI SIGILLO', 'CLEMENTI', 'DEL SAGITTARIO']
    # Giorni di vigilia di festività in cui il PDF assegna diurno e notturno
    # a farmacie diverse (confermati da almeno due canali di lettura).
    DIVERGENTI = {
        '2026-01-05': ('DI SIGILLO', 'CLEMENTI'),
        '2026-04-30': ('DEL SAGITTARIO', 'CLEMENTI'),
        '2026-06-01': ('CLEMENTI', 'DI SIGILLO'),
        '2026-12-24': ('RENZI', 'DEL SAGITTARIO'),
        '2026-12-31': ('DEL SAGITTARIO', 'CLEMENTI'),
        '2027-01-05': ('CLEMENTI', 'DI SIGILLO'),
        '2027-06-01': ('CLEMENTI', 'DEL SAGITTARIO'),
    }

    def test_csv_fascia_appenninica_valido(self):
        righe = carica_csv(str(ROOT / 'scripts' / 'dati_ocr' / 'fascia-appenninica.csv'))
        self.assertEqual(len(righe), 730)
        self.assertEqual(righe[0]['data'], dt.date(2026, 1, 1))
        self.assertEqual(righe[-1]['data'], dt.date(2027, 12, 31))
        errori, rotture, avvisi = valida(
            righe, self.VOCAB, diurno_quotidiano=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        self.assertEqual(sum(1 for r in righe if r['diurno']), 730)
        self.assertEqual(sum(1 for r in righe if r['notturno']), 730)
        # diurno e notturno coincidono tranne nei 7 giorni di vigilia documentati
        divergenti = {r['data'].isoformat(): (r['diurno'], r['notturno'])
                      for r in righe if r['diurno'] != r['notturno']}
        self.assertEqual(divergenti, self.DIVERGENTI)


class TestFasciaAppenninicaDataset(unittest.TestCase):
    def test_copertura_fascia_appenninica(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'fascia-appenninica')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 1460)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertEqual([f['comune'] for f in ambito['fonti']],
                         ['FASCIA APPENNINICA', 'FASCIA APPENNINICA'])
        turni = [t for t in dataset['turni'] if t['ambito'] == 'fascia-appenninica']
        self.assertEqual(len(turni), 1460)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'diurno'), 730)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'notturno'), 730)
        per_giorno = {}
        for t in turni:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertEqual(len(t['farmacie']), 1)
            per_giorno.setdefault(t['inizio'], {})[t['tipo']] = t['farmacie'][0]['nome']
        self.assertEqual(len(per_giorno), 730)
        for anno in (2026, 2027):
            d = dt.date(anno, 1, 1)
            while d.year == anno:
                giorni = per_giorno[d.isoformat()]
                self.assertEqual(set(giorni), {'diurno', 'notturno'}, d)
                d += dt.timedelta(days=1)
        nomi = {f['nome'] for t in turni for f in t['farmacie']}
        self.assertTrue(nomi <= set(TestFasciaAppenninicaStaging.VOCAB))
        for iso, (diurno, notturno) in TestFasciaAppenninicaStaging.DIVERGENTI.items():
            self.assertEqual(per_giorno[iso]['diurno'], diurno, iso)
            self.assertEqual(per_giorno[iso]['notturno'], notturno, iso)


class TestCittaDiCastelloUrbaneStaging(unittest.TestCase):
    VOCAB = ['LA TINA', 'BOTTEGHI', 'DUCCI', 'FRANCESCHETTI', 'ORTALLI', 'TIFERNATI SRL N. 2']
    ROTAZIONE = VOCAB
    FESTIVI_LOCALI = ('11-13',)
    ECCEZIONI = {'2026-11-30', '2027-10-04'}
    ROTTURE = {
        '2026-01-02', '2026-04-05', '2026-04-07', '2026-04-25',
        '2026-04-26', '2026-05-01', '2026-05-02', '2026-06-02',
        '2026-06-03', '2026-11-01', '2026-11-02', '2026-12-08',
        '2026-12-09', '2026-12-24', '2026-12-27', '2027-01-06',
        '2027-01-07', '2027-04-25', '2027-04-26', '2027-05-01',
        '2027-05-02', '2027-06-02', '2027-06-03', '2027-11-01',
        '2027-11-02', '2027-12-08', '2027-12-09', '2027-12-31',
    }

    def test_csv_citta_di_castello_urbane_valido(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'citta-di-castello-urbane.csv'
        righe = carica_csv(str(percorso))
        self.assertEqual(len(righe), 730)
        self.assertEqual(righe[0]['data'], dt.date(2026, 1, 1))
        self.assertEqual(righe[-1]['data'], dt.date(2027, 12, 31))
        errori, rotture, avvisi = valida(
            righe, self.VOCAB, festivi_locali=self.FESTIVI_LOCALI,
            eccezioni_diurno=tuple(self.ECCEZIONI), rotazione=self.ROTAZIONE,
            diurno_sabato=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        self.assertEqual({r.split(':')[0] for r in rotture}, self.ROTTURE)
        self.assertEqual(sum(1 for r in righe if r['diurno']), 224)
        self.assertEqual(sum(1 for r in righe if r['notturno']), 730)
        self.assertEqual(sum(1 for r in righe
                             if r['data'].weekday() == 5 and r['diurno']), 104)
        extra_feriali = {r['data'].isoformat() for r in righe
                         if r['diurno'] and r['data'].weekday() < 5
                         and not festivo(r['data'], self.FESTIVI_LOCALI)}
        self.assertEqual(extra_feriali, self.ECCEZIONI)


class TestCittaDiCastelloUrbaneDataset(unittest.TestCase):
    def test_copertura_citta_di_castello_urbane(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti']
                      if a['id'] == 'citta-di-castello-urbane')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 954)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertEqual([f['comune'] for f in ambito['fonti']],
                         ["CITTA' DI CASTELLO URBANE", "CITTA' DI CASTELLO URBANE"])
        turni = [t for t in dataset['turni']
                 if t['ambito'] == 'citta-di-castello-urbane']
        self.assertEqual(len(turni), 954)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'diurno'), 224)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'notturno'), 730)
        per_giorno = {}
        for t in turni:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertEqual(len(t['farmacie']), 1)
            per_giorno.setdefault(t['inizio'], {})[t['tipo']] = t['farmacie'][0]['nome']
        self.assertEqual(len(per_giorno), 730)
        staging = TestCittaDiCastelloUrbaneStaging
        for anno in (2026, 2027):
            d = dt.date(anno, 1, 1)
            while d.year == anno:
                iso = d.isoformat()
                giorni = per_giorno[iso]
                self.assertIn('notturno', giorni, iso)
                diurno_atteso = (d.weekday() >= 5
                                 or festivo(d, staging.FESTIVI_LOCALI)
                                 or iso in staging.ECCEZIONI)
                self.assertEqual('diurno' in giorni, diurno_atteso, iso)
                d += dt.timedelta(days=1)
        nomi = {f['nome'] for t in turni for f in t['farmacie']}
        self.assertTrue(nomi <= set(staging.VOCAB))
        attesi = {
            '2026-01-02': 'FRANCESCHETTI',
            '2026-11-30': 'TIFERNATI SRL N. 2',
            '2026-12-27': 'DUCCI',
            '2027-01-13': 'BOTTEGHI',
            '2027-10-04': 'BOTTEGHI',
            '2027-12-31': 'BOTTEGHI',
        }
        for iso, nome in attesi.items():
            self.assertEqual(per_giorno[iso]['notturno'], nome, iso)
        for iso in staging.ECCEZIONI:
            self.assertEqual(per_giorno[iso]['diurno'], per_giorno[iso]['notturno'], iso)


class TestCittaDiCastelloNordStaging(unittest.TestCase):
    VOCAB = ['TIFERNATI SRL N.1', 'ROSATI', 'EREDI CRISTINI SNC', 'EREDI POLVERINI']
    ROTAZIONE = VOCAB
    DEVIAZIONI = {
        '2026-01-01', '2026-01-06', '2026-04-06', '2026-04-25',
        '2026-05-01', '2026-06-02', '2026-08-15', '2026-12-25',
        '2026-12-26', '2027-01-01', '2027-03-29', '2027-05-01',
        '2027-06-02', '2027-10-04', '2027-11-01', '2027-12-08',
    }

    def test_csv_citta_di_castello_nord_valido(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'citta-di-castello-nord.csv'
        righe = carica_csv(str(percorso))
        self.assertEqual(len(righe), 730)
        self.assertEqual(righe[0]['data'], dt.date(2026, 1, 1))
        self.assertEqual(righe[-1]['data'], dt.date(2027, 12, 31))
        errori, rotture, avvisi = valida(
            righe, self.VOCAB, rotazione=self.ROTAZIONE,
            rotazione_settimanale=True, solo_diurno=True)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        self.assertEqual({r.split(':')[0] for r in rotture}, self.DEVIAZIONI)
        self.assertEqual(sum(1 for r in righe if r['diurno']), 730)
        self.assertTrue(all(not r['notturno'] for r in righe))
        recuperati = {r['data'].isoformat(): r['diurno'] for r in righe
                      if r['data'].isoformat() in {'2027-03-29', '2027-03-30', '2027-03-31'}}
        self.assertEqual(recuperati, {
            '2027-03-29': 'EREDI CRISTINI SNC',
            '2027-03-30': 'ROSATI',
            '2027-03-31': 'ROSATI',
        })


class TestCittaDiCastelloNordDataset(unittest.TestCase):
    def test_copertura_citta_di_castello_nord(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti']
                      if a['id'] == 'citta-di-castello-nord')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 730)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertEqual([f['comune'] for f in ambito['fonti']],
                         ["CITTA' DI CASTELLO ZONA NORD", "CITTA' DI CASTELLO ZONA NORD"])
        turni = [t for t in dataset['turni']
                 if t['ambito'] == 'citta-di-castello-nord']
        self.assertEqual(len(turni), 730)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'diurno'), 730)
        self.assertFalse(any(t['tipo'] == 'notturno' for t in turni))
        per_giorno = {}
        for t in turni:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertEqual(len(t['farmacie']), 1)
            per_giorno.setdefault(t['inizio'], {})[t['tipo']] = t['farmacie'][0]['nome']
        self.assertEqual(len(per_giorno), 730)
        for anno in (2026, 2027):
            d = dt.date(anno, 1, 1)
            while d.year == anno:
                self.assertEqual(set(per_giorno[d.isoformat()]), {'diurno'}, d)
                d += dt.timedelta(days=1)
        nomi = {f['nome'] for t in turni for f in t['farmacie']}
        self.assertTrue(nomi <= set(TestCittaDiCastelloNordStaging.VOCAB))
        attesi = {
            '2026-09-30': 'EREDI POLVERINI',
            '2026-12-27': 'EREDI POLVERINI',
            '2027-03-29': 'EREDI CRISTINI SNC',
            '2027-03-30': 'ROSATI',
            '2027-03-31': 'ROSATI',
            '2027-10-04': 'ROSATI',
        }
        for iso, nome in attesi.items():
            self.assertEqual(per_giorno[iso]['diurno'], nome, iso)


class TestCittaDiCastelloSudStaging(unittest.TestCase):
    VOCAB = ['BONDI', 'CIMA', 'PASCUCCI', 'TIFERNATI SRL N.3']
    ROTAZIONI = (
        (dt.date(2026, 1, 1), dt.date(2026, 5, 31),
         ('BONDI', 'CIMA', 'PASCUCCI', 'TIFERNATI SRL N.3')),
        (dt.date(2026, 6, 1), dt.date(2026, 12, 31),
         ('BONDI', 'CIMA', 'TIFERNATI SRL N.3', 'PASCUCCI')),
        (dt.date(2027, 1, 1), dt.date(2027, 12, 31),
         ('BONDI', 'TIFERNATI SRL N.3', 'CIMA', 'PASCUCCI')),
    )
    DEVIAZIONI = {
        '2026-12-26', '2027-03-29', '2027-04-05', '2027-04-12',
        '2027-04-19', '2027-04-26', '2027-08-09', '2027-08-16',
        '2027-08-23', '2027-12-25',
    }
    ATTESI = {
        '2026-01-01': 'BONDI',
        '2026-05-25': 'CIMA',
        '2026-06-01': 'TIFERNATI SRL N.3',
        '2026-12-26': 'TIFERNATI SRL N.3',
        '2026-12-27': 'PASCUCCI',
        '2027-03-29': 'CIMA',
        '2027-04-05': 'TIFERNATI SRL N.3',
        '2027-04-12': 'BONDI',
        '2027-08-09': 'TIFERNATI SRL N.3',
        '2027-08-16': 'BONDI',
        '2027-12-25': 'CIMA',
        '2027-12-26': 'PASCUCCI',
    }

    def test_csv_citta_di_castello_sud_valido(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'citta-di-castello-sud.csv'
        righe = carica_csv(str(percorso))
        self.assertEqual(len(righe), 730)
        self.assertEqual(righe[0]['data'], dt.date(2026, 1, 1))
        self.assertEqual(righe[-1]['data'], dt.date(2027, 12, 31))
        errori, _, avvisi = valida(righe, self.VOCAB, solo_diurno=True)
        rotture = []
        for inizio, fine, rotazione in self.ROTAZIONI:
            segmento = [r for r in righe if inizio <= r['data'] <= fine]
            errori_segmento, rotture_segmento, avvisi_segmento = valida(
                segmento, self.VOCAB, rotazione=rotazione,
                rotazione_settimanale=True, solo_diurno=True)
            errori.extend(errori_segmento)
            rotture.extend(rotture_segmento)
            avvisi.extend(avvisi_segmento)
        self.assertFalse(errori)
        self.assertFalse(avvisi)
        self.assertEqual(len(rotture), 10)
        self.assertEqual({r.split(':')[0] for r in rotture}, self.DEVIAZIONI)
        self.assertEqual(sum(1 for r in righe if r['diurno']), 730)
        self.assertTrue(all(not r['notturno'] for r in righe))
        per_giorno = {r['data'].isoformat(): r['diurno'] for r in righe}
        for iso, nome in self.ATTESI.items():
            self.assertEqual(per_giorno[iso], nome, iso)


class TestCittaDiCastelloSudDataset(unittest.TestCase):
    def test_copertura_citta_di_castello_sud(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti']
                      if a['id'] == 'citta-di-castello-sud')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 730)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertEqual([f['comune'] for f in ambito['fonti']],
                         ["CITTA' DI CASTELLO ZONA SUD", "CITTA' DI CASTELLO ZONA SUD"])
        turni = [t for t in dataset['turni']
                 if t['ambito'] == 'citta-di-castello-sud']
        self.assertEqual(len(turni), 730)
        self.assertEqual(sum(1 for t in turni if t['tipo'] == 'diurno'), 730)
        self.assertFalse(any(t['tipo'] == 'notturno' for t in turni))
        per_giorno = {}
        for t in turni:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertEqual(len(t['farmacie']), 1)
            self.assertNotIn(t['inizio'], per_giorno)
            indice_fonte = 0 if t['inizio'].startswith('2026-') else 1
            self.assertEqual(t['fonte'], ambito['fonti'][indice_fonte]['url'])
            per_giorno[t['inizio']] = t['farmacie'][0]['nome']
        self.assertEqual(len(per_giorno), 730)
        for anno in (2026, 2027):
            d = dt.date(anno, 1, 1)
            while d.year == anno:
                self.assertIn(d.isoformat(), per_giorno)
                d += dt.timedelta(days=1)
        nomi = set(per_giorno.values())
        self.assertTrue(nomi <= set(TestCittaDiCastelloSudStaging.VOCAB))
        for iso, nome in TestCittaDiCastelloSudStaging.ATTESI.items():
            self.assertEqual(per_giorno[iso], nome, iso)


class TestSanTerenzianoStaging(unittest.TestCase):
    VOCAB = [
        'Comunale Giano', 'Farchioni Bastardo',
        'Pontini Ponte di Ferro G.Cattaneo', 'Graziani S.Terenziano']
    DEVIAZIONI = {
        '2026-07-27', '2026-08-03', '2026-08-10', '2026-08-17',
        '2026-08-24', '2027-01-04', '2027-01-11', '2027-01-18',
        '2027-08-02', '2027-08-09', '2027-08-16', '2027-11-01',
        '2027-11-08', '2027-11-15',
    }

    def test_csv_san_terenziano_settimane_valide(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'san-terenziano-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 79)
        inizi = [dt.date.fromisoformat(r['inizio']) for r in righe]
        self.assertEqual(inizi[0], dt.date(2026, 6, 29))
        self.assertEqual(inizi[-1], dt.date(2027, 12, 27))
        self.assertTrue(all(d.weekday() == 0 for d in inizi))
        self.assertTrue(all(b == a + dt.timedelta(days=7)
                            for a, b in zip(inizi, inizi[1:])))
        self.assertEqual(sum(1 for r in righe if r['fonte'] == '18'), 53)
        self.assertEqual(sum(1 for r in righe if r['fonte'] == '19'), 26)
        self.assertTrue({r['farmacia'] for r in righe} <= set(self.VOCAB))
        self.assertTrue(all(not r['festivita'] for r in righe if r['fonte'] == '19'))
        deviazioni = set()
        for prec, succ in zip(righe, righe[1:]):
            atteso = self.VOCAB[(self.VOCAB.index(prec['farmacia']) + 1) % len(self.VOCAB)]
            if succ['farmacia'] != atteso:
                deviazioni.add(succ['inizio'])
        self.assertEqual(deviazioni, self.DEVIAZIONI)


class TestSanTerenzianoDataset(unittest.TestCase):
    def test_copertura_settimanale_san_terenziano(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti']
                      if a['id'] == 'san-terenziano-et-altri')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 79)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        turni = [t for t in dataset['turni']
                 if t['ambito'] == 'san-terenziano-et-altri']
        self.assertEqual(len(turni), 79)
        copertura = Counter()
        per_inizio = {}
        for t in turni:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(t['tipo'], 'settimanale')
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(inizio.weekday(), 0)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertEqual(len(t['farmacie']), 1)
            self.assertIn(t['farmacie'][0]['nome'], TestSanTerenzianoStaging.VOCAB)
            self.assertIn('Notturno 20:00-24:00', t['orario'])
            self.assertIn('festivo 09:00-13:00', t['orario'])
            self.assertIn('Farmacia Bartoli', t['note'])
            indice_fonte = 0 if inizio <= dt.date(2027, 6, 28) else 1
            self.assertEqual(t['fonte'], ambito['fonti'][indice_fonte]['url'])
            per_inizio[t['inizio']] = t
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 553)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2026, 6, 29))
        self.assertEqual(max(copertura), dt.date(2028, 1, 2))
        attesi = {
            '2026-06-29': ('2026-07-06', 'Comunale Giano'),
            '2026-07-27': ('2026-08-03', 'Pontini Ponte di Ferro G.Cattaneo'),
            '2027-06-28': ('2027-07-05', 'Comunale Giano'),
            '2027-07-05': ('2027-07-12', 'Farchioni Bastardo'),
            '2027-08-09': ('2027-08-16', 'Farchioni Bastardo'),
            '2027-12-27': ('2028-01-03', 'Pontini Ponte di Ferro G.Cattaneo'),
        }
        for iso, (fine, nome) in attesi.items():
            self.assertEqual(per_inizio[iso]['fine'], fine, iso)
            self.assertEqual(per_inizio[iso]['farmacie'][0]['nome'], nome, iso)
        self.assertIn('Festività: PASQUA', per_inizio['2027-03-22']['note'])
        self.assertIn('Festività: PASQUETTA', per_inizio['2027-03-29']['note'])
        self.assertIn('Festività: CAPODANNO', per_inizio['2026-12-28']['note'])


class TestPoranoStaging(unittest.TestCase):
    ATTESI = [
        ('2026-01-10', '2026-01-17', '57'),
        ('2026-02-28', '2026-03-07', '57'),
        ('2026-04-18', '2026-04-25', '57'),
        ('2026-06-06', '2026-06-13', '57'),
        ('2026-07-25', '2026-08-01', '57'),
        ('2026-09-12', '2026-09-19', '57'),
        ('2026-10-31', '2026-11-07', '57'),
        ('2026-12-19', '2026-12-26', '57'),
        ('2027-02-06', '2027-02-13', '58'),
        ('2027-03-27', '2027-04-03', '58'),
        ('2027-05-15', '2027-05-22', '58'),
        ('2027-07-03', '2027-07-10', '58'),
        ('2027-08-21', '2027-08-28', '58'),
        ('2027-10-09', '2027-10-16', '58'),
        ('2027-11-27', '2027-12-04', '58'),
    ]

    def test_csv_porano_settimane_valide(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'porano.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        attesi = [(r['inizio'], r['fine'], r['fonte']) for r in righe]
        self.assertEqual(attesi, self.ATTESI)
        self.assertTrue(all(r['nome_fonte'] == 'PORANO' for r in righe))
        self.assertTrue(all(r['farmacia'] == 'DRAGONI' for r in righe))
        for r in righe:
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertEqual(inizio.year, 2026 if r['fonte'] == '57' else 2027)


class TestPoranoDataset(unittest.TestCase):
    def test_copertura_settimanale_porano_senza_interpolazioni(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'porano')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 15)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        note = ' '.join(ambito['note'])
        self.assertIn('COMUNE DI ORVIETO', note)
        self.assertIn('normalizzato in DRAGONI', note)
        turni = [t for t in dataset['turni'] if t['ambito'] == 'porano']
        self.assertEqual(len(turni), 15)
        attesi = [(t['inizio'], t['fine'],
                   '57' if t['inizio'].startswith('2026-') else '58') for t in turni]
        self.assertEqual(attesi, TestPoranoStaging.ATTESI)
        copertura = Counter()
        for t in turni:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(t['tipo'], 'settimanale')
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-09:00 (da sabato a sabato)')
            self.assertEqual(t['farmacie'], [{'nome': 'DRAGONI'}])
            indice_fonte = 0 if inizio.year == 2026 else 1
            self.assertEqual(t['fonte'], ambito['fonti'][indice_fonte]['url'])
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 105)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(sum(d.year == 2026 for d in copertura), 56)
        self.assertEqual(sum(d.year == 2027 for d in copertura), 49)
        self.assertEqual(min(copertura), dt.date(2026, 1, 10))
        self.assertEqual(max(copertura), dt.date(2027, 12, 3))
        for escluso in (dt.date(2026, 1, 17), dt.date(2026, 2, 1),
                        dt.date(2027, 2, 13), dt.date(2027, 12, 4)):
            self.assertNotIn(escluso, copertura)


class TestNarniStaging(unittest.TestCase):
    VOCAB = ['ALBERTI', 'COMUNALE', 'CARDUCCI', 'PALLOTTA']
    SABATI_VUOTI = {
        '2026-04-25', '2026-08-15', '2026-12-26',
        '2027-05-01', '2027-12-25', '2028-01-01',
    }

    def test_csv_narni_calendario_rotazione_e_celle_vuote(self):
        from collections import Counter
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'narni.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 130)
        conteggi = Counter((int(r['fonte']), r['tipo']) for r in righe)
        self.assertEqual(conteggi, {
            (59, 'settimanale'): 53, (59, 'festivo'): 11,
            (60, 'settimanale'): 53, (60, 'festivo'): 13,
        })
        sabati_fonte = Counter(int(r['fonte']) for r in righe if r['data_sabato'])
        self.assertEqual(sabati_fonte, {59: 50, 60: 50})
        uniche = {}
        for r in righe:
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            fonte = int(r['fonte'])
            self.assertIn(r['farmacia'], self.VOCAB)
            if r['tipo'] == 'festivo':
                self.assertEqual(fine, inizio + dt.timedelta(days=1))
                self.assertFalse(r['data_sabato'] or r['farmacia_sabato'])
                continue
            self.assertEqual(r['tipo'], 'settimanale')
            self.assertEqual(inizio.weekday(), 0)
            if fonte == 60 and inizio == dt.date(2027, 12, 20):
                self.assertEqual(fine, dt.date(2027, 1, 27))
                fine = dt.date(2027, 12, 27)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            valore = (fine, r['farmacia'], r['data_sabato'], r['farmacia_sabato'])
            if inizio in uniche:
                self.assertEqual(uniche[inizio], valore)
            uniche[inizio] = valore
            if r['data_sabato']:
                sabato = dt.date.fromisoformat(r['data_sabato'])
                self.assertEqual(sabato.weekday(), 5)
                self.assertTrue(inizio <= sabato < fine)
                self.assertIn(r['farmacia_sabato'], self.VOCAB)
                attesa = self.VOCAB[(self.VOCAB.index(r['farmacia']) + 1) % 4]
                self.assertEqual(r['farmacia_sabato'], attesa)
            else:
                self.assertFalse(r['farmacia_sabato'])
        self.assertEqual(len(uniche), 105)
        ordinate = sorted(uniche.items())
        self.assertEqual(ordinate[0][0], dt.date(2025, 12, 29))
        self.assertEqual(ordinate[-1][0], dt.date(2027, 12, 27))
        for (_, prec), (inizio, corrente) in zip(ordinate, ordinate[1:]):
            self.assertEqual(inizio, prec[0])
            attesa = self.VOCAB[(self.VOCAB.index(prec[1]) + 1) % 4]
            self.assertEqual(corrente[1], attesa)
        sabati_presenti = {dt.date.fromisoformat(r['data_sabato'])
                           for r in righe if r['data_sabato']}
        self.assertEqual(len(sabati_presenti), 99)
        tutti_sabati = {inizio + dt.timedelta(days=5) for inizio in uniche}
        self.assertEqual({d.isoformat() for d in tutti_sabati - sabati_presenti},
                         self.SABATI_VUOTI)
        festive = [r for r in righe if r['tipo'] == 'festivo']
        self.assertEqual(len(festive), 24)
        self.assertEqual(len({(r['inizio'], r['farmacia']) for r in festive}), 23)
        self.assertEqual(len({r['inizio'] for r in festive}), 21)
        per_data = {}
        for r in festive:
            per_data.setdefault(r['inizio'], set()).add(r['farmacia'])
        self.assertEqual(per_data['2026-05-03'], {'CARDUCCI', 'PALLOTTA'})
        self.assertEqual(per_data['2027-05-03'], {'ALBERTI', 'COMUNALE'})
        self.assertEqual(sum(r['inizio'] == '2027-01-01' and r['farmacia'] == 'PALLOTTA'
                             for r in festive), 2)


class TestNarniDataset(unittest.TestCase):
    def test_copertura_e_tipi_narni(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'narni')
        self.assertEqual(ambito['recordStrutturati'], 227)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        note = ' '.join(ambito['note'])
        self.assertIn('ORARI STAGIONALI DI APERTURA E CHIUSURA', note)
        self.assertIn('ALLE 8.30 DEL GIORNO SUCCESSIVO', note)
        turni = [t for t in dataset['turni'] if t['ambito'] == 'narni']
        self.assertEqual(len(turni), 227)
        self.assertEqual(Counter(t['tipo'] for t in turni),
                         {'settimanale': 105, 'diurno': 99, 'festivo': 23})
        self.assertTrue(all(len(t['farmacie']) == 1 for t in turni))
        self.assertTrue({t['farmacie'][0]['nome'] for t in turni} <= set(TestNarniStaging.VOCAB))
        settimanali = sorted((t for t in turni if t['tipo'] == 'settimanale'),
                             key=lambda t: t['inizio'])
        copertura = Counter()
        for t in settimanali:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(inizio.weekday(), 0)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '08:30-08:30 (da lunedì a lunedì)')
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 735)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 29))
        self.assertEqual(max(copertura), dt.date(2028, 1, 2))
        sabati = [t for t in turni if t['tipo'] == 'diurno']
        self.assertEqual(len({t['inizio'] for t in sabati}), 99)
        for t in sabati:
            data = dt.date.fromisoformat(t['inizio'])
            self.assertEqual(data.weekday(), 5)
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(t['orario'], '16:00-20:00 (2ª farmacia del sabato)')
        date_sabato = {t['inizio'] for t in sabati}
        self.assertTrue(TestNarniStaging.SABATI_VUOTI.isdisjoint(date_sabato))
        festive = [t for t in turni if t['tipo'] == 'festivo']
        for t in festive:
            self.assertEqual(dt.date.fromisoformat(t['fine']),
                             dt.date.fromisoformat(t['inizio']) + dt.timedelta(days=1))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'],
                             '08:30-08:30 (dalla festa infrasettimanale al giorno successivo)')

    def test_casi_limite_narni(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        turni = [t for t in dataset['turni'] if t['ambito'] == 'narni']
        per_chiave = {(t['inizio'], t['tipo'], t['farmacie'][0]['nome']): t for t in turni}
        conflitto = per_chiave[('2026-05-04', 'settimanale', 'CARDUCCI')]
        self.assertEqual(conflitto['fine'], '2026-05-11')
        self.assertIn(('2026-05-09', 'diurno', 'PALLOTTA'), per_chiave)
        correzione = per_chiave[('2027-12-20', 'settimanale', 'PALLOTTA')]
        self.assertEqual(correzione['fine'], '2027-12-27')
        self.assertIn('Fine corretta', correzione['note'])
        for data, nome in (('2026-05-03', 'CARDUCCI'), ('2026-05-03', 'PALLOTTA'),
                           ('2027-05-03', 'ALBERTI'), ('2027-05-03', 'COMUNALE')):
            record = per_chiave[(data, 'festivo', nome)]
            self.assertIn('senza specificare ruoli', record['note'])
        fonte_2027 = next(a for a in dataset['ambiti'] if a['id'] == 'narni')['fonti'][1]['url']
        for chiave in (('2026-12-28', 'settimanale', 'ALBERTI'),
                       ('2027-01-02', 'diurno', 'COMUNALE'),
                       ('2027-01-01', 'festivo', 'PALLOTTA')):
            self.assertEqual(per_chiave[chiave]['fonte'], fonte_2027)


class TestAmeliaStaging(unittest.TestCase):
    MAPPING = {
        'VIA DELLA REPUBBLICA 11': 'BONANNI',
        'VIA RIMEMBRANZE 38': 'BONANNI ALTA',
    }

    def test_csv_amelia_settimane_e_rotazione(self):
        from collections import Counter
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'amelia.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 129)
        conteggi = Counter((int(r['fonte']), r['tipo']) for r in righe)
        self.assertEqual(conteggi, {
            (61, 'settimanale'): 53, (61, 'festivo'): 12,
            (62, 'settimanale'): 53, (62, 'festivo'): 11,
        })
        uniche = {}
        for r in righe:
            self.assertEqual(self.MAPPING[r['indirizzo']], r['farmacia'])
            if r['tipo'] != 'settimanale':
                continue
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            valore = (fine, r['indirizzo'])
            if inizio in uniche:
                self.assertEqual(uniche[inizio], valore)
            uniche[inizio] = valore
        self.assertEqual(len(uniche), 106)
        ordinate = sorted(uniche.items())
        self.assertEqual(ordinate[0][0], dt.date(2025, 12, 27))
        self.assertEqual(ordinate[-1][0], dt.date(2028, 1, 1))
        for (_, precedente), (inizio, corrente) in zip(ordinate, ordinate[1:]):
            self.assertEqual(inizio, precedente[0])
            self.assertNotEqual(corrente[1], precedente[1])

    def test_csv_amelia_festivita_e_duplicato(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'amelia.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            festive = [r for r in csv.DictReader(f) if r['tipo'] == 'festivo']
        self.assertEqual(len(festive), 23)
        for r in festive:
            inizio = dt.date.fromisoformat(r['inizio'])
            self.assertEqual(dt.date.fromisoformat(r['fine']),
                             inizio + dt.timedelta(days=1))
            self.assertEqual(self.MAPPING[r['indirizzo']], r['farmacia'])
        chiavi = [(r['inizio'], r['indirizzo']) for r in festive]
        self.assertEqual(len(set(chiavi)), 22)
        self.assertEqual(len({r['inizio'] for r in festive}), 22)
        self.assertEqual(chiavi.count(('2027-01-01', 'VIA RIMEMBRANZE 38')), 2)


class TestAmeliaDataset(unittest.TestCase):
    def test_copertura_orari_e_corrispondenza_sedi_amelia(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'amelia')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 150)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        turni = [t for t in dataset['turni'] if t['ambito'] == 'amelia']
        self.assertEqual(len(turni), 150)
        self.assertEqual(Counter(t['tipo'] for t in turni),
                         {'settimanale': 106, 'festivo': 22, 'notturno': 22})
        mapping = TestAmeliaStaging.MAPPING
        for t in turni:
            self.assertEqual(len(t['farmacie']), 1)
            farmacia = t['farmacie'][0]
            self.assertEqual(mapping[farmacia['indirizzo'].upper()], farmacia['nome'])
        settimanali = sorted((t for t in turni if t['tipo'] == 'settimanale'),
                             key=lambda t: t['inizio'])
        copertura = Counter()
        for t in settimanali:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '08:30-08:30 (da sabato a sabato)')
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 742)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 27))
        self.assertEqual(max(copertura), dt.date(2028, 1, 7))
        for precedente, corrente in zip(settimanali, settimanali[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            self.assertNotEqual(corrente['farmacie'][0]['nome'],
                                precedente['farmacie'][0]['nome'])
        festive = [t for t in turni if t['tipo'] == 'festivo']
        notturne = [t for t in turni if t['tipo'] == 'notturno']
        for t in festive:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-20:00')
        for t in notturne:
            self.assertEqual(dt.date.fromisoformat(t['fine']),
                             dt.date.fromisoformat(t['inizio']) + dt.timedelta(days=1))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '20:00-09:00 (fino al giorno successivo)')
        self.assertEqual({(t['inizio'], t['farmacie'][0]['nome']) for t in festive},
                         {(t['inizio'], t['farmacie'][0]['nome']) for t in notturne})

    def test_duplicato_amelia_pubblicato_una_sola_volta(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'amelia')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'amelia'
                 and t['inizio'] == '2027-01-01'
                 and t['farmacie'][0]['nome'] == 'BONANNI ALTA']
        self.assertEqual({t['tipo'] for t in turni}, {'festivo', 'notturno'})
        self.assertEqual(len(turni), 2)
        self.assertTrue(all(t['fonte'] == ambito['fonti'][1]['url'] for t in turni))


class TestAcquaspartaStaging(unittest.TestCase):
    MAPPING = {
        'ACQUASPARTA': 'BRUTTI',
        'AVIGLIANO': 'BETTELLI SNC',
        "CASTEL DELL'AQUILA": 'ROTINI',
        'CASTELTODINO': 'BETTELLI MARTA',
        'MONTECASTRILLI': 'CATASTINI',
        'SANGEMINI': 'CARINI',
    }
    CICLO = [
        'SANGEMINI', 'MONTECASTRILLI', 'AVIGLIANO', 'ACQUASPARTA',
        "CASTEL DELL'AQUILA", 'CASTELTODINO',
    ]
    FESTIVE = [
        ('2026-01-01', 'SANGEMINI', 63),
        ('2026-01-06', 'MONTECASTRILLI', 63),
        ('2026-04-05', 'AVIGLIANO', 63),
        ('2026-04-06', 'AVIGLIANO', 63),
        ('2026-04-25', 'CASTELTODINO', 63),
        ('2026-05-01', 'CASTELTODINO', 63),
        ('2026-06-02', "CASTEL DELL'AQUILA", 63),
        ('2026-08-15', 'ACQUASPARTA', 63),
        ('2026-12-08', 'MONTECASTRILLI', 63),
        ('2026-12-25', 'ACQUASPARTA', 63),
        ('2026-12-26', "CASTEL DELL'AQUILA", 63),
        ('2027-01-01', "CASTEL DELL'AQUILA", 64),
        ('2027-01-06', 'CASTELTODINO', 64),
        ('2027-03-29', 'ACQUASPARTA', 64),
        ('2027-05-01', "CASTEL DELL'AQUILA", 64),
        ('2027-06-02', 'AVIGLIANO', 64),
        ('2027-08-15', 'MONTECASTRILLI', 64),
        ('2027-10-04', 'MONTECASTRILLI', 64),
        ('2027-11-01', 'SANGEMINI', 64),
        ('2027-12-08', 'CASTELTODINO', 64),
        ('2027-12-25', 'AVIGLIANO', 64),
    ]

    def test_csv_acquasparta_settimane_e_rotazione(self):
        from collections import Counter
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'acquasparta-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 127)
        conteggi = Counter((int(r['fonte']), r['tipo']) for r in righe)
        self.assertEqual(conteggi, {
            (63, 'settimanale'): 53, (63, 'festivo'): 11,
            (64, 'settimanale'): 53, (64, 'festivo'): 10,
        })
        per_settimana = {}
        for r in righe:
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])
            if r['tipo'] != 'settimanale':
                continue
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            per_settimana.setdefault((r['inizio'], r['fine']), []).append(r)
        self.assertEqual(len(per_settimana), 105)
        duplicati = {k: v for k, v in per_settimana.items() if len(v) > 1}
        self.assertEqual(set(duplicati), {('2026-12-26', '2027-01-02')})
        items = duplicati[('2026-12-26', '2027-01-02')]
        self.assertEqual({int(r['fonte']) for r in items}, {63, 64})
        self.assertEqual(len({r['localita'] for r in items}), 1)
        ordinate = sorted((items[0] for items in per_settimana.values()),
                          key=lambda r: r['inizio'])
        self.assertEqual(ordinate[0]['inizio'], '2025-12-27')
        self.assertEqual(ordinate[-1]['fine'], '2028-01-01')
        for precedente, corrente in zip(ordinate, ordinate[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = self.CICLO[(self.CICLO.index(precedente['localita']) + 1) % 6]
            self.assertEqual(corrente['localita'], attesa)

    def test_csv_acquasparta_tutte_le_festivita(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'acquasparta-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            festive = [r for r in csv.DictReader(f) if r['tipo'] == 'festivo']
        attuali = sorted((r['inizio'], r['localita'], int(r['fonte'])) for r in festive)
        self.assertEqual(attuali, sorted(self.FESTIVE))
        self.assertEqual(len({r['inizio'] for r in festive}), 21)
        for r in festive:
            self.assertEqual(r['inizio'], r['fine'])
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])


class TestAcquaspartaDataset(unittest.TestCase):
    def test_copertura_ciclo_e_festivita_acquasparta(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'acquasparta-et-altri')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 126)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        note = ' '.join(ambito['note'])
        self.assertIn('FARMACIE APERTE IL SABATO (FERIALE)', note)
        self.assertIn('CASTELTODINO = BETTELLI MARTA', note)
        turni = [t for t in dataset['turni'] if t['ambito'] == 'acquasparta-et-altri']
        self.assertEqual(len(turni), 126)
        self.assertEqual(Counter(t['tipo'] for t in turni),
                         {'settimanale': 105, 'festivo': 21})
        mapping = TestAcquaspartaStaging.MAPPING
        self.assertTrue({t['farmacie'][0]['nome'] for t in turni} <= set(mapping.values()))
        settimanali = sorted((t for t in turni if t['tipo'] == 'settimanale'),
                             key=lambda t: t['inizio'])
        copertura = Counter()
        for t in settimanali:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-09:00 (da sabato a sabato)')
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 735)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 27))
        self.assertEqual(max(copertura), dt.date(2027, 12, 31))
        ciclo = [mapping[loc] for loc in TestAcquaspartaStaging.CICLO]
        for precedente, corrente in zip(settimanali, settimanali[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = ciclo[(ciclo.index(precedente['farmacie'][0]['nome']) + 1) % 6]
            self.assertEqual(corrente['farmacie'][0]['nome'], attesa)
        for t in (t for t in turni if t['tipo'] == 'festivo'):
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-20:00')

    def test_duplicato_acquasparta_pubblicato_una_sola_volta(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'acquasparta-et-altri')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'acquasparta-et-altri'
                 and t['tipo'] == 'settimanale' and t['inizio'] == '2026-12-26']
        self.assertEqual(len(turni), 1)
        self.assertEqual(turni[0]['fine'], '2027-01-02')
        self.assertEqual(turni[0]['farmacie'][0]['nome'], 'ROTINI')
        self.assertEqual(turni[0]['fonte'], ambito['fonti'][1]['url'])


class TestArroneStaging(unittest.TestCase):
    MAPPING = {
        'ARRONE': 'ANGELICI',
        'COLLESTATTE': 'FATATI',
        'FERENTILLO': 'CASCELLI',
        'MARMORE': 'COMUNALE 3',
        'MONTEFRANCO': 'MONTEFRANCO',
        'PAPIGNO': 'MARCHETTI',
        'PIEDILUCO': 'LE NAIADI',
    }
    CICLO = [
        'MONTEFRANCO', 'ARRONE', 'COLLESTATTE', 'PAPIGNO',
        'MARMORE', 'PIEDILUCO', 'FERENTILLO',
    ]
    DEVIAZIONI = {
        '2026-01-03': 'PAPIGNO',
        '2026-01-10': 'COLLESTATTE',
        '2026-01-17': 'ARRONE',
        '2026-01-24': 'MARMORE',
    }
    FESTIVE = [
        ('2026-01-01', 'ARRONE', 65),
        ('2026-01-06', 'FERENTILLO', 65),
        ('2026-04-06', 'MARMORE', 65),
        ('2026-04-25', 'MONTEFRANCO', 65),
        ('2026-05-01', 'COLLESTATTE', 65),
        ('2026-06-02', 'PAPIGNO', 65),
        ('2026-08-15', 'PIEDILUCO', 65),
        ('2026-12-08', 'MARMORE', 65),
        ('2026-12-25', 'COLLESTATTE', 65),
        ('2026-12-26', 'MONTEFRANCO', 65),
        ('2027-01-01', 'PIEDILUCO', 65),
        ('2026-12-26', 'MONTEFRANCO', 66),
        ('2027-01-01', 'PIEDILUCO', 66),
        ('2027-01-06', 'COLLESTATTE', 66),
        ('2027-03-29', 'PAPIGNO', 66),
        ('2027-05-01', 'MARMORE', 66),
        ('2027-06-02', 'MONTEFRANCO', 66),
        ('2027-10-04', 'PAPIGNO', 66),
        ('2027-11-01', 'PIEDILUCO', 66),
        ('2027-12-08', 'FERENTILLO', 66),
        ('2027-12-25', 'MONTEFRANCO', 66),
        ('2028-01-01', 'FERENTILLO', 66),
        ('2028-01-06', 'MARMORE', 66),
    ]

    def test_csv_arrone_settimane_e_deviazioni_confermate(self):
        from collections import Counter
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'arrone-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 130)
        conteggi = Counter((int(r['fonte']), r['tipo']) for r in righe)
        self.assertEqual(conteggi, {
            (65, 'settimanale'): 53, (65, 'festivo'): 11,
            (66, 'settimanale'): 54, (66, 'festivo'): 12,
        })
        per_settimana = {}
        for r in righe:
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])
            if r['tipo'] != 'settimanale':
                continue
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            per_settimana.setdefault((r['inizio'], r['fine']), []).append(r)
        self.assertEqual(len(per_settimana), 106)
        duplicati = {k: v for k, v in per_settimana.items() if len(v) > 1}
        self.assertEqual(set(duplicati), {('2026-12-26', '2027-01-02')})
        items = duplicati[('2026-12-26', '2027-01-02')]
        self.assertEqual({int(r['fonte']) for r in items}, {65, 66})
        self.assertEqual({r['localita'] for r in items}, {'PAPIGNO'})
        ordinate = sorted((items[0] for items in per_settimana.values()),
                          key=lambda r: r['inizio'])
        self.assertEqual(ordinate[0]['inizio'], '2025-12-27')
        self.assertEqual(ordinate[-1]['fine'], '2028-01-08')
        deviazioni = {}
        for precedente, corrente in zip(ordinate, ordinate[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = self.CICLO[(self.CICLO.index(precedente['localita']) + 1) % 7]
            if corrente['localita'] != attesa:
                deviazioni[corrente['inizio']] = corrente['localita']
        self.assertEqual(deviazioni, self.DEVIAZIONI)

    def test_csv_arrone_tutte_le_festivita_e_duplicati(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'arrone-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            festive = [r for r in csv.DictReader(f) if r['tipo'] == 'festivo']
        attuali = sorted((r['inizio'], r['localita'], int(r['fonte'])) for r in festive)
        self.assertEqual(attuali, sorted(self.FESTIVE))
        self.assertEqual(len({(r['inizio'], r['localita']) for r in festive}), 21)
        self.assertEqual(len({r['inizio'] for r in festive}), 21)
        for r in festive:
            self.assertEqual(r['inizio'], r['fine'])
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])


class TestArroneDataset(unittest.TestCase):
    def test_copertura_deviazioni_e_festivita_arrone(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'arrone-et-altri')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 127)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        note = ' '.join(ambito['note'])
        self.assertIn('FARMACIE APERTE IL SABATO (FERIALE)', note)
        self.assertIn('MARMORE = COMUNALE 3', note)
        turni = [t for t in dataset['turni'] if t['ambito'] == 'arrone-et-altri']
        self.assertEqual(len(turni), 127)
        self.assertEqual(Counter(t['tipo'] for t in turni),
                         {'settimanale': 106, 'festivo': 21})
        mapping = TestArroneStaging.MAPPING
        self.assertTrue({t['farmacie'][0]['nome'] for t in turni} <= set(mapping.values()))
        settimanali = sorted((t for t in turni if t['tipo'] == 'settimanale'),
                             key=lambda t: t['inizio'])
        copertura = Counter()
        for t in settimanali:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-09:00 (da sabato a sabato)')
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 742)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 27))
        self.assertEqual(max(copertura), dt.date(2028, 1, 7))
        ciclo = [mapping[loc] for loc in TestArroneStaging.CICLO]
        deviazioni = {}
        for precedente, corrente in zip(settimanali, settimanali[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            nome = corrente['farmacie'][0]['nome']
            attesa = ciclo[(ciclo.index(precedente['farmacie'][0]['nome']) + 1) % 7]
            if nome != attesa:
                deviazioni[corrente['inizio']] = nome
        attese = {data: mapping[loc]
                  for data, loc in TestArroneStaging.DEVIAZIONI.items()}
        self.assertEqual(deviazioni, attese)
        for t in (t for t in turni if t['tipo'] == 'festivo'):
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-20:00')

    def test_duplicati_arrone_pubblicati_una_sola_volta(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'arrone-et-altri')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'arrone-et-altri']
        settimanali = [t for t in turni if t['tipo'] == 'settimanale'
                       and t['inizio'] == '2026-12-26']
        self.assertEqual(len(settimanali), 1)
        self.assertEqual(settimanali[0]['farmacie'][0]['nome'], 'MARCHETTI')
        self.assertEqual(settimanali[0]['fonte'], ambito['fonti'][1]['url'])
        for data, nome in (('2026-12-26', 'MONTEFRANCO'),
                           ('2027-01-01', 'LE NAIADI')):
            festivi = [t for t in turni if t['tipo'] == 'festivo' and t['inizio'] == data]
            self.assertEqual(len(festivi), 1)
            self.assertEqual(festivi[0]['farmacie'][0]['nome'], nome)
            self.assertEqual(festivi[0]['fonte'], ambito['fonti'][1]['url'])


class TestBaschiStaging(unittest.TestCase):
    MAPPING = {
        'BASCHI': 'BARTELLA',
        'GUARDEA': 'TRIPPETTA',
        'CIVITELLA DEL LAGO': 'SCUDERO',
        'MONTECCHIO': 'PASSERI',
        'MORRE': 'TROTTA',
    }
    CICLO = ['CIVITELLA DEL LAGO', 'GUARDEA', 'BASCHI', 'MORRE', 'MONTECCHIO']

    def test_csv_baschi_settimane_ciclo_e_duplicato(self):
        from collections import Counter
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'baschi-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 107)
        self.assertEqual(Counter(int(r['fonte']) for r in righe), {67: 53, 68: 54})
        self.assertTrue(all(r['tipo'] == 'settimanale' for r in righe))
        per_settimana = {}
        for r in righe:
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            per_settimana.setdefault((r['inizio'], r['fine']), []).append(r)
        self.assertEqual(len(per_settimana), 106)
        duplicati = {k: v for k, v in per_settimana.items() if len(v) > 1}
        self.assertEqual(set(duplicati), {('2026-12-26', '2027-01-02')})
        items = duplicati[('2026-12-26', '2027-01-02')]
        self.assertEqual({int(r['fonte']) for r in items}, {67, 68})
        self.assertEqual({r['localita'] for r in items}, {'BASCHI'})
        ordinate = sorted((items[0] for items in per_settimana.values()),
                          key=lambda r: r['inizio'])
        self.assertEqual(ordinate[0]['inizio'], '2025-12-27')
        self.assertEqual(ordinate[-1]['fine'], '2028-01-08')
        for precedente, corrente in zip(ordinate, ordinate[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = self.CICLO[(self.CICLO.index(precedente['localita']) + 1) % 5]
            self.assertEqual(corrente['localita'], attesa)


class TestBaschiDataset(unittest.TestCase):
    def test_copertura_e_ciclo_baschi_senza_festivita_inventate(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'baschi-et-altri')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 106)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        note = ' '.join(ambito['note'])
        self.assertIn('FESTIVITÀ INFRASETTIMANALI RICADENTI NELL’INTERVALLO', note)
        self.assertIn('BASCHI = BARTELLA', note)
        turni = [t for t in dataset['turni'] if t['ambito'] == 'baschi-et-altri']
        self.assertEqual(len(turni), 106)
        self.assertEqual(Counter(t['tipo'] for t in turni), {'settimanale': 106})
        mapping = TestBaschiStaging.MAPPING
        self.assertTrue({t['farmacie'][0]['nome'] for t in turni} <= set(mapping.values()))
        settimanali = sorted(turni, key=lambda t: t['inizio'])
        copertura = Counter()
        for t in settimanali:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-09:00 (da sabato a sabato)')
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 742)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 27))
        self.assertEqual(max(copertura), dt.date(2028, 1, 7))
        ciclo = [mapping[loc] for loc in TestBaschiStaging.CICLO]
        for precedente, corrente in zip(settimanali, settimanali[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = ciclo[(ciclo.index(precedente['farmacie'][0]['nome']) + 1) % 5]
            self.assertEqual(corrente['farmacie'][0]['nome'], attesa)

    def test_duplicato_e_boundary_baschi(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'baschi-et-altri')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'baschi-et-altri']
        duplicato = [t for t in turni if t['inizio'] == '2026-12-26']
        self.assertEqual(len(duplicato), 1)
        self.assertEqual(duplicato[0]['farmacie'][0]['nome'], 'BARTELLA')
        self.assertEqual(duplicato[0]['fonte'], ambito['fonti'][1]['url'])
        boundary = [t for t in turni if t['inizio'] == '2026-08-08']
        self.assertEqual(len(boundary), 1)
        self.assertEqual(boundary[0]['fine'], '2026-08-15')
        self.assertEqual(boundary[0]['farmacie'][0]['nome'], 'BARTELLA')
        self.assertFalse(any(t['inizio'] == '2026-08-05' or t['fine'] == '2026-08-18'
                             for t in turni))


class TestAlvianoStaging(unittest.TestCase):
    MAPPING = {
        'ALVIANO': 'DEL CASTELLO',
        'ATTIGLIANO': 'LUPATTELLI',
        'GIOVE': 'GALENICA DR. NICOLA JEVA',
        'LUGNANO': 'FARMAPUBBLISANITARIA LUGNANO IN TEVERINA',
        'PENNA': 'SAN VALENTINO',
    }
    CICLO = ['GIOVE', 'ATTIGLIANO', 'LUGNANO', 'PENNA', 'ALVIANO']
    FESTIVE = [
        ('2026-01-01', 'LUGNANO', 69),
        ('2026-01-06', 'PENNA', 69),
        ('2026-04-06', 'GIOVE', 69),
        ('2026-04-25', 'ATTIGLIANO', 69),
        ('2026-05-01', 'GIOVE', 69),
        ('2026-06-02', 'ALVIANO', 69),
        ('2026-08-15', 'ATTIGLIANO', 69),
        ('2026-12-08', 'LUGNANO', 69),
        ('2026-12-25', 'ALVIANO', 69),
        ('2026-12-26', 'PENNA', 69),
        ('2027-01-01', 'ALVIANO', 69),
        ('2027-01-01', 'ALVIANO', 70),
        ('2027-01-06', 'LUGNANO', 70),
        ('2027-03-29', 'ATTIGLIANO', 70),
        ('2027-05-01', 'PENNA', 70),
        ('2027-06-02', 'LUGNANO', 70),
        ('2027-10-04', 'ATTIGLIANO', 70),
        ('2027-11-01', 'GIOVE', 70),
        ('2027-12-08', 'ALVIANO', 70),
        ('2027-12-25', 'GIOVE', 70),
        ('2028-01-01', 'PENNA', 70),
        ('2028-01-06', 'ATTIGLIANO', 70),
    ]

    def test_csv_alviano_settimane_ciclo_e_boundary(self):
        from collections import Counter
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'alviano-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 129)
        conteggi = Counter((int(r['fonte']), r['tipo']) for r in righe)
        self.assertEqual(conteggi, {
            (69, 'settimanale'): 53, (69, 'festivo'): 11,
            (70, 'settimanale'): 54, (70, 'festivo'): 11,
        })
        per_settimana = {}
        for r in righe:
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])
            if r['tipo'] != 'settimanale':
                continue
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            per_settimana.setdefault((r['inizio'], r['fine']), []).append(r)
        self.assertEqual(len(per_settimana), 106)
        duplicati = {k: v for k, v in per_settimana.items() if len(v) > 1}
        self.assertEqual(set(duplicati), {('2026-12-26', '2027-01-02')})
        items = duplicati[('2026-12-26', '2027-01-02')]
        self.assertEqual({int(r['fonte']) for r in items}, {69, 70})
        self.assertEqual({r['localita'] for r in items}, {'LUGNANO'})
        ordinate = sorted((items[0] for items in per_settimana.values()),
                          key=lambda r: r['inizio'])
        self.assertEqual(ordinate[0]['inizio'], '2025-12-27')
        self.assertEqual(ordinate[-1]['fine'], '2028-01-08')
        for precedente, corrente in zip(ordinate, ordinate[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = self.CICLO[(self.CICLO.index(precedente['localita']) + 1) % 5]
            self.assertEqual(corrente['localita'], attesa)
        self.assertFalse(any(r['inizio'] == '2027-06-03' for r in righe))
        boundary = [r for r in righe if r['inizio'] == '2027-06-05'
                    and r['tipo'] == 'settimanale']
        self.assertEqual(len(boundary), 1)
        self.assertEqual(boundary[0]['fine'], '2027-06-12')
        self.assertEqual(boundary[0]['localita'], 'GIOVE')

    def test_csv_alviano_tutte_le_festivita_e_duplicati(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'alviano-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            festive = [r for r in csv.DictReader(f) if r['tipo'] == 'festivo']
        attuali = sorted((r['inizio'], r['localita'], int(r['fonte'])) for r in festive)
        self.assertEqual(attuali, sorted(self.FESTIVE))
        self.assertEqual(len({(r['inizio'], r['localita']) for r in festive}), 21)
        self.assertEqual(len({r['inizio'] for r in festive}), 21)
        for r in festive:
            self.assertEqual(r['inizio'], r['fine'])
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])


class TestAlvianoDataset(unittest.TestCase):
    def test_copertura_ciclo_e_festivita_alviano(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'alviano-et-altri')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 127)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        note = ' '.join(ambito['note'])
        self.assertIn('FESTE INFRASETTIMANALI DALLE ORE 09 ALLE ORE 20', note)
        self.assertIn('GIOVE = GALENICA DR. NICOLA JEVA', note)
        turni = [t for t in dataset['turni'] if t['ambito'] == 'alviano-et-altri']
        self.assertEqual(len(turni), 127)
        self.assertEqual(Counter(t['tipo'] for t in turni),
                         {'settimanale': 106, 'festivo': 21})
        mapping = TestAlvianoStaging.MAPPING
        self.assertEqual({t['farmacie'][0]['nome'] for t in turni}, set(mapping.values()))
        settimanali = sorted((t for t in turni if t['tipo'] == 'settimanale'),
                             key=lambda t: t['inizio'])
        copertura = Counter()
        for t in settimanali:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(inizio.weekday(), 5)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-09:00 (da sabato a sabato)')
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 742)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 27))
        self.assertEqual(max(copertura), dt.date(2028, 1, 7))
        ciclo = [mapping[loc] for loc in TestAlvianoStaging.CICLO]
        for precedente, corrente in zip(settimanali, settimanali[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = ciclo[(ciclo.index(precedente['farmacie'][0]['nome']) + 1) % 5]
            self.assertEqual(corrente['farmacie'][0]['nome'], attesa)
        festive = [t for t in turni if t['tipo'] == 'festivo']
        self.assertEqual({t['inizio'] for t in festive},
                         {data for data, _, _ in TestAlvianoStaging.FESTIVE})
        for t in festive:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-20:00')

    def test_duplicati_nomi_e_boundary_alviano(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'alviano-et-altri')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'alviano-et-altri']
        settimanali = [t for t in turni if t['tipo'] == 'settimanale'
                       and t['inizio'] == '2026-12-26']
        self.assertEqual(len(settimanali), 1)
        self.assertEqual(settimanali[0]['farmacie'][0]['nome'],
                         'FARMAPUBBLISANITARIA LUGNANO IN TEVERINA')
        self.assertEqual(settimanali[0]['fonte'], ambito['fonti'][1]['url'])
        festivi = [t for t in turni if t['tipo'] == 'festivo'
                   and t['inizio'] == '2027-01-01']
        self.assertEqual(len(festivi), 1)
        self.assertEqual(festivi[0]['farmacie'][0]['nome'], 'DEL CASTELLO')
        self.assertEqual(festivi[0]['fonte'], ambito['fonti'][1]['url'])
        boundary = [t for t in turni if t['inizio'] == '2027-06-05'
                    and t['tipo'] == 'settimanale']
        self.assertEqual(len(boundary), 1)
        self.assertEqual(boundary[0]['fine'], '2027-06-12')
        self.assertEqual(boundary[0]['farmacie'][0]['nome'], 'GALENICA DR. NICOLA JEVA')
        self.assertFalse(any(t['inizio'] == '2027-06-03' for t in turni))
        nomi = {t['farmacie'][0]['nome'] for t in turni}
        self.assertNotIn('GIOVE ____', nomi)
        self.assertNotIn('_ __ ATTIGLIANO', nomi)


class TestFabroStaging(unittest.TestCase):
    MAPPING = {
        'FABRO': 'TEDESCHINI',
        'FICULLE': 'PROSPERINI',
        'MONTEGABBIONE': 'VALERI',
        'MONTELEONE': 'TRIPPETTA',
        'PARRANO': 'COMUNALE',
    }
    CICLO = ['FABRO', 'FICULLE', 'MONTELEONE', 'PARRANO', 'MONTEGABBIONE']
    ECCEZIONI = {
        ('2026-08-08', '2026-08-16'): 'MONTEGABBIONE',
        ('2026-08-16', '2026-08-22'): 'PARRANO',
        ('2027-11-27', '2027-12-05'): 'FICULLE',
        ('2027-12-05', '2027-12-11'): 'MONTEGABBIONE',
    }
    TRANSIZIONI = {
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
    FESTIVE = [
        ('2026-01-01', 'FABRO', 71),
        ('2026-01-06', 'FICULLE', 71),
        ('2026-04-06', 'MONTEGABBIONE', 71),
        ('2026-04-25', 'FICULLE', 71),
        ('2026-05-01', 'PARRANO', 71),
        ('2026-06-02', 'PARRANO', 71),
        ('2026-08-15', 'MONTEGABBIONE', 71),
        ('2026-11-01', 'MONTELEONE', 71),
        ('2026-12-08', 'FABRO', 71),
        ('2026-12-25', 'MONTELEONE', 71),
        ('2026-12-26', 'MONTELEONE', 71),
        ('2027-01-01', 'MONTEGABBIONE', 71),
        ('2027-01-01', 'MONTEGABBIONE', 72),
        ('2027-01-06', 'PARRANO', 72),
        ('2027-03-29', 'FICULLE', 72),
        ('2027-04-25', 'FABRO', 72),
        ('2027-05-01', 'FABRO', 72),
        ('2027-06-02', 'FICULLE', 72),
        ('2027-10-04', 'MONTELEONE', 72),
        ('2027-11-01', 'MONTEGABBIONE', 72),
        ('2027-12-08', 'MONTEGABBIONE', 72),
        ('2027-12-25', 'PARRANO', 72),
        ('2028-01-01', 'MONTELEONE', 72),
    ]

    def test_csv_fabro_settimane_rotazione_ed_eccezioni(self):
        from collections import Counter
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'fabro-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 128)
        conteggi = Counter((int(r['fonte']), r['tipo']) for r in righe)
        self.assertEqual(conteggi, {
            (71, 'settimanale'): 53, (71, 'festivo'): 12,
            (72, 'settimanale'): 52, (72, 'festivo'): 11,
        })
        per_settimana = {}
        for r in righe:
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])
            if r['tipo'] != 'settimanale':
                continue
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            chiave = (r['inizio'], r['fine'])
            if chiave in self.ECCEZIONI:
                self.assertEqual(r['localita'], self.ECCEZIONI[chiave])
            else:
                self.assertEqual(inizio.weekday(), 5)
                self.assertEqual(fine, inizio + dt.timedelta(days=7))
            per_settimana.setdefault(chiave, []).append(r)
        self.assertEqual(len(per_settimana), 105)
        self.assertTrue(all(len(items) == 1 for items in per_settimana.values()))
        ordinate = sorted((items[0] for items in per_settimana.values()),
                          key=lambda r: r['inizio'])
        self.assertEqual(ordinate[0]['inizio'], '2025-12-27')
        self.assertEqual(ordinate[-1]['fine'], '2028-01-01')
        rotture = 0
        for precedente, corrente in zip(ordinate, ordinate[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
            attesa = self.CICLO[(self.CICLO.index(precedente['localita']) + 1) % 5]
            if corrente['localita'] != attesa:
                rotture += 1
        self.assertEqual(rotture, 58)
        transizioni = Counter((a['localita'], b['localita'])
                              for a, b in zip(ordinate, ordinate[1:]))
        self.assertEqual(dict(transizioni), self.TRANSIZIONI)
        self.assertFalse(any(r['inizio'] == '2026-01-16' and r['tipo'] == 'settimanale'
                             for r in righe))
        boundary = [r for r in righe if r['inizio'] == '2026-01-10'
                    and r['tipo'] == 'settimanale']
        self.assertEqual(len(boundary), 1)
        self.assertEqual(boundary[0]['fine'], '2026-01-17')
        self.assertEqual(boundary[0]['localita'], 'MONTELEONE')

    def test_csv_fabro_tutte_le_festivita_e_duplicato(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'fabro-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            festive = [r for r in csv.DictReader(f) if r['tipo'] == 'festivo']
        attuali = sorted((r['inizio'], r['localita'], int(r['fonte'])) for r in festive)
        self.assertEqual(attuali, sorted(self.FESTIVE))
        self.assertEqual(len({(r['inizio'], r['localita']) for r in festive}), 22)
        self.assertEqual(len({r['inizio'] for r in festive}), 22)
        duplicato = [r for r in festive if r['inizio'] == '2027-01-01']
        self.assertEqual(len(duplicato), 2)
        self.assertEqual({int(r['fonte']) for r in duplicato}, {71, 72})
        self.assertEqual({r['localita'] for r in duplicato}, {'MONTEGABBIONE'})
        for r in festive:
            self.assertEqual(dt.date.fromisoformat(r['fine']),
                             dt.date.fromisoformat(r['inizio']) + dt.timedelta(days=1))
            self.assertEqual(self.MAPPING[r['localita']], r['farmacia'])


class TestFabroDataset(unittest.TestCase):
    def test_copertura_orari_e_rotazione_non_ciclica_fabro(self):
        import json
        from collections import Counter
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'fabro-et-altri')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 149)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertIn('MONTELEONE = TRIPPETTA', ' '.join(ambito['note']))
        turni = [t for t in dataset['turni'] if t['ambito'] == 'fabro-et-altri']
        self.assertEqual(len(turni), 149)
        self.assertEqual(Counter(t['tipo'] for t in turni),
                         {'settimanale': 105, 'festivo': 22, 'notturno': 22})
        mapping = TestFabroStaging.MAPPING
        self.assertEqual({t['farmacie'][0]['nome'] for t in turni}, set(mapping.values()))
        settimanali = sorted((t for t in turni if t['tipo'] == 'settimanale'),
                             key=lambda t: t['inizio'])
        copertura = Counter()
        for t in settimanali:
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            chiave = (t['inizio'], t['fine'])
            if chiave not in TestFabroStaging.ECCEZIONI:
                self.assertEqual(inizio.weekday(), 5)
                self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '20:00-20:00 (da sabato a sabato)')
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 735)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 27))
        self.assertEqual(max(copertura), dt.date(2027, 12, 31))
        for precedente, corrente in zip(settimanali, settimanali[1:]):
            self.assertEqual(corrente['inizio'], precedente['fine'])
        for t in (t for t in turni if t['tipo'] == 'festivo'):
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-20:00')
        for t in (t for t in turni if t['tipo'] == 'notturno'):
            self.assertEqual(dt.date.fromisoformat(t['fine']),
                             dt.date.fromisoformat(t['inizio']) + dt.timedelta(days=1))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '20:00-09:00 (fino al giorno successivo)')

    def test_duplicati_boundary_ed_eccezioni_fabro(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'fabro-et-altri')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'fabro-et-altri']
        for inizio, fine, nome in (
                ('2026-08-08', '2026-08-16', 'VALERI'),
                ('2026-08-16', '2026-08-22', 'COMUNALE'),
                ('2027-11-27', '2027-12-05', 'PROSPERINI'),
                ('2027-12-05', '2027-12-11', 'VALERI')):
            rows = [t for t in turni if t['tipo'] == 'settimanale' and t['inizio'] == inizio]
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]['fine'], fine)
            self.assertEqual(rows[0]['farmacie'][0]['nome'], nome)
        self.assertFalse(any(t['tipo'] == 'settimanale' and t['inizio'] == '2026-01-16'
                             for t in turni))
        duplicato = [t for t in turni if t['inizio'] == '2027-01-01'
                     and t['tipo'] in ('festivo', 'notturno')]
        self.assertEqual(len(duplicato), 2)
        self.assertEqual({t['tipo'] for t in duplicato}, {'festivo', 'notturno'})
        self.assertEqual({t['farmacie'][0]['nome'] for t in duplicato}, {'VALERI'})
        self.assertEqual({t['fonte'] for t in duplicato}, {ambito['fonti'][1]['url']})
        nomi = {t['farmacie'][0]['nome'] for t in turni}
        self.assertNotIn('FABRO ____', nomi)
        self.assertNotIn('PARRANO ____', nomi)
        self.assertNotIn('FICULLE __ _', nomi)


class TestCollescipoliStaging(unittest.TestCase):
    MAPPING = {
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
    CICLO = ['COLLESCIPOLI', 'VASCIGLIANO', 'STRONCONE']
    FESTIVE = [
        ('2026-01-01', 'COLLESCIPOLI', 73),
        ('2026-01-06', 'VASCIGLIANO', 73),
        ('2026-04-06', 'COLLESCIPOLI', 73),
        ('2026-04-25', 'VASCIGLIANO', 73),
        ('2026-05-01', 'STRONCONE', 73),
        ('2026-06-02', 'VASCIGLIANO', 73),
        ('2026-08-15', 'STRONCONE', 73),
        ('2026-12-08', 'VASCIGLIANO', 73),
        ('2026-12-25', 'COLLESCIPOLI', 73),
        ('2026-12-26', 'COLLESCIPOLI', 73),
        ('2027-01-06', 'OSPEDALE 2', 74),
        ('2027-03-29', 'STRONCONE', 74),
        ('2027-05-01', 'VASCIGLIANO', 74),
        ('2027-06-02', 'GRILLI', 74),
        ('2027-10-04', 'OSPEDALE 2', 74),
        ('2027-11-01', 'COLLESCIPOLI', 74),
        ('2027-12-08', 'SABBIONE', 74),
        ('2027-12-25', 'COMUNALE 6', 74),
        ('2028-01-01', 'VASCIGLIANO', 74),
    ]

    def carica(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'collescipoli-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            return list(csv.DictReader(f))

    def test_csv_collescipoli_notti_continue_e_senza_deviazioni(self):
        from collections import Counter
        righe = self.carica()
        self.assertEqual(len(righe), 125)
        self.assertEqual(Counter((int(r['fonte']), r['tipo']) for r in righe), {
            (73, 'notturno'): 53, (73, 'festivo'): 10,
            (74, 'notturno'): 53, (74, 'festivo'): 9,
        })
        notti = {}
        for r in righe:
            self.assertIn(r['tipo'], ('notturno', 'festivo'))
            self.assertEqual(self.MAPPING[r['nome_fonte']], r['farmacia'])
            if r['tipo'] != 'notturno':
                continue
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.weekday(), 0)
            if inizio == dt.date(2027, 12, 27):
                self.assertEqual(fine, dt.date(2027, 1, 3))
                self.assertEqual(r['fonte'], '74')
                fine = dt.date(2028, 1, 3)
            else:
                self.assertEqual(fine, inizio + dt.timedelta(days=7))
            notti.setdefault((inizio, fine), []).append(r)
        self.assertEqual(len(notti), 105)
        chiavi = sorted(notti)
        self.assertEqual(chiavi[0][0], dt.date(2025, 12, 29))
        self.assertEqual(chiavi[-1][1], dt.date(2028, 1, 3))
        duplicati = [items for items in notti.values() if len(items) > 1]
        self.assertEqual(len(duplicati), 1)
        self.assertEqual({int(r['fonte']) for r in duplicati[0]}, {73, 74})
        self.assertEqual({r['nome_fonte'] for r in duplicati[0]}, {'VASCIGLIANO'})
        self.assertEqual(duplicati[0][0]['inizio'], '2026-12-28')
        for precedente, corrente in zip(chiavi, chiavi[1:]):
            self.assertEqual(corrente[0], precedente[1])
            a = notti[precedente][0]['nome_fonte']
            b = notti[corrente][0]['nome_fonte']
            attesa = self.CICLO[(self.CICLO.index(a) + 1) % 3]
            self.assertEqual(b, attesa)

    def test_csv_collescipoli_festivita_e_conflitto_escluso(self):
        righe = self.carica()
        festive = [r for r in righe if r['tipo'] == 'festivo']
        attuali = sorted((r['inizio'], r['nome_fonte'], int(r['fonte'])) for r in festive)
        self.assertEqual(attuali, sorted(self.FESTIVE))
        self.assertEqual(len({r['inizio'] for r in festive}), 19)
        self.assertFalse(any(r['inizio'] == '2027-01-01' for r in righe
                             if r['tipo'] == 'festivo'))
        for r in festive:
            self.assertEqual(r['inizio'], r['fine'])


class TestCollescipoliDataset(unittest.TestCase):
    def carica(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'collescipoli-et-altri')
        turni = [t for t in dataset['turni'] if t['ambito'] == 'collescipoli-et-altri']
        return ambito, turni

    def test_copertura_orari_rotazione_e_solo_dati_univoci(self):
        from collections import Counter
        ambito, turni = self.carica()
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 124)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        note = ' '.join(ambito['note'])
        self.assertIn('DOMENICA', note)
        self.assertIn('01/01/2027', note)
        self.assertIn('conflitto', note)
        self.assertEqual(len(turni), 124)
        self.assertEqual(Counter(t['tipo'] for t in turni), {'notturno': 105, 'festivo': 19})
        notti = sorted((t for t in turni if t['tipo'] == 'notturno'), key=lambda t: t['inizio'])
        copertura = Counter()
        ciclo = ['COCCHI', 'BONIFAZI', 'BRANCALI']
        for i, t in enumerate(notti):
            inizio = dt.date.fromisoformat(t['inizio'])
            fine = dt.date.fromisoformat(t['fine'])
            self.assertEqual(inizio.weekday(), 0)
            self.assertEqual(fine, inizio + dt.timedelta(days=7))
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '20:00-09:00 (da lunedì a lunedì)')
            self.assertEqual(t['farmacie'][0]['nome'], ciclo[i % 3])
            d = inizio
            while d < fine:
                copertura[d] += 1
                d += dt.timedelta(days=1)
        self.assertEqual(len(copertura), 735)
        self.assertEqual(set(copertura.values()), {1})
        self.assertEqual(min(copertura), dt.date(2025, 12, 29))
        self.assertEqual(max(copertura), dt.date(2028, 1, 2))
        festive = [t for t in turni if t['tipo'] == 'festivo']
        self.assertEqual({t['inizio'] for t in festive},
                         {r[0] for r in TestCollescipoliStaging.FESTIVE})
        self.assertFalse(any(t['inizio'] == '2027-01-01' for t in festive))
        for t in festive:
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(t['orario'], '09:00-20:00')

    def test_duplicato_conflitto_e_refuso_collescipoli(self):
        ambito, turni = self.carica()
        duplicato = [t for t in turni if t['tipo'] == 'notturno'
                     and t['inizio'] == '2026-12-28']
        self.assertEqual(len(duplicato), 1)
        self.assertEqual(duplicato[0]['fine'], '2027-01-04')
        self.assertEqual(duplicato[0]['farmacie'][0]['nome'], 'BONIFAZI')
        self.assertEqual(duplicato[0]['fonte'], ambito['fonti'][1]['url'])
        self.assertFalse(any(t['tipo'] == 'festivo' and t['inizio'] == '2027-01-01'
                             for t in turni))
        ultima = [t for t in turni if t['tipo'] == 'notturno'
                  and t['inizio'] == '2027-12-27']
        self.assertEqual(len(ultima), 1)
        self.assertEqual(ultima[0]['fine'], '2028-01-03')
        self.assertEqual(ultima[0]['farmacie'][0]['nome'], 'BRANCALI')
        self.assertIn('refuso', ultima[0]['note'])
        self.assertFalse(any(t['tipo'] not in ('notturno', 'festivo') for t in turni))


class TestGualdoTadino2027Staging(unittest.TestCase):
    VOCAB = ['CAPECI', 'COMUNALE']
    DEVIAZIONI_DIURNO = {
        '2027-01-01', '2027-01-06', '2027-01-15', '2027-03-29',
        '2027-09-10', '2027-09-11', '2027-09-12', '2027-09-25',
        '2027-09-26', '2027-10-01', '2027-10-02', '2027-10-03',
        '2027-10-04', '2027-10-15', '2027-10-16', '2027-10-17',
        '2027-12-25',
    }
    DEVIAZIONI_NOTTURNO = DEVIAZIONI_DIURNO | {
        '2027-01-05', '2027-01-14', '2027-12-24', '2027-12-31',
    }
    DIVERGENTI = {
        '2027-01-05': ('CAPECI', 'COMUNALE'),
        '2027-01-14': ('COMUNALE', 'CAPECI'),
        '2027-12-24': ('CAPECI', 'COMUNALE'),
        '2027-12-31': ('COMUNALE', 'CAPECI'),
    }

    def test_csv_gualdo_tadino_2027_valido(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'gualdo-tadino-2027.csv'
        righe = carica_csv(str(percorso))
        self.assertEqual(len(righe), 365)
        self.assertEqual(righe[0]['data'], dt.date(2027, 1, 1))
        self.assertEqual(righe[-1]['data'], dt.date(2027, 12, 31))
        errori, rotture_notturno, avvisi = valida(
            righe, self.VOCAB, rotazione=self.VOCAB,
            diurno_quotidiano=True, rotazione_settimanale=True)
        solo_diurno = [{'data': r['data'], 'diurno': r['diurno'], 'notturno': ''}
                       for r in righe]
        errori_diurno, rotture_diurno, avvisi_diurno = valida(
            solo_diurno, self.VOCAB, rotazione=self.VOCAB,
            rotazione_settimanale=True, solo_diurno=True)
        self.assertFalse(errori + errori_diurno)
        self.assertFalse(avvisi + avvisi_diurno)
        self.assertEqual({r.split(':')[0] for r in rotture_diurno}, self.DEVIAZIONI_DIURNO)
        self.assertEqual({r.split(':')[0] for r in rotture_notturno}, self.DEVIAZIONI_NOTTURNO)
        self.assertEqual(len(rotture_diurno), 17)
        self.assertEqual(len(rotture_notturno), 21)
        divergenti = {r['data'].isoformat(): (r['diurno'], r['notturno'])
                      for r in righe if r['diurno'] != r['notturno']}
        self.assertEqual(divergenti, self.DIVERGENTI)


class TestGualdoTadino2027Dataset(unittest.TestCase):
    def test_copertura_gualdo_tadino_2027(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'gualdo-tadino')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertEqual(ambito['recordStrutturati'], 1460)
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        turni = [t for t in dataset['turni'] if t['ambito'] == 'gualdo-tadino']
        self.assertEqual(len(turni), 1460)
        per_giorno = {}
        for t in turni:
            anno = t['inizio'][:4]
            indice_fonte = 0 if anno == '2026' else 1
            self.assertEqual(t['fonte'], ambito['fonti'][indice_fonte]['url'])
            self.assertEqual(t['inizio'], t['fine'])
            self.assertTrue(t['fineInclusiva'])
            self.assertEqual(len(t['farmacie']), 1)
            per_giorno.setdefault(t['inizio'], {})[t['tipo']] = t['farmacie'][0]['nome']
        for anno in (2026, 2027):
            turni_anno = [t for t in turni if t['inizio'].startswith(str(anno))]
            self.assertEqual(len(turni_anno), 730)
            self.assertEqual(sum(1 for t in turni_anno if t['tipo'] == 'diurno'), 365)
            self.assertEqual(sum(1 for t in turni_anno if t['tipo'] == 'notturno'), 365)
            d = dt.date(anno, 1, 1)
            while d.year == anno:
                self.assertEqual(set(per_giorno[d.isoformat()]), {'diurno', 'notturno'})
                d += dt.timedelta(days=1)
        nomi = {f['nome'] for t in turni for f in t['farmacie']}
        self.assertTrue(nomi <= set(TestGualdoTadino2027Staging.VOCAB))
        for iso, (diurno, notturno) in TestGualdoTadino2027Staging.DIVERGENTI.items():
            self.assertEqual(per_giorno[iso]['diurno'], diurno, iso)
            self.assertEqual(per_giorno[iso]['notturno'], notturno, iso)
        self.assertEqual(per_giorno['2027-10-27'], {'diurno': 'CAPECI', 'notturno': 'CAPECI'})
        self.assertEqual(per_giorno['2027-12-02'], {'diurno': 'COMUNALE', 'notturno': 'COMUNALE'})


class TestCalviStaging(unittest.TestCase):
    ATTESI = [
        ('2026-01-01', '2026-01-15', 'GENOVESI'),
        ('2026-01-16', '2026-01-31', 'DE BELLA'),
        ('2026-02-01', '2026-02-15', 'GENOVESI'),
        ('2026-02-16', '2026-02-28', 'DE BELLA'),
        ('2026-03-01', '2026-03-15', 'GENOVESI'),
        ('2026-03-16', '2026-03-31', 'DE BELLA'),
        ('2026-04-01', '2026-04-15', 'GENOVESI'),
        ('2026-04-16', '2026-04-30', 'DE BELLA'),
        ('2026-05-01', '2026-05-15', 'GENOVESI'),
        ('2026-05-16', '2026-05-31', 'DE BELLA'),
        ('2026-06-01', '2026-06-15', 'GENOVESI'),
        ('2026-06-16', '2026-06-30', 'DE BELLA'),
        ('2026-07-01', '2026-07-15', 'GENOVESI'),
        ('2026-07-16', '2026-07-31', 'DE BELLA'),
        ('2026-08-01', '2026-08-15', 'GENOVESI'),
        ('2026-08-16', '2026-08-31', 'DE BELLA'),
        ('2026-09-01', '2026-09-15', 'GENOVESI'),
        ('2026-09-16', '2026-09-30', 'DE BELLA'),
        ('2026-10-01', '2026-10-15', 'GENOVESI'),
        ('2026-10-16', '2026-10-31', 'DE BELLA'),
        ('2026-11-01', '2026-11-15', 'GENOVESI'),
        ('2026-11-16', '2026-11-30', 'DE BELLA'),
        ('2026-12-01', '2026-12-15', 'GENOVESI'),
        ('2026-12-16', '2026-12-31', 'DE BELLA'),
    ]

    def test_csv_calvi_24_range_bisettimanali(self):
        import calendar
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'calvi-otricoli.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        self.assertEqual(len(righe), 24)
        attesi = [(r['inizio'], r['fine'], r['nome_fonte']) for r in righe]
        self.assertEqual(attesi, self.ATTESI)
        for r in righe:
            self.assertEqual(r['fonte'], '77')
            self.assertEqual(r['farmacia'], r['nome_fonte'])
            self.assertIn(r['nome_fonte'], ('GENOVESI', 'DE BELLA'))
            inizio = dt.date.fromisoformat(r['inizio'])
            fine = dt.date.fromisoformat(r['fine'])
            self.assertEqual(inizio.year, 2026)
            self.assertEqual(fine.year, 2026)
            if r['nome_fonte'] == 'GENOVESI':
                self.assertEqual(inizio.day, 1)
                self.assertEqual(fine.day, 15)
            else:
                self.assertEqual(inizio.day, 16)
                self.assertEqual(fine.day, calendar.monthrange(fine.year, fine.month)[1])
            self.assertEqual(inizio.month, fine.month)

    def test_csv_calvi_continuita_senza_gap(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'calvi-otricoli.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            righe = list(csv.DictReader(f))
        date_righe = sorted(
            (dt.date.fromisoformat(r['inizio']), dt.date.fromisoformat(r['fine']))
            for r in righe)
        self.assertEqual(date_righe[0][0], dt.date(2026, 1, 1))
        self.assertEqual(date_righe[-1][1], dt.date(2026, 12, 31))
        for (i0, f0), (i1, f1) in zip(date_righe, date_righe[1:]):
            self.assertEqual(i1, f0 + dt.timedelta(days=1))


class TestCalviDataset(unittest.TestCase):
    def test_dataset_calvi_2026_reperibilita(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'calvi-otricoli')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertEqual(ambito['recordStrutturati'], 48)
        note = ' '.join(ambito['note'])
        self.assertIn('NARNI', note)
        self.assertIn('reperibilità', note.lower())
        turni_2026 = [t for t in dataset['turni']
                      if t['ambito'] == 'calvi-otricoli' and t['inizio'].startswith('2026-')]
        self.assertEqual(len(turni_2026), 24)
        for t in turni_2026:
            self.assertEqual(t['tipo'], 'reperibilita')
            self.assertTrue(t['fineInclusiva'])
            self.assertIn('Narni', t['orario'])
            self.assertEqual(len(t['farmacie']), 1)
            self.assertIn(t['farmacie'][0]['nome'], ('GENOVESI', 'DE BELLA'))
        attesi = [(t['inizio'], t['fine'], t['farmacie'][0]['nome']) for t in turni_2026]
        self.assertEqual(attesi, TestCalviStaging.ATTESI)

    def test_dataset_calvi_2027_invariato(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        turni_2027 = [t for t in dataset['turni']
                      if t['ambito'] == 'calvi-otricoli' and t['inizio'].startswith('2027-')]
        self.assertEqual(len(turni_2027), 24)
        for t in turni_2027:
            self.assertEqual(t['tipo'], 'settimanale')
            self.assertFalse(t['fineInclusiva'])


class TestAlleronaStaging(unittest.TestCase):
    ATTESI = [
        ('2025-12-27', '2026-01-03', 'CASTEL GIORGIO'),
        ('2026-01-03', '2026-01-10', 'ALLERONA'),
        ('2026-01-10', '2026-01-17', 'CASTELVISCARDO'),
        ('2026-01-17', '2026-01-24', 'CASTEL GIORGIO'),
        ('2026-01-24', '2026-01-31', 'ALLERONA'),
        ('2026-01-31', '2026-02-07', 'CASTELVISCARDO'),
        ('2026-02-07', '2026-02-14', 'CASTEL GIORGIO'),
        ('2026-02-14', '2026-02-21', 'ALLERONA'),
        ('2026-02-21', '2026-02-28', 'CASTELVISCARDO'),
        ('2026-02-28', '2026-03-07', 'CASTEL GIORGIO'),
        ('2026-03-07', '2026-03-14', 'ALLERONA'),
        ('2026-03-14', '2026-03-21', 'CASTELVISCARDO'),
        ('2026-03-21', '2026-03-28', 'CASTEL GIORGIO'),
        ('2026-03-28', '2026-04-04', 'CASTELVISCARDO'),
        ('2026-04-04', '2026-04-11', 'ALLERONA'),
        ('2026-04-11', '2026-04-18', 'CASTEL GIORGIO'),
        ('2026-04-18', '2026-04-25', 'CASTELVISCARDO'),
        ('2026-04-25', '2026-05-02', 'ALLERONA'),
        ('2026-05-02', '2026-05-09', 'CASTEL GIORGIO'),
        ('2026-05-09', '2026-05-16', 'CASTELVISCARDO'),
        ('2026-05-16', '2026-05-23', 'ALLERONA'),
        ('2026-05-23', '2026-05-30', 'CASTEL GIORGIO'),
        ('2026-05-30', '2026-06-06', 'CASTELVISCARDO'),
        ('2026-06-06', '2026-06-13', 'ALLERONA'),
        ('2026-06-13', '2026-06-20', 'CASTEL GIORGIO'),
        ('2026-06-20', '2026-06-27', 'CASTELVISCARDO'),
        ('2026-06-27', '2026-07-04', 'ALLERONA'),
        ('2026-07-04', '2026-07-11', 'CASTEL GIORGIO'),
        ('2026-07-11', '2026-07-18', 'ALLERONA'),
        ('2026-07-18', '2026-07-25', 'CASTEL GIORGIO'),
        ('2026-07-25', '2026-08-01', 'CASTELVISCARDO'),
        ('2026-08-01', '2026-08-08', 'ALLERONA'),
        ('2026-08-08', '2026-08-15', 'CASTEL GIORGIO'),
        ('2026-08-15', '2026-08-22', 'CASTELVISCARDO'),
        ('2026-08-22', '2026-08-24', 'CASTEL GIORGIO'),
        ('2026-08-24', '2026-09-05', 'ALLERONA'),
        ('2026-09-05', '2026-09-12', 'CASTELVISCARDO'),
        ('2026-09-12', '2026-09-19', 'CASTEL GIORGIO'),
        ('2026-09-19', '2026-09-26', 'ALLERONA'),
        ('2026-09-26', '2026-10-03', 'CASTELVISCARDO'),
        ('2026-10-03', '2026-10-10', 'CASTEL GIORGIO'),
        ('2026-10-10', '2026-10-17', 'ALLERONA'),
        ('2026-10-17', '2026-10-24', 'CASTELVISCARDO'),
        ('2026-10-24', '2026-10-31', 'CASTEL GIORGIO'),
        ('2026-10-31', '2026-11-07', 'ALLERONA'),
        ('2026-11-07', '2026-11-14', 'CASTELVISCARDO'),
        ('2026-11-14', '2026-11-21', 'CASTEL GIORGIO'),
        ('2026-11-21', '2026-11-28', 'ALLERONA'),
        ('2026-11-28', '2026-12-05', 'CASTELVISCARDO'),
        ('2026-12-05', '2026-12-12', 'CASTEL GIORGIO'),
        ('2026-12-12', '2026-12-19', 'ALLERONA'),
        ('2026-12-19', '2026-12-26', 'CASTELVISCARDO'),
        ('2026-12-26', '2027-01-02', 'CASTEL GIORGIO'),
    ]
    ECCEZIONI = {
        ('2026-08-22', '2026-08-24'): 'CASTEL GIORGIO',
        ('2026-08-24', '2026-09-05'): 'ALLERONA',
    }

    def carica(self):
        percorso = ROOT / 'scripts' / 'dati_ocr' / 'allerona-et-altri.csv'
        with open(percorso, newline='', encoding='utf-8') as f:
            return list(csv.DictReader(f))

    def test_csv_allerona_53_settimane_continue(self):
        righe = self.carica()
        self.assertEqual(len(righe), 53)
        attesi = [(r['inizio'], r['fine'], r['nome_fonte']) for r in righe]
        self.assertEqual(attesi, self.ATTESI)
        for r in righe:
            self.assertEqual(r['fonte'], '75')
            self.assertEqual(r['farmacia'], r['nome_fonte'])
            self.assertIn(r['nome_fonte'], ('ALLERONA', 'CASTEL GIORGIO', 'CASTELVISCARDO'))

    def test_csv_allerona_continuita_e_eccezioni(self):
        righe = self.carica()
        date_righe = sorted(
            (dt.date.fromisoformat(r['inizio']), dt.date.fromisoformat(r['fine']),
             r['nome_fonte']) for r in righe)
        self.assertEqual(date_righe[0][0], dt.date(2025, 12, 27))
        self.assertEqual(date_righe[-1][1], dt.date(2027, 1, 2))
        for (i0, f0, _), (i1, f1, _) in zip(date_righe, date_righe[1:]):
            self.assertEqual(i1, f0)
        for (inizio, fine), nome in self.ECCEZIONI.items():
            d1 = dt.date.fromisoformat(inizio)
            d2 = dt.date.fromisoformat(fine)
            trovata = [r for r in date_righe if r[0] == d1 and r[1] == d2]
            self.assertEqual(len(trovata), 1)
            self.assertEqual(trovata[0][2], nome)

    def test_csv_allerona_profilo_rotazione(self):
        from collections import Counter
        righe = self.carica()
        nomi = [r['nome_fonte'] for r in righe]
        ciclo = ['CASTEL GIORGIO', 'ALLERONA', 'CASTELVISCARDO']
        rotture = sum(
            1 for a, b in zip(nomi, nomi[1:])
            if b != ciclo[(ciclo.index(a) + 1) % 3])
        self.assertEqual(rotture, 20)
        transizioni = Counter((a, b) for a, b in zip(nomi, nomi[1:]))
        self.assertEqual(dict(transizioni), {
            ('ALLERONA', 'CASTEL GIORGIO'): 7,
            ('ALLERONA', 'CASTELVISCARDO'): 10,
            ('CASTEL GIORGIO', 'ALLERONA'): 11,
            ('CASTEL GIORGIO', 'CASTELVISCARDO'): 7,
            ('CASTELVISCARDO', 'ALLERONA'): 6,
            ('CASTELVISCARDO', 'CASTEL GIORGIO'): 11,
        })


class TestAlleronaDataset(unittest.TestCase):
    def test_dataset_allerona_2026_settimanale(self):
        import json
        with open(ROOT / 'data' / 'turni.json') as f:
            dataset = json.load(f)
        ambito = next(a for a in dataset['ambiti'] if a['id'] == 'allerona-et-altri')
        self.assertEqual(ambito['stato'], 'strutturato')
        self.assertTrue(all(f['strutturato'] for f in ambito['fonti']))
        self.assertEqual(ambito['recordStrutturati'], 108)
        note = ' '.join(ambito['note'])
        self.assertIn('ORE 13', note)
        self.assertIn('ferie', note)
        turni_2026 = [t for t in dataset['turni']
                      if t['ambito'] == 'allerona-et-altri'
                      and t['fonte'].endswith('ALLERONA-(4).pdf.aspx')]
        self.assertEqual(len(turni_2026), 53)
        for t in turni_2026:
            self.assertEqual(t['tipo'], 'settimanale')
            self.assertFalse(t['fineInclusiva'])
            self.assertEqual(t['orario'], '13:00-13:00 (da sabato a sabato)')
            self.assertEqual(len(t['farmacie']), 1)
            self.assertIn(t['farmacie'][0]['nome'],
                          ('ALLERONA', 'CASTEL GIORGIO', 'CASTELVISCARDO'))
        attesi = [(t['inizio'], t['fine'], t['farmacie'][0]['nome']) for t in turni_2026]
        self.assertEqual(attesi, TestAlleronaStaging.ATTESI)


if __name__ == '__main__':
    unittest.main()
