"""Test del tool CLI di import amministrato dei turni (unittest, solo stdlib).

Uso: npm run test:py  (python3 -m unittest discover -s tests -p 'test_*.py')

I criteri di accettazione derivano dalla issue #25 (percorso CLI minimo,
vedi PROJECT_PROFILE.md).
"""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))

import importa_turni as it  # noqa: E402


def record_valido(**override):
    r = {
        'tipo': 'festivo',
        'inizio': '2026-01-06',
        'fine': '2026-01-07',
        'farmacie': [{'nome': 'PALLOTTA'}],
    }
    r.update(override)
    return r


def doc_json(*turni, **extra):
    d = {'ambito': 'narni', 'anno': 2026, 'turni': list(turni)}
    d.update(extra)
    return json.dumps(d)


class TestParseJsonCanonico(unittest.TestCase):
    def parse(self, testo, **kw):
        return it.parse_documento_json(testo, **kw)

    def test_record_minimo_normalizzato_con_default(self):
        record, errori, _meta = self.parse(doc_json(record_valido()))
        self.assertEqual(errori, [])
        self.assertEqual(len(record), 1)
        r = record[0]
        self.assertIsNone(r['id'])
        self.assertEqual(r['tipo'], 'festivo')
        self.assertEqual(r['inizio'], '2026-01-06')
        self.assertEqual(r['fine'], '2026-01-07')
        self.assertFalse(r['fineInclusiva'])
        self.assertEqual(r['orario'], '')
        self.assertEqual(r['note'], '')
        self.assertEqual(r['fonte'], '')
        self.assertEqual(r['farmacie'], [{'nome': 'PALLOTTA'}])

    def test_ambito_e_anno_del_documento_letti(self):
        _record, errori, meta = self.parse(doc_json(record_valido()))
        self.assertEqual(errori, [])
        self.assertEqual(meta['ambito'], 'narni')
        self.assertEqual(meta['anno'], 2026)

    def test_farmacie_con_ruolo_indirizzo_telefono_preservati_in_ordine(self):
        r = record_valido(farmacie=[
            {'nome': 'CAMILLI', 'ruolo': 'turno', 'indirizzo': 'Via Roma 1', 'telefono': '0744'},
            {'nome': 'BONIFAZI', 'ruolo': 'appoggio'},
        ])
        record, errori, _ = self.parse(doc_json(r))
        self.assertEqual(errori, [])
        self.assertEqual(record[0]['farmacie'], [
            {'nome': 'CAMILLI', 'ruolo': 'turno', 'indirizzo': 'Via Roma 1', 'telefono': '0744'},
            {'nome': 'BONIFAZI', 'ruolo': 'appoggio'},
        ])

    def test_campi_opzionali_vuoti_omessi_nelle_farmacie(self):
        r = record_valido(farmacie=[{'nome': '  ROSSI  ', 'indirizzo': '  ', 'telefono': ''}])
        record, errori, _ = self.parse(doc_json(r))
        self.assertEqual(errori, [])
        self.assertEqual(record[0]['farmacie'], [{'nome': 'ROSSI'}])

    def test_tipo_non_ammesso_errore(self):
        _r, errori, _m = self.parse(doc_json(record_valido(tipo='straordinario')))
        self.assertTrue(any('tipo' in e for e in errori))

    def test_tutti_i_tipi_del_sito_ammessi(self):
        for tipo in ['festivo', 'diurno', 'settimanale', 'diurno_continuato',
                     'diurno_notturno', 'reperibilita', 'notturno', 'supporto']:
            _r, errori, _m = self.parse(doc_json(record_valido(tipo=tipo)))
            self.assertEqual(errori, [], tipo)

    def test_date_non_iso_errore(self):
        for inizio, fine in [('06/01/2026', '2026-01-07'), ('2026-02-30', '2026-03-01'),
                             ('2026-01-06', 'non-data')]:
            _r, errori, _m = self.parse(
                doc_json(record_valido(inizio=inizio, fine=fine)))
            self.assertTrue(errori, (inizio, fine))

    def test_range_invertito_errore(self):
        _r, errori, _m = self.parse(
            doc_json(record_valido(inizio='2026-01-07', fine='2026-01-06')))
        self.assertTrue(any('inizio' in e for e in errori))

    def test_farmacie_vuote_errore(self):
        _r, errori, _m = self.parse(doc_json(record_valido(farmacie=[])))
        self.assertTrue(any('farmacie' in e for e in errori))

    def test_farmacia_senza_nome_errore(self):
        _r, errori, _m = self.parse(
            doc_json(record_valido(farmacie=[{'indirizzo': 'Via Roma'}])))
        self.assertTrue(any('nome' in e for e in errori))

    def test_fonte_vuota_ammessa(self):
        _r, errori, _m = self.parse(doc_json(record_valido(fonte='')))
        self.assertEqual(errori, [])

    def test_fonte_host_ufficiale_ammessa(self):
        _r, errori, _m = self.parse(doc_json(record_valido(
            fonte='https://www.umbria.federfarma.it/getattachment/turni.pdf.aspx')))
        self.assertEqual(errori, [])

    def test_fonte_host_non_ufficiale_errore(self):
        for fonte in ['https://evil.example.com/x.pdf',
                      'https://www.umbria.federfarma.it@evil.example.com/x',
                      'http://www.umbria.federfarma.it/x']:
            _r, errori, _m = self.parse(doc_json(record_valido(fonte=fonte)))
            self.assertTrue(any('fonte' in e for e in errori), fonte)

    def test_id_uuid_valido_accettato(self):
        _id = '123e4567-e89b-42d3-a456-426614174000'
        record, errori, _m = self.parse(doc_json(record_valido(id=_id)))
        self.assertEqual(errori, [])
        self.assertEqual(record[0]['id'], _id)

    def test_id_non_uuid_errore(self):
        _r, errori, _m = self.parse(doc_json(record_valido(id='T1')))
        self.assertTrue(any('id' in e for e in errori))

    def test_campo_sconosciuto_errore(self):
        _r, errori, _m = self.parse(doc_json(record_valido(fine_inclusiva=True)))
        self.assertTrue(any('sconosciuto' in e for e in errori))

    def test_fine_inclusiva_true_preservato(self):
        record, errori, _m = self.parse(doc_json(record_valido(fineInclusiva=True)))
        self.assertEqual(errori, [])
        self.assertTrue(record[0]['fineInclusiva'])

    def test_turni_mancante_errore(self):
        _r, errori, _m = self.parse(json.dumps({'ambito': 'narni'}))
        self.assertTrue(errori)

    def test_json_non_valido_errore(self):
        _r, errori, _m = self.parse('{non json')
        self.assertTrue(errori)

    def test_limite_numero_record(self):
        molti = [record_valido() for _ in range(5)]
        _r, errori, _m = self.parse(doc_json(*molti), max_record=3)
        self.assertTrue(any('limite' in e for e in errori))


def dataset_fixture(turni, ambito='narni'):
    return {
        'meta': {'generatoIl': '2026-12-28', 'fonte': it.HOST_FONTE,
                 'descrizione': 'fit', 'disclaimer': 'fit'},
        'ambiti': [{'id': ambito, 'nome': 'Narni', 'comuni': ['Narni'],
                    'provincia': 'TR', 'stato': 'strutturato',
                    'recordStrutturati': len(turni), 'note': [], 'fonti': []}],
        'turni': turni,
    }


def turno_esistente(**override):
    """Record nel formato di data/turni.json (senza id/annoRiferimento)."""
    t = {
        'ambito': 'narni',
        'inizio': '2026-01-06',
        'fine': '2026-01-07',
        'tipo': 'festivo',
        'orario': '08:30-08:30',
        'farmacie': [{'nome': 'PALLOTTA'}],
        'note': '',
        'fonte': it.HOST_FONTE + 'getattachment/NARNI.pdf.aspx',
        'fineInclusiva': False,
    }
    t.update(override)
    return t


class TestMigrazione(unittest.TestCase):
    def test_assegna_id_e_anno_a_tutti_i_record(self):
        ds = dataset_fixture([turno_esistente(), turno_esistente(inizio='2026-04-06',
                                                                  fine='2026-04-07')])
        out = it.migra_dataset(ds)
        for t in out['turni']:
            self.assertTrue(it._uuid_valido(t['id']))
            self.assertEqual(t['annoRiferimento'], 2026)

    def test_chiavi_naturali_coincidenti_ottiengono_id_distinti(self):
        # caso Allerona: stesso ambito/tipo/periodo/farmacia, orario diverso
        ds = dataset_fixture([
            turno_esistente(orario='13:00-13:00'),
            turno_esistente(orario='09:00-09:00'),
        ], ambito='allerona-et-altri')
        for t in ds['turni']:
            t['ambito'] = 'allerona-et-altri'
        out = it.migra_dataset(ds)
        ids = [t['id'] for t in out['turni']]
        self.assertEqual(len(set(ids)), 2, 'record distinti non devono essere fusi')
        self.assertEqual(len(out['turni']), 2)

    def test_stesse_date_farmacie_diverse_id_distinti(self):
        # caso Assisi/Narni: stesso periodo, farmacie diverse
        ds = dataset_fixture([
            turno_esistente(farmacie=[{'nome': 'COMUNALE'}]),
            turno_esistente(farmacie=[{'nome': 'ROSSI'}]),
        ])
        out = it.migra_dataset(ds)
        self.assertEqual(len({t['id'] for t in out['turni']}), 2)

    def test_id_univoci_nell_ambito_su_tutto_il_dataset(self):
        turni = [turno_esistente(inizio=f'2026-01-{d:02d}', fine=f'2026-01-{d:02d}')
                 for d in range(1, 29)]
        out = it.migra_dataset(dataset_fixture(turni))
        ids = [t['id'] for t in out['turni']]
        self.assertEqual(len(ids), len(set(ids)))

    def test_idempotente(self):
        ds = dataset_fixture([turno_esistente(), turno_esistente(orario='09:00-09:00')])
        una = it.migra_dataset(ds)
        due = it.migra_dataset(una)
        self.assertEqual(json.dumps(una, sort_keys=True), json.dumps(due, sort_keys=True))

    def test_riproducibile_tra_copie(self):
        ds = dataset_fixture([turno_esistente(), turno_esistente(orario='09:00-09:00')])
        a = it.migra_dataset(json.loads(json.dumps(ds)))
        b = it.migra_dataset(json.loads(json.dumps(ds)))
        self.assertEqual([t['id'] for t in a['turni']], [t['id'] for t in b['turni']])

    def test_anno_riferimento_e_l_anno_di_inizio_anche_cross_year(self):
        ds = dataset_fixture([turno_esistente(inizio='2025-12-27', fine='2026-01-03',
                                              tipo='settimanale')])
        out = it.migra_dataset(ds)
        self.assertEqual(out['turni'][0]['annoRiferimento'], 2025)

    def test_id_esistente_preservato(self):
        esistente = '123e4567-e89b-42d3-a456-426614174000'
        ds = dataset_fixture([turno_esistente(id=esistente, annoRiferimento=2026)])
        out = it.migra_dataset(ds)
        self.assertEqual(out['turni'][0]['id'], esistente)
        self.assertEqual(out['turni'][0]['annoRiferimento'], 2026)

    def test_stato_misto_id_esistente_e_mancante_stessa_chiave(self):
        # record A già migrato (indice 0), record B senza id, stessa chiave
        # naturale: B deve ricevere l'id che una migrazione completa
        # assegnerebbe (indice 1), senza collisioni
        ds = dataset_fixture([turno_esistente(orario='13:00-13:00'),
                              turno_esistente(orario='09:00-09:00')])
        completo = it.migra_dataset(json.loads(json.dumps(ds)))
        id_atteso_b = completo['turni'][1]['id']
        misto = json.loads(json.dumps(ds))
        misto['turni'][0] = dict(completo['turni'][0])  # A con id già assegnato
        out = it.migra_dataset(misto)
        self.assertEqual(out['turni'][1]['id'], id_atteso_b)
        self.assertEqual(len({t['id'] for t in out['turni']}), 2)
        self.assertEqual(it.valida_dataset(out), [])

    def test_campi_e_ordine_dei_record_preservati(self):
        ds = dataset_fixture([turno_esistente(note='nota', orario='09:00-20:00')])
        out = it.migra_dataset(ds)
        t = out['turni'][0]
        for campo in ('ambito', 'inizio', 'fine', 'tipo', 'orario', 'farmacie',
                      'note', 'fonte', 'fineInclusiva'):
            self.assertEqual(t[campo], ds['turni'][0][campo], campo)
        self.assertEqual(out['ambiti'], ds['ambiti'])
        self.assertEqual(out['meta'], ds['meta'])


def norm(*records):
    """Normalizza record canonici tramite il parser (seam reale del tool)."""
    record, errori, _meta = it.parse_documento_json(doc_json(*records))
    assert not errori, errori
    return record


FONTE_NARNI = it.HOST_FONTE + 'getattachment/NARNI.pdf.aspx'


def record_uguale(**override):
    """Record in ingresso identico al fixture turno_esistente di default."""
    r = record_valido(orario='08:30-08:30', fonte=FONTE_NARNI)
    r.update(override)
    return r


class TestPreview(unittest.TestCase):
    def setUp(self):
        self.esistente = turno_esistente()
        self.esistente['id'] = '111e4567-e89b-42d3-a456-426614174000'
        self.esistente['annoRiferimento'] = 2026
        self.ds = dataset_fixture([self.esistente])

    def preview(self, record, ds=None, anno=2026):
        return it.calcola_preview(ds or self.ds, record, 'narni', anno)

    def test_record_nuovo_e_aggiunto_con_id_nuovo(self):
        azioni = self.preview(norm(record_valido(inizio='2026-05-01', fine='2026-05-02')))
        self.assertEqual(azioni[0]['azione'], 'aggiunto')
        self.assertTrue(it._uuid_valido(azioni[0]['id']))

    def test_record_identico_e_invariato_e_propone_id(self):
        azioni = self.preview(norm(record_uguale()))
        self.assertEqual(azioni[0]['azione'], 'invariato')
        self.assertEqual(azioni[0]['id'], self.esistente['id'])
        self.assertIn(self.esistente['id'], azioni[0]['messaggio'])

    def test_orario_modificato_riconosciuto_senza_id(self):
        azioni = self.preview(norm(record_uguale(orario='09:00-13:00')))
        self.assertEqual(azioni[0]['azione'], 'modificato')
        self.assertEqual(azioni[0]['diff'], ['orario'])
        self.assertEqual(azioni[0]['id'], self.esistente['id'])

    def test_modifica_con_id_aggiorna_lo_stesso_record(self):
        r = record_uguale(id=self.esistente['id'], note='nota nuova',
                          farmacie=[{'nome': 'NUOVA FARMACIA'}])
        azioni = self.preview(norm(r))
        self.assertEqual(azioni[0]['azione'], 'modificato')
        self.assertEqual(azioni[0]['id'], self.esistente['id'])
        self.assertIn('note', azioni[0]['diff'])
        self.assertIn('farmacie', azioni[0]['diff'])

    def test_chiave_naturale_ambigua_errore(self):
        secondo = dict(self.esistente)
        secondo['id'] = '222e4567-e89b-42d3-a456-426614174000'
        secondo['orario'] = '09:00-09:00'
        ds = dataset_fixture([self.esistente, secondo])
        azioni = self.preview(norm(record_uguale()), ds=ds)
        self.assertEqual(azioni[0]['azione'], 'errore')
        self.assertIn('ambigua', azioni[0]['messaggio'])

    def test_id_di_altro_ambito_errore(self):
        altro = turno_esistente(ambito='terni')
        altro['id'] = '333e4567-e89b-42d3-a456-426614174000'
        altro['annoRiferimento'] = 2026
        ds = dataset_fixture([self.esistente, altro])
        ds['ambiti'].append(dict(ds['ambiti'][0], id='terni'))
        azioni = self.preview(norm(record_valido(id=altro['id'])), ds=ds)
        self.assertEqual(azioni[0]['azione'], 'errore')
        self.assertIn('ambito', azioni[0]['messaggio'])

    def test_duplicato_nel_file_stessa_chiave_naturale_errore(self):
        azioni = self.preview(norm(record_valido(inizio='2026-05-01', fine='2026-05-02'),
                                   record_valido(inizio='2026-05-01', fine='2026-05-02')))
        errori = [a for a in azioni if a['azione'] == 'errore']
        self.assertTrue(errori)
        self.assertIn('duplicat', errori[0]['messaggio'])

    def test_stesso_id_due_volte_nel_file_errore(self):
        _id = '444e4567-e89b-42d3-a456-426614174000'
        azioni = self.preview(norm(record_valido(id=_id, inizio='2026-05-01', fine='2026-05-02'),
                                   record_valido(id=_id, inizio='2026-06-01', fine='2026-06-02')))
        errori = [a for a in azioni if a['azione'] == 'errore']
        self.assertTrue(errori)

    def test_cross_year_da_due_file_nessun_duplicato(self):
        cross = turno_esistente(inizio='2026-12-26', fine='2027-01-02',
                                tipo='settimanale')
        cross['id'] = '555e4567-e89b-42d3-a456-426614174000'
        cross['annoRiferimento'] = 2026
        ds = dataset_fixture([cross])
        azioni = self.preview(norm(record_uguale(inizio='2026-12-26', fine='2027-01-02',
                                                 tipo='settimanale')), ds=ds, anno=2027)
        self.assertEqual(azioni[0]['azione'], 'invariato')
        self.assertEqual(azioni[0]['id'], cross['id'])
        self.assertIn('2026', azioni[0]['messaggio'])  # ownership: anno di inizio

    def test_ownership_cross_year_mostrata_per_record_nuovo(self):
        azioni = self.preview(norm(record_valido(inizio='2026-12-26', fine='2027-01-02',
                                                 tipo='settimanale')), anno=2027)
        self.assertEqual(azioni[0]['azione'], 'aggiunto')
        self.assertIn('appartiene al 2026', azioni[0]['messaggio'])


class TestEsistenza(unittest.TestCase):
    def test_conteggio_e_ultimo_import_per_ambito_anno(self):
        t1 = turno_esistente()
        t1['id'] = '111e4567-e89b-42d3-a456-426614174000'
        t1['annoRiferimento'] = 2026
        t2 = turno_esistente(inizio='2027-01-06', fine='2027-01-07')
        t2['id'] = '222e4567-e89b-42d3-a456-426614174000'
        t2['annoRiferimento'] = 2027
        ds = dataset_fixture([t1, t2])
        storico = {'importi': [{'id': 'imp1', 'data': '2026-01-01T00:00:00+00:00',
                                'ambito': 'narni', 'anno': 2026,
                                'file': {'nome': 'turni2026.json', 'sha256': 'abc'},
                                'conteggi': {'aggiunti': 1, 'modificati': 0,
                                             'invariati': 0, 'errori': 0}}]}
        info = it.controlla_esistenza(ds, storico, 'narni', 2026)
        self.assertEqual(info['recordEsistenti'], 1)
        self.assertEqual(info['ultimoImport']['file']['nome'], 'turni2026.json')
        info27 = it.controlla_esistenza(ds, storico, 'narni', 2027)
        self.assertEqual(info27['recordEsistenti'], 1)
        self.assertIsNone(info27['ultimoImport'])


class TestApplicaAzioni(unittest.TestCase):
    def setUp(self):
        self.esistente = turno_esistente()
        self.esistente['id'] = '111e4567-e89b-42d3-a456-426614174000'
        self.esistente['annoRiferimento'] = 2026
        self.ds = dataset_fixture([self.esistente])

    def test_reimport_stesso_file_zero_modifiche_nessun_duplicato(self):
        record, errori, _ = it.parse_documento_json(doc_json(record_uguale()))
        self.assertEqual(errori, [])
        azioni = it.calcola_preview(self.ds, record, 'narni', 2026)
        out = it.applica_azioni(self.ds, azioni, 'narni', 2026)
        self.assertEqual(len(out['turni']), 1)
        # seconda importazione dello stesso file
        azioni2 = it.calcola_preview(out, record, 'narni', 2026)
        conteggi = it.conteggia_azioni(azioni2)
        self.assertEqual(conteggi['aggiunti'], 0)
        self.assertEqual(conteggi['modificati'], 0)
        self.assertEqual(conteggi['invariati'], 1)
        out2 = it.applica_azioni(out, azioni2, 'narni', 2026)
        self.assertEqual(len(out2['turni']), 1)

    def test_nuovo_turno_non_altera_gli_altri_anni(self):
        altro_anno = turno_esistente(inizio='2027-01-06', fine='2027-01-07')
        altro_anno['id'] = '222e4567-e89b-42d3-a456-426614174000'
        altro_anno['annoRiferimento'] = 2027
        ds = dataset_fixture([self.esistente, altro_anno])
        record, _, _ = it.parse_documento_json(
            doc_json(record_valido(inizio='2026-05-01', fine='2026-05-02')))
        azioni = it.calcola_preview(ds, record, 'narni', 2026)
        out = it.applica_azioni(ds, azioni, 'narni', 2026)
        self.assertEqual(len(out['turni']), 3)
        intatti = [t for t in out['turni'] if t['id'] == altro_anno['id']]
        self.assertEqual(intatti[0]['annoRiferimento'], 2027)
        nuovo = [t for t in out['turni'] if t['inizio'] == '2026-05-01'][0]
        self.assertEqual(nuovo['annoRiferimento'], 2026)

    def test_modificato_preserva_id_e_anno(self):
        record, _, _ = it.parse_documento_json(
            doc_json(record_valido(id=self.esistente['id'], orario='09:00-13:00')))
        azioni = it.calcola_preview(self.ds, record, 'narni', 2026)
        out = it.applica_azioni(self.ds, azioni, 'narni', 2026)
        self.assertEqual(len(out['turni']), 1)
        t = out['turni'][0]
        self.assertEqual(t['id'], self.esistente['id'])
        self.assertEqual(t['annoRiferimento'], 2026)
        self.assertEqual(t['orario'], '09:00-13:00')

    def test_file_parziale_non_cancella_nulla(self):
        altro = turno_esistente(inizio='2026-03-01', fine='2026-03-02')
        altro['id'] = '222e4567-e89b-42d3-a456-426614174000'
        altro['annoRiferimento'] = 2026
        ds = dataset_fixture([self.esistente, altro])
        record, _, _ = it.parse_documento_json(
            doc_json(record_valido(inizio='2026-05-01', fine='2026-05-02')))
        azioni = it.calcola_preview(ds, record, 'narni', 2026)
        out = it.applica_azioni(ds, azioni, 'narni', 2026)
        self.assertEqual(len(out['turni']), 3)
        self.assertEqual({t['id'] for t in out['turni']},
                         {self.esistente['id'], altro['id'],
                          [a for a in azioni if a['azione'] == 'aggiunto'][0]['id']})

    def test_record_strutturati_ricalcolato(self):
        record, _, _ = it.parse_documento_json(
            doc_json(record_valido(inizio='2026-05-01', fine='2026-05-02')))
        azioni = it.calcola_preview(self.ds, record, 'narni', 2026)
        out = it.applica_azioni(self.ds, azioni, 'narni', 2026)
        self.assertEqual(out['ambiti'][0]['recordStrutturati'], 2)

    def test_errori_non_vengono_applicati(self):
        azioni = [{'riga': 1, 'azione': 'errore', 'id': None, 'prima': None,
                   'dopo': None, 'diff': [], 'messaggio': 'x'}]
        out = it.applica_azioni(self.ds, azioni, 'narni', 2026)
        self.assertEqual(len(out['turni']), 1)


class TestParseCsvCanonico(unittest.TestCase):
    INTESTAZIONE = ','.join(it.COLONNE_CSV)

    def riga(self, **kw):
        valori = {
            'id_turno': 'T1', 'ordine_farmacia': '1', 'tipo': 'festivo',
            'inizio': '2026-01-06', 'fine': '2026-01-07', 'fine_inclusiva': 'false',
            'orario': '', 'nome': 'ROSSI', 'indirizzo': '', 'telefono': '',
            'ruolo': '', 'note': '', 'fonte': '',
        }
        valori.update(kw)
        return ','.join(valori[c] for c in it.COLONNE_CSV)

    def csv(self, *righe):
        return self.INTESTAZIONE + '\n' + '\n'.join(righe) + '\n'

    def test_raggruppamento_per_id_turno_e_ordine_farmacia(self):
        testo = self.csv(
            self.riga(ordine_farmacia='2', nome='BONIFAZI', ruolo='appoggio'),
            self.riga(ordine_farmacia='1', nome='CAMILLI', ruolo='turno'),
        )
        record, errori, _ = it.parse_documento_csv(testo)
        self.assertEqual(errori, [])
        self.assertEqual(len(record), 1)
        self.assertEqual([f['nome'] for f in record[0]['farmacie']],
                         ['CAMILLI', 'BONIFAZI'])
        self.assertEqual([f['ruolo'] for f in record[0]['farmacie']],
                         ['turno', 'appoggio'])

    def test_id_turno_uuid_diventa_id_del_record(self):
        _id = '123e4567-e89b-42d3-a456-426614174000'
        record, errori, _ = it.parse_documento_csv(self.csv(self.riga(id_turno=_id)))
        self.assertEqual(errori, [])
        self.assertEqual(record[0]['id'], _id)

    def test_id_turno_etichetta_locale_senza_id(self):
        record, errori, _ = it.parse_documento_csv(self.csv(self.riga()))
        self.assertEqual(errori, [])
        self.assertIsNone(record[0]['id'])

    def test_id_turno_diversi_mantengono_record_separati_stesso_periodo(self):
        testo = self.csv(self.riga(id_turno='T1', nome='COMUNALE'),
                         self.riga(id_turno='T2', nome='ROSSI'))
        record, errori, _ = it.parse_documento_csv(testo)
        self.assertEqual(errori, [])
        self.assertEqual(len(record), 2)

    def test_campi_incoerenti_nello_stesso_gruppo_errore(self):
        testo = self.csv(self.riga(), self.riga(ordine_farmacia='2', tipo='diurno',
                                                nome='BIANCHI'))
        _r, errori, _m = it.parse_documento_csv(testo)
        self.assertTrue(any('incoerente' in e for e in errori))

    def test_ordine_farmacia_duplicato_errore(self):
        testo = self.csv(self.riga(), self.riga(nome='BIANCHI'))
        _r, errori, _m = it.parse_documento_csv(testo)
        self.assertTrue(any('duplicato' in e for e in errori))

    def test_colonne_mancanti_errore_fatale(self):
        _r, errori, meta = it.parse_documento_csv('id_turno,tipo\nT1,festivo\n')
        self.assertTrue(errori)
        self.assertTrue(meta.get('fatale'))

    def test_fine_inclusiva_varianti(self):
        for valore, atteso in [('true', True), ('1', True), ('false', False),
                               ('0', False), ('', False)]:
            record, errori, _ = it.parse_documento_csv(
                self.csv(self.riga(fine_inclusiva=valore)))
            self.assertEqual(errori, [], valore)
            self.assertEqual(record[0]['fineInclusiva'], atteso, valore)

    def test_id_turno_mancante_errore(self):
        _r, errori, _m = it.parse_documento_csv(self.csv(self.riga(id_turno='')))
        self.assertTrue(any('id_turno' in e for e in errori))


class TestCliBase(unittest.TestCase):
    """Test dei comandi CLI su un repository fixture in directory temporanea."""

    def setUp(self):
        import tempfile
        self._tmp = tempfile.TemporaryDirectory()
        self.repo = Path(self._tmp.name)
        (self.repo / 'data').mkdir()
        self.esistente = turno_esistente()
        self.esistente['id'] = '111e4567-e89b-42d3-a456-426614174000'
        self.esistente['annoRiferimento'] = 2026
        self.dataset = dataset_fixture([self.esistente])
        self.scrivi_dataset(self.dataset)

    def tearDown(self):
        self._tmp.cleanup()

    def scrivi_dataset(self, ds):
        (self.repo / 'data' / 'turni.json').write_text(
            json.dumps(ds, ensure_ascii=False, indent=1), encoding='utf-8')

    def leggi_dataset(self):
        return json.loads((self.repo / 'data' / 'turni.json').read_text(encoding='utf-8'))

    def bytes_dataset(self):
        return (self.repo / 'data' / 'turni.json').read_bytes()

    def scrivi_import(self, nome, contenuto):
        p = self.repo / nome
        p.write_text(contenuto, encoding='utf-8')
        return str(p)

    def run_cli(self, *argv):
        import contextlib
        import io as _io
        out = _io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            codice = it.main([str(a) for a in argv], repo=str(self.repo))
        return codice, out.getvalue()

    def preview_file(self, *turni, nome='import.json', extra_argv=()):
        percorso = self.scrivi_import(nome, doc_json(*turni))
        return self.run_cli('preview', '--file', percorso, '--ambito', 'narni',
                            '--anno', '2026', *extra_argv)

    def run_cli_solo_stdout(self, *argv):
        import contextlib
        import io as _io
        out = _io.StringIO()
        with contextlib.redirect_stdout(out):
            codice = it.main([str(a) for a in argv], repo=str(self.repo))
        return codice, out.getvalue()

    def staging_path(self, import_id):
        return self.repo / '.import_state' / f'preview-{import_id}.json'

    def estrai_import_id(self, output):
        for riga in output.splitlines():
            if riga.startswith('ID preview:'):
                return riga.split(':', 1)[1].strip()
        raise AssertionError(f'ID preview non trovato in:\n{output}')


class TestTemplate(TestCliBase):
    def test_template_json_e_parsabile_e_contiene_i_campi(self):
        codice, out = self.run_cli_solo_stdout('template', '--formato', 'json')
        self.assertEqual(codice, 0)
        record, errori, meta = it.parse_documento_json(out)
        self.assertEqual(errori, [])
        self.assertEqual(len(record), 1)
        self.assertEqual(meta['ambito'], 'narni')
        self.assertEqual(meta['anno'], 2026)

    def test_template_csv_e_parsabile_e_con_tutte_le_colonne(self):
        codice, out = self.run_cli_solo_stdout('template', '--formato', 'csv')
        self.assertEqual(codice, 0)
        record, errori, _ = it.parse_documento_csv(out)
        self.assertEqual(errori, [])
        self.assertEqual(len(record), 1)
        intestazione = out.splitlines()[0].split(',')
        for colonna in it.COLONNE_CSV:
            self.assertIn(colonna, intestazione)


class TestComandoPreview(TestCliBase):
    def test_preview_crea_staging_e_mostra_conteggi(self):
        codice, out = self.preview_file(record_uguale(),
                                        record_valido(inizio='2026-05-01', fine='2026-05-02'))
        self.assertEqual(codice, 0)
        self.assertIn('invariati: 1', out)
        self.assertIn('aggiunti: 1', out)
        import_id = self.estrai_import_id(out)
        staging = json.loads(self.staging_path(import_id).read_text())
        self.assertEqual(staging['stato'], 'in_attesa')
        self.assertEqual(staging['ambito'], 'narni')
        self.assertEqual(staging['anno'], 2026)
        self.assertEqual(staging['conteggi']['aggiunti'], 1)
        self.assertTrue(staging['baseSha256'])

    def test_preview_mostra_esistenza_dati_precedenti(self):
        codice, out = self.preview_file(record_uguale())
        self.assertEqual(codice, 0)
        self.assertIn('Record esistenti per (narni, 2026): 1', out)

    def test_preview_file_json_non_valido_exit_1_senza_staging(self):
        percorso = self.scrivi_import('rotto.json', '{non json')
        codice, out = self.run_cli('preview', '--file', percorso,
                                   '--ambito', 'narni', '--anno', '2026')
        self.assertEqual(codice, 1)
        self.assertFalse((self.repo / '.import_state').exists())

    def test_preview_ambito_sconosciuto_exit_1(self):
        percorso = self.scrivi_import('import.json', doc_json(record_uguale()))
        codice, _out = self.run_cli('preview', '--file', percorso,
                                    '--ambito', 'inesistente', '--anno', '2026')
        self.assertEqual(codice, 1)

    def test_preview_errori_di_validazione_mostrati_e_registrati(self):
        codice, out = self.preview_file(record_valido(tipo='sbagliato'))
        self.assertEqual(codice, 0)
        self.assertIn('errori', out.lower())
        import_id = self.estrai_import_id(out)
        staging = json.loads(self.staging_path(import_id).read_text())
        self.assertTrue(staging['erroriValidazione'])

    def test_anno_fuori_range_rifiutato_in_preview(self):
        # file senza anno dichiarato: il flag CLI è l'unica fonte
        percorso = self.scrivi_import('import.json',
                                      json.dumps({'turni': [record_uguale()]}))
        for anno in (1999, 2101):
            codice, out = self.run_cli('preview', '--file', percorso,
                                       '--ambito', 'narni', '--anno', anno)
            self.assertEqual(codice, 1, anno)
            self.assertIn('anno', out.lower())

    def test_anno_ai_limiti_accettato(self):
        percorso = self.scrivi_import('import.json',
                                      json.dumps({'turni': [record_uguale()]}))
        for anno in (2000, 2100):
            codice, _out = self.run_cli('preview', '--file', percorso,
                                        '--ambito', 'narni', '--anno', anno)
            self.assertEqual(codice, 0, anno)


class TestComandoConferma(TestCliBase):
    def _preview_e_conferma(self, *turni):
        codice, out = self.preview_file(*turni)
        self.assertEqual(codice, 0)
        import_id = self.estrai_import_id(out)
        return import_id, self.run_cli('conferma', '--preview', import_id)

    def test_conferma_applica_atomicamente_e_scrive_storico(self):
        import_id, (codice, out) = self._preview_e_conferma(
            record_valido(inizio='2026-05-01', fine='2026-05-02'))
        self.assertEqual(codice, 0, out)
        ds = self.leggi_dataset()
        self.assertEqual(len(ds['turni']), 2)
        self.assertEqual(ds['ambiti'][0]['recordStrutturati'], 2)
        self.assertEqual(ds['meta']['generatoIl'], it._oggi_iso())
        storico = json.loads((self.repo / 'data' / 'importi' / 'storico.json').read_text())
        self.assertEqual(len(storico['importi']), 1)
        voce = storico['importi'][0]
        self.assertEqual(voce['id'], import_id)
        self.assertEqual(voce['ambito'], 'narni')
        self.assertEqual(voce['conteggi']['aggiunti'], 1)
        self.assertEqual(voce['file']['nome'], 'import.json')
        self.assertTrue(voce['file']['sha256'])
        staging = json.loads(self.staging_path(import_id).read_text())
        self.assertEqual(staging['stato'], 'confermato')

    def test_conferma_idempotente_al_retry(self):
        import_id, (codice, _out) = self._preview_e_conferma(
            record_valido(inizio='2026-05-01', fine='2026-05-02'))
        self.assertEqual(codice, 0)
        prima = self.bytes_dataset()
        codice2, out2 = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice2, 0)
        self.assertIn('già confermato', out2.lower())
        self.assertEqual(self.bytes_dataset(), prima)
        storico = json.loads((self.repo / 'data' / 'importi' / 'storico.json').read_text())
        self.assertEqual(len(storico['importi']), 1)

    def test_conferma_rifiutata_se_dataset_cambiato_dal_preview(self):
        codice, out = self.preview_file(record_valido(inizio='2026-05-01', fine='2026-05-02'))
        self.assertEqual(codice, 0)
        import_id = self.estrai_import_id(out)
        # altro amministratore modifica il dataset nel frattempo
        ds = self.leggi_dataset()
        ds['turni'].append(dict(self.esistente, id='999e4567-e89b-42d3-a456-426614174000'))
        self.scrivi_dataset(ds)
        prima = self.bytes_dataset()
        codice2, out2 = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice2, 1)
        self.assertIn('modificato', out2.lower())
        self.assertEqual(self.bytes_dataset(), prima)

    def test_conferma_bloccata_da_errori_di_validazione(self):
        codice, out = self.preview_file(record_valido(tipo='sbagliato'))
        self.assertEqual(codice, 0)
        import_id = self.estrai_import_id(out)
        prima = self.bytes_dataset()
        codice2, _out2 = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice2, 1)
        self.assertEqual(self.bytes_dataset(), prima)
        self.assertFalse((self.repo / 'data' / 'importi' / 'storico.json').exists())

    def test_errore_in_fase_di_commit_rollback_completo(self):
        codice, out = self.preview_file(record_valido(inizio='2026-05-01', fine='2026-05-02'))
        self.assertEqual(codice, 0)
        import_id = self.estrai_import_id(out)
        # staging manomesso: azione aggiunto con contenuto non valido
        sp = self.staging_path(import_id)
        staging = json.loads(sp.read_text())
        staging['azioni'][0]['dopo']['fonte'] = 'https://evil.example.com/x'
        sp.write_text(json.dumps(staging))
        prima = self.bytes_dataset()
        codice2, _out2 = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice2, 1)
        self.assertEqual(self.bytes_dataset(), prima,
                         'nessuna scrittura parziale deve rimanere')
        self.assertFalse((self.repo / 'data' / 'importi' / 'storico.json').exists())

    def test_conferma_preview_inesistente_exit_1(self):
        codice, _out = self.run_cli('conferma', '--preview', 'non-esiste')
        self.assertEqual(codice, 1)


class TestComandoEsistenzaEMigrazione(TestCliBase):
    def test_esistenza_mostra_record_e_ultimo_import(self):
        codice, out = self.run_cli('esistenza', '--ambito', 'narni', '--anno', '2026')
        self.assertEqual(codice, 0)
        self.assertIn('1', out)

    def test_migrazione_assegna_id_e_anno_e_e_idempotente(self):
        grezzo = dataset_fixture([turno_esistente(), turno_esistente(orario='09:00-09:00')])
        self.scrivi_dataset(grezzo)
        codice, _out = self.run_cli('migrazione')
        self.assertEqual(codice, 0)
        ds = self.leggi_dataset()
        self.assertTrue(all(it._uuid_valido(t['id']) for t in ds['turni']))
        self.assertEqual(len({t['id'] for t in ds['turni']}), 2)
        prima = self.bytes_dataset()
        codice2, _out2 = self.run_cli('migrazione')
        self.assertEqual(codice2, 0)
        self.assertEqual(self.bytes_dataset(), prima)


class TestCliRoundTripEFasiSuccessive(TestCliBase):
    """Round-trip Narni/Terni, storico, ripristino, ricerca per comune."""

    def setUp(self):
        super().setUp()
        # Narni: due record festivi stesso period (farmacie diverse) + ruoli
        n1 = turno_esistente(farmacie=[{'nome': 'PALLOTTA'}])
        n1['id'] = '111e4567-e89b-42d3-a456-426614174000'
        n1['annoRiferimento'] = 2026
        n2 = turno_esistente(farmacie=[{'nome': 'ALBERTI'}])
        n2['id'] = '222e4567-e89b-42d3-a456-426614174000'
        n2['annoRiferimento'] = 2026
        n3 = turno_esistente(
            inizio='2026-06-01', fine='2026-06-07', tipo='settimanale',
            farmacie=[{'nome': 'CAMILLI', 'ruolo': 'turno'},
                      {'nome': 'BONIFAZI', 'ruolo': 'appoggio'}])
        n3['id'] = '333e4567-e89b-42d3-a456-426614174000'
        n3['annoRiferimento'] = 2026
        # Terni: record con ruoli
        t1 = turno_esistente(ambito='terni', inizio='2026-02-01', fine='2026-02-02',
                             farmacie=[{'nome': 'TERNI NORD', 'ruolo': 'turno'},
                                       {'nome': 'TERNI SUD', 'ruolo': 'appoggio'}])
        t1['id'] = '444e4567-e89b-42d3-a456-426614174000'
        t1['annoRiferimento'] = 2026
        self.dataset = dataset_fixture([n1, n2, n3, t1])
        self.dataset['ambiti'].append({
            'id': 'terni', 'nome': 'Terni', 'comuni': ['Terni'], 'provincia': 'TR',
            'stato': 'strutturato', 'recordStrutturati': 1, 'note': [], 'fonti': []})
        self.scrivi_dataset(self.dataset)

    def test_round_trip_narni_e_terni_record_separati_e_ruoli_preservati(self):
        for ambito, attesi in (('narni', 3), ('terni', 1)):
            out_file = self.repo / f'export-{ambito}.json'
            codice, _ = self.run_cli('esporta', '--ambito', ambito, '--anno', '2026',
                                     '--out', str(out_file))
            self.assertEqual(codice, 0)
            doc = json.loads(out_file.read_text())
            self.assertEqual(len(doc['turni']), attesi)
            codice, out = self.run_cli('preview', '--file', str(out_file),
                                       '--ambito', ambito, '--anno', '2026')
            self.assertEqual(codice, 0)
            self.assertIn('aggiunti: 0', out)
            self.assertIn('modificati: 0', out)
            self.assertIn(f'invariati: {attesi}', out)
        # i due record Narni con lo stesso period restano separati
        doc = json.loads((self.repo / 'export-narni.json').read_text())
        stessi_period = [t for t in doc['turni'] if t['inizio'] == '2026-01-06']
        self.assertEqual(len(stessi_period), 2)
        self.assertNotEqual(stessi_period[0]['id'], stessi_period[1]['id'])
        # ruoli preservati nel round-trip
        con_ruoli = [t for t in doc['turni'] if t['inizio'] == '2026-06-01'][0]
        self.assertEqual([f['ruolo'] for f in con_ruoli['farmacie']],
                         ['turno', 'appoggio'])

    def test_storico_lista_e_dettaglio_diff(self):
        codice, out = self.preview_file(record_valido(inizio='2026-05-01',
                                                       fine='2026-05-02'))
        import_id = self.estrai_import_id(out)
        codice, _ = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice, 0)
        codice, out = self.run_cli('storico')
        self.assertEqual(codice, 0)
        self.assertIn(import_id, out)
        self.assertIn('import.json', out)
        codice, out = self.run_cli('storico', '--dettaglio', import_id)
        self.assertEqual(codice, 0)
        self.assertIn('AGGIUNTO', out)
        self.assertIn('2026-05-01', out)

    def test_ripristina_annulla_un_import(self):
        codice, out = self.preview_file(record_valido(inizio='2026-05-01',
                                                       fine='2026-05-02'))
        import_id = self.estrai_import_id(out)
        codice, _ = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice, 0)
        self.assertEqual(len(self.leggi_dataset()['turni']), 5)
        codice, out = self.run_cli('ripristina', import_id)
        self.assertEqual(codice, 0, out)
        ds = self.leggi_dataset()
        self.assertEqual(len(ds['turni']), 4)
        self.assertEqual([t['id'] for t in ds['turni']],
                         [t['id'] for t in self.dataset['turni']])
        # secondo ripristino rifiutato
        codice2, out2 = self.run_cli('ripristina', import_id)
        self.assertEqual(codice2, 1)
        self.assertIn('già ripristinato', out2.lower())

    def test_ripristina_ripristina_i_valori_di_un_record_modificato(self):
        mod = record_uguale(id=self.esistente['id'], orario='09:00-13:00',
                            note='nota importata')
        percorso = self.scrivi_import('mod.json', doc_json(mod))
        codice, out = self.run_cli('preview', '--file', percorso,
                                   '--ambito', 'narni', '--anno', '2026')
        self.assertEqual(codice, 0)
        self.assertIn('modificati: 1', out)
        import_id = self.estrai_import_id(out)
        codice, _ = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice, 0)
        t = [x for x in self.leggi_dataset()['turni']
             if x['id'] == self.esistente['id']][0]
        self.assertEqual(t['orario'], '09:00-13:00')
        self.assertEqual(t['note'], 'nota importata')
        codice, out = self.run_cli('ripristina', import_id)
        self.assertEqual(codice, 0, out)
        ds = self.leggi_dataset()
        self.assertEqual(len(ds['turni']), len(self.dataset['turni']))
        t = [x for x in ds['turni'] if x['id'] == self.esistente['id']][0]
        self.assertEqual(t['orario'], '08:30-08:30')
        self.assertEqual(t['note'], '')
        self.assertEqual(t['annoRiferimento'], 2026)

    def test_ripristina_rifiutato_se_i_record_sono_cambiati_dopo(self):
        codice, out = self.preview_file(record_uguale(note='nota importata'))
        import_id = self.estrai_import_id(out)
        codice, _ = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice, 0)
        # modifica successiva allo stesso record
        ds = self.leggi_dataset()
        for t in ds['turni']:
            if t['id'] == self.esistente['id']:
                t['note'] = 'modifica successiva'
        self.scrivi_dataset(ds)
        codice2, out2 = self.run_cli('ripristina', import_id)
        self.assertEqual(codice2, 1)
        self.assertIn('modificat', out2.lower())

    def test_ripristina_import_inesistente_exit_1(self):
        codice, _ = self.run_cli('ripristina', '123e4567-e89b-42d3-a456-426614174000')
        self.assertEqual(codice, 1)

    def test_ambiti_per_comune_single_e_ambiguo(self):
        codice, out = self.run_cli('ambiti', '--comune', 'Terni')
        self.assertEqual(codice, 0)
        self.assertIn('terni', out)
        self.assertNotIn('narni\t', out)
        # comune ambiguo: due zone con lo stesso comune
        self.dataset['ambiti'].append({
            'id': 'terni-nord', 'nome': 'Terni — zona nord', 'comuni': ['Terni'],
            'provincia': 'TR', 'stato': 'strutturato', 'recordStrutturati': 0,
            'note': [], 'fonti': []})
        self.scrivi_dataset(self.dataset)
        percorso = self.scrivi_import('import.json', doc_json(record_uguale()))
        codice, out = self.run_cli('preview', '--file', percorso,
                                   '--comune', 'Terni', '--anno', '2026')
        self.assertEqual(codice, 1)
        self.assertIn('ambiguo', out.lower())
        self.assertIn('--ambito', out)

    def test_preview_con_comune_non_ambiguo_risolve_la_zona(self):
        percorso = self.scrivi_import('import.json', doc_json(record_uguale()))
        codice, out = self.run_cli('preview', '--file', percorso,
                                   '--comune', 'Narni', '--anno', '2026')
        self.assertEqual(codice, 0)
        self.assertIn('Ambito: narni', out)


class TestMigrazioneDatasetReale(unittest.TestCase):
    """Criterio issue #25: migrazione su tutti i gruppi con chiavi naturali
    coincidenti del dataset reale (letti in sola lettura, mai modificati)."""

    def test_migrazione_su_tutto_il_dataset_reale(self):
        with open(ROOT / 'data' / 'turni.json', encoding='utf-8') as f:
            reale = json.load(f)
        # simula il dataset pre-migrazione togliendo id/anno in memoria
        grezzo = json.loads(json.dumps(reale))
        for t in grezzo['turni']:
            t.pop('id', None)
            t.pop('annoRiferimento', None)
        out = it.migra_dataset(grezzo)
        self.assertEqual(len(out['turni']), len(grezzo['turni']))
        errori = it.valida_dataset(out)
        self.assertEqual(errori, [])
        # gruppi con chiavi naturali coincidenti: id distinti, record non fusi
        gruppi = {}
        for t in out['turni']:
            gruppi.setdefault((t['ambito'],) + it.chiave_naturale(t), []).append(t['id'])
        coincidenti = {k: v for k, v in gruppi.items() if len(v) > 1}
        self.assertTrue(coincidenti, 'il dataset reale ha gruppi coincidenti (Allerona)')
        for k, ids in coincidenti.items():
            self.assertEqual(len(ids), len(set(ids)), f'id fusi nel gruppo {k}')
        # contenuto originale invariato
        for v, n in zip(grezzo['turni'], out['turni']):
            self.assertEqual(it.contenuto_record(v), it.contenuto_record(n))
        # rieseguire la migrazione sul risultato non cambia nulla
        self.assertEqual(json.dumps(it.migra_dataset(out), sort_keys=True),
                         json.dumps(out, sort_keys=True))


class TestAllineamentoESicurezza(TestCliBase):
    def test_tipi_allineati_al_sito(self):
        import re
        testo = (ROOT / 'src' / 'turni.js').read_text(encoding='utf-8')
        m = re.search(r'export const TIPI = \{(.*?)\n\}', testo, re.S)
        self.assertIsNotNone(m)
        tipi_sito = set(re.findall(r'^  (\w+):', m.group(1), re.M))
        self.assertEqual(set(it.TIPI_AMMESSI), tipi_sito)

    def test_import_csv_end_to_end(self):
        intestazione = ','.join(it.COLONNE_CSV)
        righe = [
            'T9,2,settimanale,2026-06-01,2026-06-07,false,09:00,BONIFAZI,,,appoggio,,',
            'T9,1,settimanale,2026-06-01,2026-06-07,false,09:00,CAMILLI,,,turno,,',
        ]
        percorso = self.scrivi_import('import.csv', intestazione + '\n' + '\n'.join(righe) + '\n')
        codice, out = self.run_cli('preview', '--file', percorso,
                                   '--ambito', 'narni', '--anno', '2026')
        self.assertEqual(codice, 0, out)
        self.assertIn('aggiunti: 1', out)
        import_id = self.estrai_import_id(out)
        codice, out = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice, 0, out)
        ds = self.leggi_dataset()
        nuovo = [t for t in ds['turni'] if t['inizio'] == '2026-06-01'][0]
        self.assertEqual([f['nome'] for f in nuovo['farmacie']],
                         ['CAMILLI', 'BONIFAZI'])
        self.assertEqual([f['ruolo'] for f in nuovo['farmacie']],
                         ['turno', 'appoggio'])

    def test_preview_id_con_path_traversal_rifiutato(self):
        for malevolo in ('../../etc/passwd', '..%2f..%2f', 'a' * 36 + '/../x'):
            codice, _ = self.run_cli('conferma', '--preview', malevolo)
            self.assertEqual(codice, 1, malevolo)

    def test_limite_dimensione_file(self):
        percorso = self.scrivi_import('grande.json', doc_json(record_uguale()))
        originale = it.MAX_FILE_BYTES
        it.MAX_FILE_BYTES = 10
        try:
            codice, out = self.run_cli('preview', '--file', percorso,
                                       '--ambito', 'narni', '--anno', '2026')
        finally:
            it.MAX_FILE_BYTES = originale
        self.assertEqual(codice, 1)
        self.assertIn('limite di dimensione', out)

    def test_file_sorgente_modificato_dal_preview_blocca_conferma(self):
        codice, out = self.preview_file(record_valido(inizio='2026-05-01',
                                                       fine='2026-05-02'))
        import_id = self.estrai_import_id(out)
        with open(self.repo / 'import.json', 'a', encoding='utf-8') as f:
            f.write(' ')
        codice2, out2 = self.run_cli('conferma', '--preview', import_id)
        self.assertEqual(codice2, 1)
        self.assertIn('file sorgente', out2.lower())


if __name__ == '__main__':
    unittest.main()
