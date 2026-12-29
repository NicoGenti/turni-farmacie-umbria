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
    sommario: 'Come sono organizzati i dati dei turni e come si legge un record: campi, filtri per data, turni notturni e zone senza calendario.',
    sezioni: [
      {
        titolo: 'Struttura dei dati',
        paragrafi: [
          'I dati sono due livelli: un indice con i metadati del dataset e le 36 zone, e un file per ogni zona con i turni strutturati.',
          'Il sito carica l’indice e solo la zona selezionata, così la consultazione resta leggera anche su mobile. Le zone con molti turni dividono i file per anno.',
        ],
      },
      {
        titolo: 'Campi di un turno',
        paragrafi: [
          'Ogni turno è un intervallo di date con uno o più servizi e una o più farmacie: non esiste un record per singolo giorno.',
        ],
        elenco: [
          'ambito: identificatore della zona a cui appartiene il turno.',
          'tipo: diurno, notturno, festivo, settimanale, diurno continuato, diurno e notturno, reperibilità, farmacia di supporto.',
          'inizio e fine: primo giorno coperto e primo giorno non coperto, in formato AAAA-MM-GG.',
          'fineInclusiva: quando è presente, anche il giorno di fine è coperto dal turno.',
          'orario: orario come stampato nel PDF, senza riformattazioni.',
          'note: eventuali annotazioni del documento ufficiale.',
          'farmacie: nome, indirizzo, telefono e ruolo (in turno o in appoggio).',
          'fonte: URL del PDF da cui il record è stato estratto.',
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
        titolo: 'Attribuzione e riuso',
        paragrafi: [
          'I turni sono dati di Federfarma Umbria: citare la fonte e verificare sempre il PDF ufficiale è parte dell’uso corretto delle informazioni.',
          'Prima di pubblicare dataset scaricabili verifichiamo le condizioni di riutilizzo e attribuzione dei dati Federfarma: fino a quel momento i turni sono consultabili solo attraverso le pagine del sito.',
        ],
      },
    ],
  },
}
