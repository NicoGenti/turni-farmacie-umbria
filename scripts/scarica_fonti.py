#!/usr/bin/env python3
"""Passo 1 della pipeline: scarica la pagina "Turni farmacie" di Federfarma Umbria,
estrage gli URL dei PDF, scarica i PDF ed estrae il testo.

Richiede: beautifulsoup4, pymupdf. Usage:
    python3 scripts/scarica_fonti.py
La directory di lavoro e' TURNI_WORK (default /tmp/turni).
"""
import json, os, re, subprocess, concurrent.futures
from bs4 import BeautifulSoup
import fitz  # pymupdf

BASE = 'https://www.umbria.federfarma.it'
PAGINA = BASE + '/Home/Servizi-al-cittadino/Turni-farmacie.aspx'
WORK = os.environ.get('TURNI_WORK', '/tmp/turni')

def path_relativo(href):
    """Solo path relativi semplici: BASE + href deve restare sullo stesso host.
    Rifiuta scheme assoluti, userinfo (@), protocol-relative (//) e backslash."""
    return href.startswith('/') and not href.startswith('//') and '\\' not in href and '@' not in href

def main():
    os.makedirs(f'{WORK}/pdfs', exist_ok=True)
    os.makedirs(f'{WORK}/txt2', exist_ok=True)

    html = subprocess.run(['curl', '-s', '--max-time', '60', PAGINA],
                          capture_output=True, text=True).stdout
    soup = BeautifulSoup(html, 'html.parser')

    links = []
    for a in soup.find_all('a', href=True):
        href = a['href']
        if 'getattachment' in href and 'Turni-farmacie' in href and path_relativo(href):
            comune = None
            el = a
            for _ in range(6):
                el = el.parent
                if el is None:
                    break
                b = el.find_previous(['b', 'strong'])
                if b and b.get_text(strip=True):
                    comune = b.get_text(strip=True)
                    break
            links.append({'text': a.get_text(strip=True), 'url': href, 'comune_guess': comune})

    json.dump(links, open(f'{WORK}/links_full.json', 'w'), indent=1, ensure_ascii=False)
    print(f'Trovati {len(links)} PDF')

    def scarica(i_l):
        i, l = i_l
        fname = f'{WORK}/pdfs/{i:02d}.pdf'
        subprocess.run(['curl', '-s', '--max-time', '90', '-L', BASE + l['url'], '-o', fname],
                       capture_output=True)
        return i

    with concurrent.futures.ThreadPoolExecutor(12) as ex:
        list(ex.map(scarica, enumerate(links)))

    for i, l in enumerate(links):
        try:
            doc = fitz.open(f'{WORK}/pdfs/{i:02d}.pdf')
            text = '\n'.join(p.get_text('text', sort=True) for p in doc)
            open(f'{WORK}/txt2/{i:02d}.txt', 'w').write(text)
            l['chars'] = len(text)
        except Exception as e:
            l['chars'] = 0
            print(f'PDF {i:02d}: estrazione non riuscita ({e})')

    json.dump(links, open(f'{WORK}/links_full.json', 'w'), indent=1, ensure_ascii=False)
    scannerizzati = [i for i, l in enumerate(links) if l.get('chars', 0) < 200]
    print(f'Testo estratto. PDF scannerizzati (serve OCR, non usati): {scannerizzati}')

if __name__ == '__main__':
    main()
