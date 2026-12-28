import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))

from dividi_dataset import dividi_dataset  # noqa: E402


class TestDividiDataset(unittest.TestCase):
    def test_genera_indice_e_un_chunk_per_ambito(self):
        dataset = {
            'meta': {'generatoIl': '2026-12-28'},
            'ambiti': [
                {'id': 'narni', 'nome': 'Narni'},
                {'id': 'fornole-nera-montoro', 'nome': 'Fornole · Nera Montoro'},
            ],
            'turni': [
                {'ambito': 'narni', 'id': 'turno-1'},
                {'ambito': 'narni', 'id': 'turno-2'},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            dividi_dataset(dataset, tmp)
            data = Path(tmp) / 'data'
            indice = json.loads((data / 'indice.json').read_text(encoding='utf-8'))
            self.assertEqual(indice, {'meta': dataset['meta'], 'ambiti': dataset['ambiti']})
            for ambito in dataset['ambiti']:
                chunk = json.loads((data / 'ambiti' / f"{ambito['id']}.json").read_text(encoding='utf-8'))
                atteso = [t for t in dataset['turni'] if t['ambito'] == ambito['id']]
                self.assertEqual(chunk, atteso)

    def test_rimuove_i_chunk_di_ambiti_non_piu_presenti(self):
        dataset = {'meta': {}, 'ambiti': [{'id': 'narni', 'nome': 'Narni'}], 'turni': []}
        with tempfile.TemporaryDirectory() as tmp:
            ambiti = Path(tmp) / 'data' / 'ambiti'
            ambiti.mkdir(parents=True)
            obsoleto = ambiti / 'vecchio.json'
            obsoleto.write_text('[]', encoding='utf-8')
            dividi_dataset(dataset, tmp)
            self.assertFalse(obsoleto.exists())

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


if __name__ == '__main__':
    unittest.main()
