#!/usr/bin/env python3
import json
import os
import re
from collections import defaultdict

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

SOGLIA_CHUNK_BYTE = 400_000


def leggi_comuni(repo):
    """Comuni ISTAT con la zona associata, da data/comuni-istat.json (opzionale)."""
    percorso = os.path.join(repo, 'data', 'comuni-istat.json')
    if not os.path.exists(percorso):
        return []
    with open(percorso, encoding='utf-8') as f:
        return json.load(f)


def valida_comuni(comuni, ids_ambiti):
    if not isinstance(comuni, list):
        raise ValueError('comuni-istat.json deve essere un array di comuni')
    slugs, codici = set(), set()
    for comune in comuni:
        for campo in ('codice', 'nome', 'provincia', 'slug'):
            if not isinstance(comune.get(campo), str) or not comune[campo]:
                raise ValueError(f"Comune senza {campo}: {comune!r}")
        if not re.fullmatch(r'05[45]\d{3}', comune['codice']):
            raise ValueError(f"Codice ISTAT non valido: {comune['codice']!r}")
        if comune['provincia'] not in ('PG', 'TR'):
            raise ValueError(f"Provincia non ammessa: {comune['provincia']!r}")
        prefisso = '054' if comune['provincia'] == 'PG' else '055'
        if not comune['codice'].startswith(prefisso):
            raise ValueError(
                f"Codice {comune['codice']} incoerente con la provincia {comune['provincia']!r}")
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', comune['slug']):
            raise ValueError(f"Slug comune non valido: {comune['slug']!r}")
        if comune['slug'] in slugs:
            raise ValueError(f"Slug comune duplicato: {comune['slug']!r}")
        if comune['codice'] in codici:
            raise ValueError(f"Codice comune duplicato: {comune['codice']!r}")
        slugs.add(comune['slug'])
        codici.add(comune['codice'])
        if comune.get('ambitoId') is not None and comune['ambitoId'] not in ids_ambiti:
            raise ValueError(
                f"Comune {comune['nome']!r} con ambito sconosciuto: {comune['ambitoId']!r}")


def dividi_dataset(dataset, repo=REPO, soglia_chunk_byte=SOGLIA_CHUNK_BYTE, comuni=None):
    ids_ambiti = set()
    for ambito in dataset['ambiti']:
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', ambito['id']):
            raise ValueError(f"ID ambito non valido: {ambito['id']!r}")
        ids_ambiti.add(ambito['id'])
    turni_per_ambito = defaultdict(list)
    for turno in dataset['turni']:
        if turno['ambito'] not in ids_ambiti:
            raise ValueError(f"Ambito sconosciuto nel turno: {turno['ambito']!r}")
        turni_per_ambito[turno['ambito']].append(turno)

    if comuni is None:
        comuni = leggi_comuni(repo)
    valida_comuni(comuni, ids_ambiti)

    data_dir = os.path.join(repo, 'data')
    ambiti_dir = os.path.join(data_dir, 'ambiti')
    os.makedirs(ambiti_dir, exist_ok=True)

    attesi = set()
    ambiti_indice = []
    for ambito in dataset['ambiti']:
        turni = turni_per_ambito.get(ambito['id'], [])
        contenuto = json.dumps(turni, ensure_ascii=False, separators=(',', ':'))
        if len(contenuto.encode('utf-8')) > soglia_chunk_byte:
            per_anno = defaultdict(list)
            for turno in turni:
                per_anno[turno['annoRiferimento']].append(turno)
            chunk = []
            for anno in sorted(per_anno):
                nome = f"{ambito['id']}-{anno}"
                attesi.add(f"{nome}.json")
                chunk.append(nome)
                with open(os.path.join(ambiti_dir, f"{nome}.json"), 'w', encoding='utf-8') as f:
                    json.dump(per_anno[anno], f, ensure_ascii=False, separators=(',', ':'))
        else:
            nome = ambito['id']
            attesi.add(f"{nome}.json")
            chunk = [nome]
            with open(os.path.join(ambiti_dir, f"{nome}.json"), 'w', encoding='utf-8') as f:
                f.write(contenuto)
        ambiti_indice.append({**ambito, 'chunk': chunk})

    with open(os.path.join(data_dir, 'indice.json'), 'w', encoding='utf-8') as f:
        json.dump({'meta': dataset['meta'], 'ambiti': ambiti_indice, 'comuni': comuni},
                  f, ensure_ascii=False, separators=(',', ':'))

    for nome in os.listdir(ambiti_dir):
        if nome.endswith('.json') and nome not in attesi:
            os.unlink(os.path.join(ambiti_dir, nome))


if __name__ == '__main__':
    with open(os.path.join(REPO, 'data', 'turni.json'), encoding='utf-8') as f:
        dividi_dataset(json.load(f))
