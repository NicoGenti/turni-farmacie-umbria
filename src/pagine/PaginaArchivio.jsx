import Pagina from '../components/Pagina.jsx'
import {
  TIPI, coperturaTurni, formattaData, mesiArchivio, titleCase, toISO, turniPerGiorno,
} from '../turni.js'
import {
  percorsoAmbito, percorsoArchivio, percorsoComune, slugAmbito, titoloPagina,
} from '../percorsi.js'

export default function PaginaArchivio({ zona, mese, chunk, dati }) {
  const { indice } = dati
  const dataset = { ...indice, turni: chunk }
  const [yyyy, mm] = mese.split('-').map(Number)
  const nomeMese = new Date(yyyy, mm - 1, 1).toLocaleString('it-IT', { month: 'long' })
  const rotta = { tipo: 'archivio', zoneSlug: slugAmbito(zona.id), yyyyMm: mese, ambitoId: zona.id }
  const titolo = titoloPagina(rotta, indice)

  const giorniTotali = new Date(yyyy, mm, 0).getDate()
  const giorni = []
  for (let giorno = 1; giorno <= giorniTotali; giorno += 1) {
    const iso = toISO(new Date(yyyy, mm - 1, giorno))
    giorni.push({ iso, turni: turniPerGiorno(dataset, zona.id, iso) })
  }
  const giorniConTurni = giorni.filter((g) => g.turni.length > 0).length
  const comuniZona = (indice.comuni ?? []).filter((c) => c.ambitoId === zona.id)
  const localitaZona = zona.comuni.filter((nome) => !comuniZona.some((c) => c.nome === nome))
  const mesi = mesiArchivio(chunk)
  const copertura = coperturaTurni(chunk)

  return (
    <Pagina
      titolo={titolo}
      sottotitolo={`Tutti i turni della zona ${zona.nome} per ${nomeMese} ${yyyy}, giorno per giorno.`}
      dataset={indice}
    >
      <p className="mt-6 text-content-subtle">
        Archivio dei turni della zona {zona.nome} per {nomeMese} {yyyy}: {giorniConTurni} giorni
        su {giorniTotali} hanno almeno un turno in dati strutturati. La rotazione serve{' '}
        {comuniZona.length === 1 ? 'un comune' : `${comuniZona.length} comuni`}.
      </p>

      <section aria-labelledby="turni-mese-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="turni-mese-titolo" className="text-lg font-semibold">Turni del mese</h2>
        <ol className="mt-3 space-y-4">
          {giorni.map((giorno) => (
            <li key={giorno.iso}>
              <h3 className="text-base font-semibold">{formattaData(giorno.iso)}</h3>
              {giorno.turni.length === 0 ? (
                <p className="mt-1 text-sm text-content-muted">
                  Nessun turno in dati strutturati per questa data.
                </p>
              ) : (
                <ul className="mt-1 space-y-1.5">
                  {giorno.turni.map((turno) => (
                    <li key={turno.id} className="text-sm text-content-subtle">
                      <span className="font-semibold text-content">{TIPI[turno.tipo]?.etichetta ?? turno.tipo}</span>
                      {turno.orario ? <span className="text-content-muted"> · {turno.orario}</span> : null}
                      {' — '}
                      {turno.farmacie.map((f) => titleCase(f.nome)).join(', ')}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="altri-mesi-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="altri-mesi-titolo" className="text-lg font-semibold">Altri mesi della zona</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {mesi.map((m) => (
            <li key={m}>
              <a className={`inline-flex min-h-touch items-center rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                m === mese
                  ? 'border-action-strong bg-action text-content-inverse'
                  : 'border-action text-action-strong hover:bg-action-subtle'
              }`}
                href={percorsoArchivio(slugAmbito(zona.id), m)}
                aria-current={m === mese ? 'page' : undefined}>
                {m}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          <a className="font-semibold text-action-strong underline" href={percorsoAmbito(zona.id)}>
            Torna alla pagina della zona {zona.nome}
          </a>
        </p>
      </section>

      <section aria-labelledby="comuni-archivio-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="comuni-archivio-titolo" className="text-lg font-semibold">Comuni serviti</h2>
        <p className="mt-1 text-sm text-content-muted">
          Questa rotazione di farmacie copre i comuni:
        </p>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {comuniZona.map((c) => (
            <li key={c.slug}>
              <a className="font-semibold text-action-strong underline" href={percorsoComune(c.slug)}>
                {c.nome}
              </a>
            </li>
          ))}
          {localitaZona.map((nome) => (
            <li key={nome} className="text-content-subtle">{nome}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="copertura-archivio-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="copertura-archivio-titolo" className="text-lg font-semibold">Copertura temporale</h2>
        {copertura ? (
          <p className="mt-2 text-sm text-content-subtle">
            I dati strutturati di questa zona coprono il periodo dal{' '}
            {formattaData(copertura.dal, { weekday: undefined })} al{' '}
            {formattaData(copertura.al, { weekday: undefined })}. Fuori da queste date fa sempre
            fede il PDF ufficiale.
          </p>
        ) : (
          <p className="mt-2 text-sm text-content-subtle">
            Nessun dato strutturato disponibile per questa zona.
          </p>
        )}
      </section>

      <section aria-labelledby="fonti-archivio-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="fonti-archivio-titolo" className="text-lg font-semibold">Fonti ufficiali (PDF Federfarma Umbria)</h2>
        <p className="mt-1 text-sm text-content-muted">
          In caso di dubbio fa sempre fede il documento ufficiale.
        </p>
        <ul className="mt-3 space-y-2">
          {zona.fonti.map((f, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
              <span className="text-sm">
                <span className="font-medium">{f.etichetta}</span>
                <span className="text-content-muted"> · {f.comune}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-sm font-semibold ${
                  f.strutturato ? 'bg-action-muted text-action-emphasis' : 'bg-surface-strong text-content-subtle'
                }`}>
                  {f.strutturato ? 'dati strutturati' : 'solo PDF'}
                </span>
                <a href={f.url} target="_blank" rel="noreferrer"
                  className="inline-flex min-h-touch items-center rounded-lg border border-action px-3 py-1.5 text-sm font-semibold text-action-strong hover:bg-action-subtle">
                  Apri PDF
                </a>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </Pagina>
  )
}
