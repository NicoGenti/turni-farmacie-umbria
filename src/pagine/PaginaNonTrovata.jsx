import Pagina from '../components/Pagina.jsx'
import ElencoZone from '../components/ElencoZone.jsx'

export default function PaginaNonTrovata({ indice }) {
  return (
    <Pagina
      titolo="Pagina non trovata"
      sottotitolo="L’indirizzo richiesto non corrisponde a una pagina pubblicata."
      dataset={indice}
    >
      <p className="text-content-subtle">
        Controlla il link oppure riparti dalla zona del tuo comune: l’indice qui sotto elenca
        tutte le zone dell’Umbria.
      </p>
      <p className="mt-4">
        <a href="/" className="inline-flex min-h-touch items-center rounded-lg bg-action px-4 font-semibold text-content-inverse hover:bg-action-strong">
          Cerca la farmacia di turno
        </a>
      </p>
      {indice && <ElencoZone indice={indice} />}
    </Pagina>
  )
}
