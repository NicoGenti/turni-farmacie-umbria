# Pipeline di estrazione dei dati

Gli script riproducono `data/turni.json` e `data/report.md` dai PDF ufficiali di Federfarma Umbria.

## Requisiti

```bash
pip install beautifulsoup4 pymupdf pypdf
```

## Passi

```bash
# 1. Scarica pagina, PDF ed estrae il testo (directory di lavoro: TURNI_WORK, default /tmp/turni)
python3 scripts/scarica_fonti.py

# 2. Parsa i PDF in record strutturati, con validazione sul calendario
python3 scripts/estrai_turni.py

# 3. Assembla il dataset finale nella repo (data/turni.json + data/report.md)
python3 scripts/assembla_dataset.py
```

## Note

- `fonti_util.py` contiene la validazione condivisa degli URL delle fonti (solo path relativi
  semplici): la usano tutti e tre gli script e la coprono i test in `tests/test_pipeline_security.py`.
- `estrai_turni.py` contiene un parser per ogni famiglia di formato dei PDF e valida ogni record
  con giorno della settimana esplicito contro il calendario reale. Le griglie mensili vengono
  inoltre controllate per la copertura completa dei giorni.
- I PDF scannerizzati (individuati in `scarica_fonti.py` con meno di 200 caratteri di testo)
  non vengono convertiti: l'OCR disponibile produce errori sui nomi delle farmacie.
  Per digitalizzarli serve un OCR di qualità con verifica umana; i record prodotti andranno
  comunque validati contro il PDF prima della pubblicazione.
- Le righe non parsate sono elencate in `data/report.md` per la revisione manuale.
- I range con inizio successivo alla fine vengono scartati e segnalati; i refusi dei PDF sorgenti
  corretti solo quando la sequenza del documento li rende inequivocabili sono elencati in
  `data/report.md` («Correzioni applicate a refusi dei PDF sorgenti») e nella nota del record.
