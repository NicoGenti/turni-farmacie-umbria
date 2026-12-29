import { useMemo } from 'react'
import { TIPI, aggiungiGiorni, formattaData, titleCase, turniPerGiorno } from '../turni.js'

export default function GiornoSuccessivo({ dataset, ambito, dataISO }) {
  const successivo = aggiungiGiorni(dataISO, 1)
  const turni = useMemo(
    () => turniPerGiorno(dataset, ambito.id, successivo),
    [dataset, ambito.id, successivo],
  )

  return (
    <section aria-labelledby="giorno-successivo-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
      <h2 id="giorno-successivo-titolo" className="text-lg font-semibold">Turni del giorno successivo</h2>
      <p className="mt-1 text-sm text-content-muted">{formattaData(successivo)}</p>
      {turni.length === 0 ? (
        <p className="mt-3 text-sm text-content-subtle">
          {ambito.stato === 'solo_pdf'
            ? 'Per questa zona non sono disponibili turni in dati strutturati: apri il PDF ufficiale qui sotto.'
            : 'Nessun turno in dati strutturati per questo giorno: controlla il PDF ufficiale qui sotto.'}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {turni.map((turno) => (
            <li key={turno.id} className="text-sm text-content-subtle">
              <span className="font-semibold text-content">{TIPI[turno.tipo]?.etichetta ?? turno.tipo}</span>
              {turno.orario ? <span className="text-content-muted"> · {turno.orario}</span> : null}
              {' — '}
              {turno.farmacie.map((farmacia) => titleCase(farmacia.nome)).join(', ')}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
