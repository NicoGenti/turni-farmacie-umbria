import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import ElencoZone from '../components/ElencoZone.jsx'

export default function PaginaNonTrovata({ indice }) {
  return (
    <div className="min-h-screen">
      <Header
        titolo="Pagina non trovata"
        sottotitolo="L’indirizzo richiesto non corrisponde a una pagina pubblicata."
      />
      <main className="mx-auto max-w-3xl px-gutter py-section">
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
      </main>
      <Footer dataset={indice} />
    </div>
  )
}
