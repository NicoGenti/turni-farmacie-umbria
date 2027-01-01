import { SITE_URL } from '../config.js'

export default function PaginaDatiFonti({ indice }) {
  return (
    <div className="surface">
      <h1 className="content text-2xl font-bold mb-4">Dati e fonti</h1>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Metodo</h2>
        <div className="line">
          <p className="content">
            I dati strutturati delle farmacie di turno in Umbria sono estratti dai PDF ufficiali Federfarma Umbria.
            Il processo di estrazione include:
          </p>
          <ul className="line ml-4">
            <li className="content">Analisi ottica dei caratteri (OCR) per convertire i PDF in testo</li>
            <li className="content">Pulizia e normalizzazione dei dati estratti</li>
            <li className="content">Validazione contro i dati strutturati esistenti</li>
            <li className="content">Aggiornamento periodico con i nuovi PDF pubblicati</li>
          </ul>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Fonti ufficiali</h2>
        <div className="line">
          <p className="content">
            I dati sono estratti dai seguenti PDF ufficiali Federfarma Umbria:
          </p>
          <ul className="line ml-4">
            {indice.fonti.map((fonte, i) => (
              <li key={i} className="content">
                <a href={fonte.url} className="action" target="_blank" rel="noopener noreferrer">
                  {fonte.nome} ({fonte.data})
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Precedenza del PDF ufficiale</h2>
        <div className="line">
          <p className="content">
            In caso di discrepanze tra i dati strutturati e i PDF ufficiali, il PDF ufficiale ha sempre la precedenza.
            Se noti differenze, ti invitiamo a:
          </p>
          <ul className="line ml-4">
            <li className="content">Verificare la data di pubblicazione del PDF ufficiale</li>
            <li className="content">Controllare la corrispondenza con i dati strutturati</li>
            <li className="content">Segnalare eventuali discrepanze tramite il modulo di contatto</li>
          </ul>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Documentazione dell'indice JSON</h2>
        <div className="line">
          <p className="content">
            L'indice JSON completo delle zone e delle fonti ufficiali è disponibile all'indirizzo:
          </p>
          <p className="content">
            <a href={`${SITE_URL}/dati/v1/indice.json`} className="action" target="_blank" rel="noopener noreferrer">
              {SITE_URL}/dati/v1/indice.json
            </a>
          </p>
          <p className="content">
            La struttura dell'indice JSON include:
          </p>
          <ul className="line ml-4">
            <li className="content">Informazioni generali sul dataset</li>
            <li className="content">Elenco delle zone con i relativi comuni serviti</li>
            <li className="content">Informazioni sulle fonti ufficiali</li>
            <li className="content">Copertura temporale dei dati strutturati</li>
          </ul>
        </div>
      </section>
    </div>
  )
}
