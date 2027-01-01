import { formattaData, turniPerGiorno } from '../turni.js'
import { percorsoAmbito, percorsoArchivio, percorsoComune, percorsoProvincia, slugAmbito } from '../percorsi.js'

export default function PaginaComune({ comune, ambito, turni, dati }) {
  const { indice, dataISO } = dati
  const oggi = formattaData(dataISO)
  const domani = formattaData(new Date(new Date(dataISO).getTime() + 86400000).toISOString().split('T')[0])

  const turniOggi = turniPerGiorno({ ...indice, turni }, comune.ambitoId, dataISO)
  const turniDomani = turniPerGiorno({ ...indice, turni }, comune.ambitoId, domani)

  const provincia = indice.province.find(p => p.sigla === ambito.provincia)
  const comuniServiti = indice.comuni.filter(c => c.ambitoId === comune.ambitoId)

  return (
    <div className="surface">
      <h1 className="content text-2xl font-bold mb-4">Farmacie di turno a {comune.nome}</h1>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Turni di oggi ({oggi})</h2>
        {turniOggi.length > 0 ? (
          <ul className="line">
            {turniOggi.map((turno, i) => (
              <li key={i} className="mb-2">
                <h3 className="content font-medium">{turno.tipo}</h3>
                <p className="content">Orario: {turno.orario}</p>
                <ul className="line ml-4">
                  {turno.farmacie.map((farmacia, j) => (
                    <li key={j} className="content">{farmacia.nome}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="content">Nessun turno disponibile per oggi.</p>
        )}
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Turni di domani ({domani})</h2>
        {turniDomani.length > 0 ? (
          <ul className="line">
            {turniDomani.map((turno, i) => (
              <li key={i} className="mb-2">
                <h3 className="content font-medium">{turno.tipo}</h3>
                <p className="content">Orario: {turno.orario}</p>
                <ul className="line ml-4">
                  {turno.farmacie.map((farmacia, j) => (
                    <li key={j} className="content">{farmacia.nome}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="content">Nessun turno disponibile per domani.</p>
        )}
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Calendario dei turni</h2>
        <div className="line">
          <p className="content">Visualizza i turni per i prossimi mesi:</p>
          <ul className="line ml-4">
            {ambito.copertura.mesi.map((mese, i) => (
              <li key={i} className="content">
                <a href={percorsoArchivio(slugAmbito(ambito.id), mese)} className="action">
                  {new Date(`${mese}-01`).toLocaleString('it-IT', { month: 'long', year: 'numeric' })}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Comuni serviti</h2>
        <div className="line">
          <p className="content">Questa rotazione di farmacie serve anche i seguenti comuni:</p>
          <ul className="line ml-4">
            {comuniServiti.map((c, i) => (
              <li key={i} className="content">
                <a href={percorsoComune(c.slug)} className="action">{c.nome}</a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Copertura temporale</h2>
        <div className="line">
          <p className="content">
            I dati strutturati per questa zona coprono il periodo dal {formattaData(ambito.copertura.inizio)}
            al {formattaData(ambito.copertura.fine)}.
          </p>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Fonti ufficiali</h2>
        <div className="line">
          <p className="content">I dati sono estratti dai PDF ufficiali Federfarma Umbria:</p>
          <ul className="line ml-4">
            {ambito.fonti.map((fonte, i) => (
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
        <h2 className="content text-xl font-semibold mb-2">Informazioni aggiuntive</h2>
        <div className="line">
          <p className="content">
            La zona {ambito.nome} è situata nella provincia di {provincia.nome} e comprende {ambito.comuni.length} comuni.
          </p>
          <p className="content">
            La rotazione di farmacie attiva oggi a {comune.nome} è composta da {turniOggi.reduce((acc, t) => acc + t.farmacie.length, 0)} farmacie.
          </p>
        </div>
      </section>
    </div>
  )
}
