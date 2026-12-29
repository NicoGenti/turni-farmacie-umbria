import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import ElencoZone from '../components/ElencoZone.jsx'
import { ambitiProvincia, provinciaDaSigla } from '../percorsi.js'

export default function PaginaProvincia({ indice, provincia }) {
  const dati = provinciaDaSigla(provincia)
  const ambiti = ambitiProvincia(indice, provincia)
  const comuni = [...new Set(ambiti.flatMap((a) => a.comuni))]

  return (
    <div className="min-h-screen">
      <Header
        titolo={`Farmacie di turno in provincia di ${dati.nome}`}
        sottotitolo="Scegli la zona del tuo comune: turni, orari e contatti delle farmacie aperte, con i PDF ufficiali Federfarma Umbria."
      />
      <main className="mx-auto max-w-3xl px-gutter py-section">
        <section aria-labelledby="provincia-introduzione">
          <h2 id="provincia-introduzione" className="text-xl font-bold">
            Le zone della provincia di {dati.nome}
          </h2>
          <p className="mt-2 text-content-subtle">
            La provincia di {dati.nome} è divisa in {ambiti.length} zone di turno.
            Ogni zona raggruppa i comuni serviti dalla stessa rotazione: apri la zona del tuo comune
            per vedere le farmacie aperte oggi, il calendario del mese e i documenti ufficiali.
          </p>
          {comuni.length > 0 && (
            <p className="mt-2 text-content-subtle">
              Comuni e località: {comuni.join(', ')}.
            </p>
          )}
        </section>
        <ElencoZone indice={indice} provincia={provincia} titoloId="provincia-zone-titolo" />
      </main>
      <Footer dataset={indice} />
    </div>
  )
}
