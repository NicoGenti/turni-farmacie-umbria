export const CONTENUTI = {
  guida: {
    titolo: 'Guida ai turni delle farmacie',
    sommario: 'Come cercare la farmacia di turno, scegliere la data e leggere le etichette dei turni pubblicati su questo sito.',
    sezioni: [
      {
        titolo: 'Cercare per comune o per zona',
        paragrafi: [
          'I turni sono organizzati in zone: ogni zona raggruppa i comuni che condividono la stessa rotazione, quindi la farmacia di turno a Foligno vale per tutto il comune di Foligno mentre a Gubbio vale per Gubbio.',
          'Puoi scrivere il nome del comune nel campo «Cerca per comune» oppure scegliere la zona dall’elenco diviso per provincia. Ogni zona ha una pagina con indirizzo fisso, per esempio /turni/foligno/, che puoi salvare tra i preferiti.',
        ],
        elenco: [
          'Scegli la zona del tuo comune: la pagina mostra i turni del giorno.',
          'Cambia data con le scorciatoie Oggi, Domani e Prossimo sabato oppure con il campo data.',
          'Apri il calendario del mese per vedere in quali giorni sono pubblicati turni.',
        ],
      },
      {
        titolo: 'Scegliere la data',
        paragrafi: [
          'La data selezionata resta nell’indirizzo come parametro ?data=AAAA-MM-GG: il link che copi con «Condividi» riapre la stessa zona nello stesso giorno.',
          'Il calendario mostra accanto a ogni giorno il numero di turni disponibili nei dati strutturati; il trattino indica che per quel giorno non esiste un turno digitalizzato e che conviene controllare il PDF ufficiale.',
        ],
      },
      {
        titolo: 'Che cosa significano le etichette',
        paragrafi: [
          'Ogni turno riporta il tipo di servizio indicato nel documento Federfarma, senza interpretazioni.',
        ],
        elenco: [
          'Apertura festiva: turno nei giorni festivi secondo il calendario del PDF.',
          'Turno diurno: copertura della farmacia nelle ore diurne.',
          'Turno settimanale: rotazione che copre più giorni consecutivi.',
          'Diurno continuato (13:00–16:00): apertura pomeridiana continuata.',
          'Servizio diurno e notturno: la stessa farmacia copre entrambi i turni.',
          'Reperibilità: farmacia reperibile ma non necessariamente aperta.',
          'Turno notturno: copertura della notte, spesso fino al mattino successivo.',
          'Farmacia di supporto: farmacia aggiuntiva indicata dal PDF accanto a quella in turno.',
        ],
      },
      {
        titolo: 'Quando il dato strutturato non c’è',
        paragrafi: [
          'Per alcune zone il documento ufficiale non contiene una tabella dei turni interpretabile, oppure il periodo non è ancora stato digitalizzato: la pagina lo dichiara e rimanda al PDF, senza inventare orari.',
          'In caso di dubbio fa sempre fede il documento ufficiale Federfarma Umbria, non questa interfaccia.',
        ],
      },
    ],
  },
  'fonti-e-metodo': {
    titolo: 'Fonti e metodo',
    sommario: 'Da dove arrivano i turni pubblicati, come vengono estratti e validati, e come segnalare un errore.',
    sezioni: [
      {
        titolo: 'La fonte ufficiale',
        paragrafi: [
          'Tutti i dati provengono dai PDF ufficiali pubblicati da Federfarma Umbria nella pagina «Turni farmacie»: nessun turno viene inserito a mano e nessuna farmacia viene dedotta da fonti secondarie.',
          'Per ogni zona la pagina elenca i documenti usati, con etichetta del periodo, comune di riferimento e indicazione se il documento è stato letto come dati strutturati o solo come PDF.',
        ],
        collegamenti: [
          { testo: 'Pagina ufficiale Turni farmacie di Federfarma Umbria', href: 'https://www.umbria.federfarma.it/Home/Servizi-al-cittadino/Turni-farmacie.aspx' },
        ],
      },
      {
        titolo: 'Come nascono i dati',
        paragrafi: [
          'Una pipeline riproducibile scarica la pagina dei turni e i PDF collegati, estrae il testo e applica un parser specifico per ogni famiglia di documento: elenchi festivi annuali, rotazioni settimanali, tabelle giornaliere, griglie mensili e distretti.',
          'Ogni record con il giorno della settimana esplicito viene confrontato con il calendario reale; per le griglie mensili si controlla la copertura di ogni giorno e i record identici provenienti da PDF sovrapposti vengono deduplicati. Il report di estrazione registra copertura per zona, righe non interpretate e correzioni dei refusi presenti nelle fonti.',
        ],
      },
      {
        titolo: 'OCR assistito e limiti dichiarati',
        paragrafi: [
          'Una parte dei PDF è composta da scansioni prive di livello di testo: quei documenti vengono letti con OCR assistito e il dato viene pubblicato solo quando supera le validazioni automatiche, con ogni deviazione dalla rotazione confermata da più letture indipendenti.',
          'Quando la lettura non è affidabile la zona resta contrassegnata «solo PDF» e la pagina rimanda al documento ufficiale invece di mostrare orari incerti.',
        ],
      },
      {
        titolo: 'Aggiornamento e copertura',
        paragrafi: [
          'I turni coprono il periodo pubblicato da Federfarma Umbria: la copertura non è uniforme tra le zone e dipende dai documenti disponibili, quindi una data senza turni può semplicemente essere fuori dal periodo digitalizzato.',
          'La data di aggiornamento del dataset è riportata nel piè di pagina di ogni pagina del sito, insieme al collegamento alla fonte ufficiale.',
        ],
      },
      {
        titolo: 'Segnalare un errore',
        paragrafi: [
          'Se un turno non corrisponde al PDF, indica la zona, la data, la farmacia e il documento di riferimento nella segnalazione: la correzione viene verificata sul PDF prima di modificare i dati.',
          'Le segnalazioni si aprono nel repository pubblico del progetto, dove sono tracciate anche le modifiche ai dati.',
        ],
        collegamenti: [
          { testo: 'Segnalazioni sul repository del progetto', href: 'https://github.com/NicoGenti/turni-farmacie-umbria/issues' },
        ],
      },
      {
        titolo: 'Privacy',
        paragrafi: [
          'Il sito non usa cookie di profilazione, analytics o pixel e non carica risorse da servizi terzi: la ricerca avviene interamente nel browser sui file statici del sito.',
          'Le informative su privacy e cookie sono raggiungibili dal piè di pagina di ogni pagina.',
        ],
      },
    ],
  },
  'guida-dati': {
    titolo: 'Guida ai dati',
    sommario: 'Come sono organizzati i dati dei turni e come si legge un record: campi, filtri per data, turni notturni, versioni e zone senza calendario.',
    sezioni: [
      {
        titolo: 'Struttura dei dati',
        paragrafi: [
          'I dati sono su due livelli: un indice con i metadati del dataset e le 36 zone, e un file per ogni zona con i turni strutturati.',
          'Il sito carica l’indice e solo la zona selezionata, così la consultazione resta leggera anche su mobile. Le zone con molti turni dividono i file per anno di riferimento.',
        ],
      },
      {
        titolo: 'Endpoint pubblico per agenti AI',
        paragrafi: [
          'È pubblicato un indice leggibile automaticamente all’indirizzo /dati/v1/indice.json. Contiene i metadati del dataset (data di generazione, fonte, disclaimer), la versione del contratto (v1) e l’elenco delle 36 zone con: identificatore, nome, comuni serviti, provincia, stato (strutturato o solo_pdf), numero di record, note e URL dei PDF ufficiali Federfarma.',
          'L’indice non contiene i turni strutturati (date, orari, farmacie): quelli sono consultabili nelle pagine del sito, una per zona, e nei PDF ufficiali elencati in fonti.',
        ],
        collegamenti: [
          { testo: 'Indice pubblico /dati/v1/indice.json', href: '/dati/v1/indice.json' },
        ],
      },
      {
        titolo: 'Versioni del dataset',
        paragrafi: [
          'Il contratto dati è versionato: la versione corrente è v1. Il numero di versione fa parte dell’indirizzo di pubblicazione dei file (per esempio /dati/v1/indice.json) e dello schema formale.',
          'Una nuova versione maggiore (v2) viene introdotta solo per cambiamenti incompatibili: rimozione di campi, cambio di significato di fineInclusiva o di tipo. Campi aggiuntivi facoltativi possono essere introdotti senza cambiare versione.',
        ],
      },
      {
        titolo: 'Schema formale',
        paragrafi: [
          'Il contratto dati è descritto in un JSON Schema (draft 2020-12) pubblicato nel repository come data/schema-v1.json. Lo schema definisce le strutture di indice, chunk, ambito, turno, farmacia e fonte, con i vincoli su formati di date, UUID e URL delle fonti.',
          'I test automatici verificano a ogni build che il dataset canonico, l’indice e i chunk rispettino lo schema e che i dati pubblicati siano coerenti con la sorgente canonica.',
        ],
      },
      {
        titolo: 'Campi di un turno',
        paragrafi: [
          'Ogni turno è un intervallo di date con uno o più servizi e una o più farmacie: non esiste un record per singolo giorno.',
        ],
        elenco: [
          'id: identificatore UUID persistente, univoco nella zona. È l’identità logica del record e resta stabile tra gli import.',
          'ambito: identificatore della zona a cui appartiene il turno.',
          'annoRiferimento: anno del file di importazione. È un metadato di importazione e non fa parte dell’identità del record.',
          'tipo: festivo, diurno, notturno, settimanale, diurno continuato, diurno e notturno, reperibilità, farmacia di supporto.',
          'inizio e fine: primo giorno coperto e giorno di fine, in formato AAAA-MM-GG.',
          'fineInclusiva: se true anche il giorno di fine è coperto; se false il giorno di fine è il primo giorno non coperto.',
          'orario: orario come stampato nel PDF, senza riformattazioni. Può essere testo libero.',
          'note: eventuali annotazioni del documento ufficiale.',
          'farmacie: nome, indirizzo, telefono e ruolo (in turno o in appoggio) delle farmacie coinvolte.',
          'fonte: URL del PDF Federfarma da cui il record è stato estratto.',
        ],
      },
      {
        titolo: 'Selezionare i turni di un giorno',
        paragrafi: [
          'Il filtro usato dal sito è: inizio minore o uguale alla data richiesta e, per il giorno finale, fine maggiore della data oppure fineInclusiva con fine maggiore o uguale alla data.',
          'Un turno notturno che inizia il 27 e finisce il 28 copre la notte tra i due giorni: per questo una data può mostrare sia un turno diurno sia un turno notturno di farmacie diverse.',
        ],
      },
      {
        titolo: 'Zone senza calendario',
        paragrafi: [
          'Le zone contrassegnate solo_pdf non hanno turni strutturati: il documento ufficiale esiste ma non contiene una tabella interpretabile, quindi la pagina dichiara l’assenza del dato e rimanda al PDF. In nessun caso gli orari vengono interpolati da altre zone o da altri periodi.',
        ],
      },
      {
        titolo: 'Fonti e attribuzione',
        paragrafi: [
          'Tutti i dati provengono dai PDF ufficiali pubblicati da Federfarma Umbria. Ogni record porta l’URL del PDF di origine nel campo fonte e ogni zona elenca i documenti usati.',
          'Citare Federfarma Umbria come fonte e verificare sempre il PDF ufficiale è parte dell’uso corretto delle informazioni. In caso di dubbio fa sempre fede il documento ufficiale.',
        ],
      },
      {
        titolo: 'Pubblicazione dei dataset scaricabili',
        paragrafi: [
          'È pubblicato l’indice /dati/v1/indice.json con i metadati delle zone e le fonti ufficiali. I turni strutturati integrali non sono pubblicati come file scaricabili: la pubblicazione di dataset derivati integrali è subordinata alla verifica delle condizioni di riutilizzo dei dati Federfarma Umbria.',
          'I turni sono consultabili nelle pagine del sito (una per zona, con URL stabili) e nei PDF ufficiali Federfarma elencati nell’indice pubblico. Lo schema formale e i test di conformità sono disponibili nel repository.',
        ],
      },
    ],
  },
}
