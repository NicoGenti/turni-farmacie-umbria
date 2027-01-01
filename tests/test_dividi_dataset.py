import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))

from dividi_dataset import dividi_dataset  # noqa: E402

COMUNE_NARNI = {
    'codice': '055045', 'nome': 'Narni', 'provincia': 'TR',
    'slug': 'narni', 'ambitoId': 'narni',
}
COMUNE_SENZA_ZONA = {
    'codice': '054039', 'nome': 'Polino', 'provincia': 'PG',
    'slug': 'polino', 'ambitoId': None,
}


def dataset_minimale():
    return {
        'meta': {'generatoIl': '2026-12-28'},
        'ambiti': [{'id': 'narni', 'nome': 'Narni'}],
        'turni': [{'ambito': 'narni', 'id': 'turno-1', 'annoRiferimento': 2026}],
    }


class TestDividiDataset(unittest.TestCase):
    def test_genera_indice_e_un_chunk_per_ambito(self):
        dataset = {
            'meta': {'generatoIl': '2026-12-28'},
            'ambiti': [
                {'id': 'narni', 'nome': 'Narni'},
                {'id': 'fornole-nera-montoro', 'nome': 'Fornole · Nera Montoro'},
            ],
            'turni': [
                {'ambito': 'narni', 'id': 'turno-1', 'annoRiferimento': 2026},
                {'ambito': 'narni', 'id': 'turno-2', 'annoRiferimento': 2026},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            dividi_dataset(dataset, tmp)
            data = Path(tmp) / 'data'
            indice = json.loads((data / 'indice.json').read_text(encoding='utf-8'))
            self.assertEqual(indice['meta'], dataset['meta'])
            for ambito, atteso_indice in zip(dataset['ambiti'], indice['ambiti']):
                self.assertEqual({k: v for k, v in atteso_indice.items() if k != 'chunk'}, ambito)
                self.assertEqual(atteso_indice['chunk'], [ambito['id']])
                chunk = json.loads((data / 'ambiti' / f"{ambito['id']}.json").read_text(encoding='utf-8'))
                atteso = [t for t in dataset['turni'] if t['ambito'] == ambito['id']]
                self.assertEqual(chunk, atteso)

    def test_suddivide_per_anno_quando_supera_la_soglia(self):
        turni = [
            {'ambito': 'narni', 'id': f'turno-{i}', 'annoRiferimento': 2026, 'dati': 'x' * 100}
            for i in range(50)
        ] + [
            {'ambito': 'narni', 'id': f'turno-{i}', 'annoRiferimento': 2027, 'dati': 'x' * 100}
            for i in range(50, 100)
        ]
        dataset = {
            'meta': {},
            'ambiti': [{'id': 'narni', 'nome': 'Narni'}],
            'turni': turni,
        }
        with tempfile.TemporaryDirectory() as tmp:
            dividi_dataset(dataset, tmp, soglia_chunk_byte=2000)
            data = Path(tmp) / 'data'
            indice = json.loads((data / 'indice.json').read_text(encoding='utf-8'))
            self.assertEqual(indice['ambiti'][0]['chunk'], ['narni-2026', 'narni-2027'])
            chunk_2026 = json.loads((data / 'ambiti' / 'narni-2026.json').read_text(encoding='utf-8'))
            chunk_2027 = json.loads((data / 'ambiti' / 'narni-2027.json').read_text(encoding='utf-8'))
            self.assertEqual(len(chunk_2026), 50)
            self.assertEqual(len(chunk_2027), 50)
            self.assertTrue(all(t['annoRiferimento'] == 2026 for t in chunk_2026))
            self.assertTrue(all(t['annoRiferimento'] == 2027 for t in chunk_2027))
            self.assertFalse((data / 'ambiti' / 'narni.json').exists())

    def test_non_suddivide_quando_sotto_la_soglia(self):
        dataset = {
            'meta': {},
            'ambiti': [{'id': 'narni', 'nome': 'Narni'}],
            'turni': [
                {'ambito': 'narni', 'id': 'turno-1', 'annoRiferimento': 2026},
                {'ambito': 'narni', 'id': 'turno-2', 'annoRiferimento': 2027},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            dividi_dataset(dataset, tmp, soglia_chunk_byte=100_000)
            data = Path(tmp) / 'data'
            indice = json.loads((data / 'indice.json').read_text(encoding='utf-8'))
            self.assertEqual(indice['ambiti'][0]['chunk'], ['narni'])
            self.assertTrue((data / 'ambiti' / 'narni.json').exists())
            self.assertFalse((data / 'ambiti' / 'narni-2026.json').exists())

    def test_rimuove_i_chunk_di_ambiti_non_piu_presenti(self):
        dataset = {'meta': {}, 'ambiti': [{'id': 'narni', 'nome': 'Narni'}], 'turni': []}
        with tempfile.TemporaryDirectory() as tmp:
            ambiti = Path(tmp) / 'data' / 'ambiti'
            ambiti.mkdir(parents=True)
            obsoleto = ambiti / 'vecchio.json'
            obsoleto.write_text('[]', encoding='utf-8')
            obsoleto_anno = ambiti / 'narni-2025.json'
            obsoleto_anno.write_text('[]', encoding='utf-8')
            dividi_dataset(dataset, tmp)
            self.assertFalse(obsoleto.exists())
            self.assertFalse(obsoleto_anno.exists())

    def test_rifiuta_un_turno_con_ambito_sconosciuto(self):
        dataset = {
            'meta': {},
            'ambiti': [{'id': 'narni', 'nome': 'Narni'}],
            'turni': [{'ambito': 'atlantide', 'id': 'turno-1'}],
        }
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                dividi_dataset(dataset, tmp)

    def test_rifiuta_un_id_ambito_non_valido(self):
        dataset = {
            'meta': {},
            'ambiti': [{'id': '../esterno', 'nome': 'Non valido'}],
            'turni': [],
        }
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                dividi_dataset(dataset, tmp)

    def test_comuni_da_file_vengono_inclusi_nell_indice(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp) / 'data'
            data.mkdir()
            comuni = [COMUNE_NARNI, COMUNE_SENZA_ZONA]
            (data / 'comuni-istat.json').write_text(
                json.dumps(comuni, ensure_ascii=False), encoding='utf-8')
            dividi_dataset(dataset_minimale(), tmp)
            indice = json.loads((data / 'indice.json').read_text(encoding='utf-8'))
            self.assertEqual(indice['comuni'], comuni)

    def test_senza_file_comuni_l_indice_ha_lista_vuota(self):
        with tempfile.TemporaryDirectory() as tmp:
            dividi_dataset(dataset_minimale(), tmp)
            indice = json.loads(
                (Path(tmp) / 'data' / 'indice.json').read_text(encoding='utf-8'))
            self.assertEqual(indice['comuni'], [])

    def test_rifiuta_un_comune_con_ambito_sconosciuto(self):
        comune = {**COMUNE_NARNI, 'ambitoId': 'atlantide'}
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                dividi_dataset(dataset_minimale(), tmp, comuni=[comune])

    def test_rifiuta_un_comune_con_provincia_incoerente(self):
        comune = {**COMUNE_NARNI, 'provincia': 'PG'}
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                dividi_dataset(dataset_minimale(), tmp, comuni=[comune])

    def test_rifiuta_slug_comune_duplicati(self):
        duplicato = {**COMUNE_NARNI, 'codice': '055046', 'nome': 'Altro'}
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                dividi_dataset(dataset_minimale(), tmp, comuni=[COMUNE_NARNI, duplicato])


if __name__ == '__main__':
    unittest.main()
