"""Test di sicurezza della pipeline di estrazione (unittest, solo stdlib).

Uso: npm run test:py  (python3 -m unittest discover -s tests -p 'test_*.py')
"""
import datetime as dt
import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))

from fonti_util import path_relativo, url_fonte  # noqa: E402

BASE = 'https://www.umbria.federfarma.it'

# fixture minima per importare estrai_turni senza scaricare nulla
_WORK = tempfile.mkdtemp()
os.environ.setdefault('TURNI_WORK', _WORK)
(Path(_WORK) / 'links_full.json').write_text('[]')
import estrai_turni  # noqa: E402


class TestPathRelativo(unittest.TestCase):
    def test_path_relativi_validi_accettati(self):
        for href in [
            '/getattachment/Home/Servizi-al-cittadino/Turni-farmacie/x.pdf.aspx',
            '/getattachment/Turni-farmacie/DICEMBRE-2026.pdf.aspx',
            '/a',
        ]:
            self.assertTrue(path_relativo(href), href)

    def test_href_ostili_rifiutati(self):
        for href in [
            '@evil.com/getattachment/Turni-farmacie/x',       # userinfo
            'https://evil.com/getattachment/Turni-farmacie/x',  # scheme assoluto
            'http://evil.com/x',
            '//evil.com/getattachment/Turni-farmacie/x',      # protocol-relative
            '/\\evil.com/getattachment/Turni-farmacie/x',     # backslash
            '/getattachment/@evil.com/x',                     # @ nel path
            'javascript:alert(1)/getattachment/Turni-farmacie',
            'getattachment/Turni-farmacie/x',                 # non inizia con /
            '', None, 42,
        ]:
            self.assertFalse(path_relativo(href), repr(href))

    def test_url_fonte_valido(self):
        self.assertEqual(
            url_fonte(BASE, '/getattachment/Turni-farmacie/x.pdf.aspx'),
            BASE + '/getattachment/Turni-farmacie/x.pdf.aspx')

    def test_url_fonte_ostile_solleva_valueerror(self):
        for href in ['@evil.com/x', '//evil.com/x', 'https://evil.com/x', '/\\evil.com/x']:
            with self.assertRaises(ValueError, msg=href):
                url_fonte(BASE, href)

    def test_href_reali_del_dataset_tutti_validi(self):
        dataset = json.loads((ROOT / 'data' / 'turni.json').read_text())
        for ambito in dataset['ambiti']:
            for fonte in ambito['fonti']:
                path = fonte['url'][len(BASE):]
                self.assertTrue(path_relativo(path), fonte['url'])


class TestScriptSorgenti(unittest.TestCase):
    """Controlli statici sui tre script della pipeline."""

    SCRIPT = ['scarica_fonti.py', 'estrai_turni.py', 'assembla_dataset.py', 'dividi_dataset.py', 'fonti_util.py']

    def sorgenti(self):
        for nome in self.SCRIPT:
            yield nome, (ROOT / 'scripts' / nome).read_text()

    def test_nessuna_esissione_di_comandi_pericolosa(self):
        pattern = re.compile(r'shell\s*=\s*True|os\.system|\beval\s*\(|\bexec\s*\(|pickle|yaml\.load\s*\(')
        for nome, src in self.sorgenti():
            self.assertIsNone(pattern.search(src), nome)

    def test_subprocess_solo_con_argomenti_in_lista(self):
        for nome, src in self.sorgenti():
            for m in re.finditer(r'subprocess\.(?:run|call|Popen)\(([^)]*)', src):
                self.assertIn('[', m.group(1), f'{nome}: argomenti non in lista')

    def test_tutti_gli_script_usano_la_validazione_condivisa(self):
        for nome in ['scarica_fonti.py', 'estrai_turni.py', 'assembla_dataset.py']:
            src = (ROOT / 'scripts' / nome).read_text()
            self.assertIn('fonti_util', src, nome)
            self.assertNotIn("return BASE + LINKS[i]['url']", src, nome)

    def test_nessun_segreto_negli_script(self):
        pattern = re.compile(
            r'ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}'
            r'|-----BEGIN [A-Z ]*PRIVATE KEY-----')
        for nome, src in self.sorgenti():
            self.assertIsNone(pattern.search(src), nome)


class TestValidazioneRange(unittest.TestCase):
    def test_range_invertito_scartato_con_errore(self):
        prima = len(estrai_turni.OUT_TURN)
        entry = estrai_turni.add('ambito-test', '2027-12-27', '2027-01-03', 'notturno', [])
        self.assertIn('ErroreValidazione', entry)
        self.assertEqual(len(estrai_turni.OUT_TURN), prima, 'record invertito emesso')

    def test_correzioni_dei_refusi_documentate(self):
        d2, nota = estrai_turni.correggi_range(74, dt.date(2027, 12, 27), dt.date(2027, 1, 3))
        self.assertEqual(d2, dt.date(2028, 1, 3))
        self.assertTrue(nota)
        d2b, _ = estrai_turni.correggi_range(60, dt.date(2027, 12, 20), dt.date(2027, 1, 27))
        self.assertEqual(d2b, dt.date(2027, 12, 27))
        inedito, nota_vuota = estrai_turni.correggi_range(1, dt.date(2027, 1, 1), dt.date(2027, 1, 8))
        self.assertEqual(inedito, dt.date(2027, 1, 8))
        self.assertEqual(nota_vuota, '')

    def test_nessun_range_invertito_nel_dataset(self):
        dataset = json.loads((ROOT / 'data' / 'turni.json').read_text())
        for t in dataset['turni']:
            self.assertLessEqual(t['inizio'], t['fine'], t)


if __name__ == '__main__':
    unittest.main()
