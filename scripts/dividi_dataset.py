#!/usr/bin/env python3
import json
import os
import re
from collections import defaultdict

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


def dividi_dataset(dataset, repo=REPO):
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

    data_dir = os.path.join(repo, 'data')
    ambiti_dir = os.path.join(data_dir, 'ambiti')
    os.makedirs(ambiti_dir, exist_ok=True)

    with open(os.path.join(data_dir, 'indice.json'), 'w', encoding='utf-8') as f:
        json.dump({'meta': dataset['meta'], 'ambiti': dataset['ambiti']},
                  f, ensure_ascii=False, separators=(',', ':'))

    attesi = set()
    for ambito in dataset['ambiti']:
        turni = turni_per_ambito.get(ambito['id'], [])
        nome = f"{ambito['id']}.json"
        attesi.add(nome)
        with open(os.path.join(ambiti_dir, nome), 'w', encoding='utf-8') as f:
            json.dump(turni, f, ensure_ascii=False, separators=(',', ':'))

    for nome in os.listdir(ambiti_dir):
        if nome.endswith('.json') and nome not in attesi:
            os.unlink(os.path.join(ambiti_dir, nome))


if __name__ == '__main__':
    with open(os.path.join(REPO, 'data', 'turni.json'), encoding='utf-8') as f:
        dividi_dataset(json.load(f))
