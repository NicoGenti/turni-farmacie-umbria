import { useState } from 'react'
import { TIPI, raggruppaPerTipo, titleCase, mapsUrl, telUrl, formattaData } from '../turni.js'

function ClockIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z" clipRule="evenodd" />
    </svg>
  )
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path fillRule="evenodd" d="M2 3.5A1.5 1.5 0 013.5 2h1.148a1.5 1.5 0 011.465 1.175l.716 3.223a1.5 1.5 0 01-1.052 1.767l-.933.267c-.41.117-.643.555-.48.95a11.542 11.542 0 006.254 6.254c.395.163.833-.07.95-.48l.267-.933a1.5 1.5 0 011.767-1.052l3.223.716A1.5 1.5 0 0118 15.352V16.5a1.5 1.5 0 01-1.5 1.5H15c-7.18 0-13-5.82-13-13V3.5z" clipRule="evenodd" />
    </svg>
  )
}

function FarmCard({ farmacia, turno, ambitoNome }) {
  return (
    <li className="rounded-xl border border-line bg-surface p-card-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="text-base font-semibold leading-snug">{titleCase(farmacia.nome)}</h4>
        {farmacia.ruolo && (
          <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${
            farmacia.ruolo === 'appoggio' ? 'bg-warning-muted text-warning-content' : 'bg-action-muted text-action-emphasis'}`}>
            {farmacia.ruolo === 'appoggio' ? 'In appoggio' : 'In turno'}
          </span>
        )}
      </div>

      {turno.orario && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-content-muted">
          <ClockIcon /> <span><span className="font-medium">Orario:</span> {turno.orario}</span>
        </p>
      )}
      {farmacia.indirizzo && (
        <p className="mt-1 text-sm text-content-muted">{farmacia.indirizzo}</p>
      )}
      {turno.note && <p className="mt-1 text-sm text-content-subtle">{turno.note}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {farmacia.telefono && (
          <a href={telUrl(farmacia.telefono)}
            className="inline-flex min-h-touch items-center gap-1.5 rounded-lg bg-action px-3 py-2 text-sm font-semibold text-content-inverse hover:bg-action-strong">
            <PhoneIcon /> Chiama {farmacia.telefono}
          </a>
        )}
        <a href={mapsUrl(farmacia, ambitoNome)} target="_blank" rel="noreferrer"
          className="inline-flex min-h-touch items-center rounded-lg border border-action px-3 py-2 text-sm font-semibold text-action-strong hover:bg-action-subtle">
          Indicazioni stradali
        </a>
      </div>
    </li>
  )
}

function Condividi({ ambito, dataISO }) {
  const [esito, setEsito] = useState('')

  async function condividi() {
    const url = window.location.href
    const title = `Farmacie di turno — ${ambito.nome}, ${formattaData(dataISO)}`
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch (err) {
        if (err && err.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setEsito('Link copiato')
    } catch {
      setEsito('Copia non riuscita')
    }
    setTimeout(() => setEsito(''), 2500)
  }

  return (
    <>
      <button type="button" onClick={condividi}
        className="inline-flex min-h-touch items-center rounded-lg border border-action px-3 py-2 text-sm font-semibold text-action-strong hover:bg-action-subtle">
        {esito || 'Condividi'}
      </button>
      <span role="status" className="sr-only">{esito}</span>
    </>
  )
}

export default function Results({ dataset, ambito, dataISO, turni }) {
  const gruppi = raggruppaPerTipo(turni)

  return (
    <section aria-labelledby="risultati-titolo" className="mt-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="risultati-titolo" tabIndex={-1} className="text-xl font-bold leading-snug">
            {ambito.nome}
          </h2>
          <p className="mt-0.5 text-content-muted">{formattaData(dataISO)}</p>
        </div>
        <Condividi ambito={ambito} dataISO={dataISO} />
      </div>

      <div aria-live="polite" className="mt-4">
        {turni.length === 0 && (
          <div className="rounded-xl border border-warning bg-warning-subtle p-card-sm">
            <p className="font-semibold text-warning-content">Nessun turno in dati strutturati per questa data.</p>
            <p className="mt-1 text-sm text-warning-content">
              {ambito.stato === 'solo_pdf'
                ? 'Per questa zona non sono disponibili turni in dati strutturati. Apri il documento ufficiale qui sotto e verifica se contiene il dettaglio del turno.'
                : 'Il turno potrebbe non essere ancora stato digitalizzato oppure la data è fuori dal periodo pubblicato. Controlla il PDF ufficiale qui sotto: fa sempre fede il documento Federfarma.'}
            </p>
          </div>
        )}

        {gruppi.map(([tipo, lista]) => (
          <div key={tipo} className="mb-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-action-emphasis">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-action-accent" aria-hidden="true" />
              {TIPI[tipo]?.etichetta ?? tipo}
              <span className="text-sm font-normal text-content-subtle">
                ({lista.length} {lista.length === 1 ? 'farmacia' : 'farmacie'})
              </span>
            </h3>
            {lista[0].orario && (
              <p className="mt-0.5 text-sm text-content-subtle">{lista[0].orario}</p>
            )}
            <ul className="mt-2 grid gap-3 sm:grid-cols-2">
              {lista.map((t, i) =>
                t.farmacie.map((f, j) => (
                  <FarmCard key={`${i}-${j}`} farmacia={f} turno={t} ambitoNome={ambito.nome} />
                )),
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
