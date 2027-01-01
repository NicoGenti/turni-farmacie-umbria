import { formattaData, turniPerGiorno } from '../turni.js'
import { percorsoAmbito, percorsoComune, percorsoProvincia, slugAmbito } from '../percorsi.js'

export default function PaginaArchivio({ zona, mese, turni, dati }) {
  const { indice } = dati
  const [yyyy, mm] = mese.split('-')
  const meseNome = new Date(`${yyyy}-${mm}-01`).toLocaleString('it-IT', { month: 'long' })

  const provincia = indice.province.find(p => p.sigla === zona.provincia)
  const comuniServiti = indice.comuni.filter(c => c.ambitoId === zona.id)

  // Genera i giorni del mese
  const giorni = []
  const primoGiorno = new Date(`${yyyy}-${mm}-01`)
  const ultimoGiorno = new Date(primoGiorno)
  ultimoGiorno.setMonth(ultimoGiorno.getMonth() + 1)
  ultimoGiorno.setDate(0)

  for (let d = primoGiorno; d <= ultimoGiorno; d.setDate(d.getDate() + 1)) {
    const dataISO = d.toISOString().split('T')[0]
    const turniGiorno = turniPerGiorno({ ...indice, turni }, zona.id, dataISO)
    giorni.push({
      data: dataISO,
      turni: turniGiorno,
    })
  }

  return (
    <div className="surface">
      <h1 className="content text-2xl font-bold mb-4">Archivio turni {zona.nome} {meseNome} {yyyy}</h1>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Turni del mese</h2>
        <div className="line">
          {giorni.map((giorno, i) => (
            <div key={i} className="mb-4">
              <h3 className="content font-medium">{formattaData(giorno.data)}</h3>
              {giorno.turni.length > 0 ? (
                <ul className="line ml-4">
                  {giorno.turni.map((turno, j) => (
                    <li key={j} className="mb-2">
                      <h4 className="content font-medium">{turno.tipo}</h4>
                      <p className="content">Orario: {turno.orario}</p>
                      <ul className="line ml-4">
                        {turno.farmacie.map((farmacia, k) => (
                          <li key={k} className="content">{farmacia.nome}</li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="content">Nessun turno disponibile per questo giorno.</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="content text-xl font-semibold mb-2">Calendario dei turni</h2>
        <div className="line">
          <p className="content">Visualizza i turni per altri mesi:</p>
          <ul className="line ml-4">
            {zona.copertura.mesi.map((m, i) => (
              <li key={i} className="content">
                <a href={percorsoArchivio(slugAmbito(zona.id), m)} className="action">
                  {new Date(`${m}-01`).toLocaleString('it-IT', { month: 'long', year: 'numeric' })}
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
        <h2 className="content text-xl font-semibold mb-2">Fonti ufficiali</h2>
        <div className="line">
          <p className="content">I dati sono estratti dai PDF ufficiali Federfarma Umbria:</p>
          <ul className="line ml-4">
            {zona.fonti.map((fonte, i) => (
              <li key={i} className="content">
                <a href={fonte.url} className="action" target="_blank" rel="noopener noreferrer">
                  {fonte.nome} ({fonte.data})
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
