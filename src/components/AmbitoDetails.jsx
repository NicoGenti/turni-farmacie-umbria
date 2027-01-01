import { coperturaTurni, formattaData, slugDaNome } from '../turni.js'
import { percorsoComune } from '../percorsi.js'

export default function AmbitoDetails({ ambito, turni = null, comuni = [] }) {
  const copertura = turni ? coperturaTurni(turni) : null
  const comuniDaSlug = new Map((comuni ?? []).map((c) => [c.slug, c]))
  const voceComune = (nome) => {
    const comune = comuniDaSlug.get(slugDaNome(nome))
    return comune ? (
      <a className="font-semibold text-action-strong underline" href={percorsoComune(comune.slug)}>{nome}</a>
    ) : (
      nome
    )
  }

  return (
    <div className="mt-6 space-y-4">
      <section aria-labelledby="comuni-titolo" className="rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="comuni-titolo" className="text-base font-semibold">Comuni serviti</h2>
        <p className="mt-1 text-sm text-content-muted">
          La rotazione dei turni di questa zona copre i comuni:
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-content-subtle">
          {ambito.comuni.map((comune) => <li key={comune}>{voceComune(comune)}</li>)}
        </ul>
      </section>

      {turni && (
        <section aria-labelledby="copertura-titolo" className="rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
          <h2 id="copertura-titolo" className="text-base font-semibold">Copertura temporale</h2>
          {copertura ? (
            <p className="mt-2 text-sm text-content-subtle">
              I dati strutturati di questa zona coprono il periodo dal {formattaData(copertura.dal, { weekday: undefined })}{' '}
              al {formattaData(copertura.al, { weekday: undefined })}. Fuori da queste date fa sempre fede il PDF ufficiale.
            </p>
          ) : (
            <p className="mt-2 text-sm text-content-subtle">
              Nessun dato strutturato disponibile per questa zona: la copertura temporale si legge dal PDF ufficiale qui sotto.
            </p>
          )}
        </section>
      )}

      {ambito.note.length > 0 && (
        <details className="rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
          <summary className="min-h-touch cursor-pointer py-2 text-base font-semibold">
            Informazioni sul turno in questa zona
          </summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-content-subtle">
            {ambito.note.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </details>
      )}

      <section aria-labelledby="fonti-titolo" className="rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="fonti-titolo" className="text-base font-semibold">Fonti ufficiali (PDF Federfarma Umbria)</h2>
        <p className="mt-1 text-sm text-content-muted">
          In caso di dubbio fa sempre fede il documento ufficiale.
        </p>
        <ul className="mt-3 space-y-2">
          {ambito.fonti.map((f, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
              <span className="text-sm">
                <span className="font-medium">{f.etichetta}</span>
                <span className="text-content-muted"> · {f.comune}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-sm font-semibold ${
                  f.strutturato ? 'bg-action-muted text-action-emphasis' : 'bg-surface-strong text-content-subtle'}`}>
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
    </div>
  )
}
