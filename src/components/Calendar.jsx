import { useEffect, useMemo, useState } from 'react'
import { turniPerGiorno, toISO, oggiISO } from '../turni.js'

const GIORNI_SETTIMANA = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']

export default function Calendar({ dataset, ambitoId, dataISO, setDataISO }) {
  const [meseVisible, setMeseVisible] = useState(() => dataISO.slice(0, 7))

  useEffect(() => { setMeseVisible(dataISO.slice(0, 7)) }, [dataISO])

  const celle = useMemo(() => {
    const [anno, mese] = meseVisible.split('-').map(Number)
    const primo = new Date(anno, mese - 1, 1)
    const ultimo = new Date(anno, mese, 0)
    const offset = (primo.getDay() + 6) % 7 // lunedì = 0
    const lista = []
    for (let i = 0; i < offset; i++) lista.push(null)
    for (let d = 1; d <= ultimo.getDate(); d++) {
      const iso = toISO(new Date(anno, mese - 1, d))
      lista.push({ iso, giorno: d, n: turniPerGiorno(dataset, ambitoId, iso).length })
    }
    return lista
  }, [dataset, ambitoId, meseVisible])

  function spostaMese(delta) {
    const [anno, mese] = meseVisible.split('-').map(Number)
    const d = new Date(anno, mese - 1 + delta, 1)
    setMeseVisible(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  const etichettaMese = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' })
    .format(new Date(`${meseVisible}-01T12:00:00`))
  const oggi = oggiISO()

  return (
    <section aria-labelledby="calendario-titolo" className="-mx-gutter mt-6 rounded-2xl bg-surface p-2 shadow-sm ring-1 ring-line sm:mx-0 sm:p-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="calendario-titolo" className="text-lg font-semibold">Calendario dei turni</h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => spostaMese(-1)} aria-label="Mese precedente"
            className="min-h-touch min-w-touch rounded-lg border border-line-strong text-lg hover:bg-surface-subtle">‹</button>
          <span className="min-w-calendar-month text-center text-sm font-semibold capitalize">{etichettaMese}</span>
          <button type="button" onClick={() => spostaMese(1)} aria-label="Mese successivo"
            className="min-h-touch min-w-touch rounded-lg border border-line-strong text-lg hover:bg-surface-subtle">›</button>
        </div>
      </div>

      <div className="mx-auto max-w-sm">
        <div className="mt-3 grid grid-cols-calendar gap-0 text-center text-sm font-semibold text-content-subtle sm:gap-1" aria-hidden="true">
          {GIORNI_SETTIMANA.map((g) => <div key={g}>{g}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-calendar gap-0 sm:gap-1" role="group" aria-label={`Giorni di ${etichettaMese}`}>
          {celle.map((c, i) => c === null ? <div key={`v${i}`} /> : (
            <button
              key={c.iso}
              type="button"
              onClick={() => setDataISO(c.iso)}
              aria-pressed={c.iso === dataISO}
              aria-label={`${c.giorno}: ${c.n === 0 ? 'nessun dato strutturato' : `${c.n} turni`}`}
              className={`flex min-h-touch min-w-touch flex-col items-center justify-center rounded-lg border text-sm ${
                c.iso === dataISO
                  ? 'border-action bg-action font-bold text-content-inverse'
                  : c.iso === oggi
                    ? 'border-action-accent bg-action-subtle font-semibold'
                    : 'border-line hover:bg-surface-subtle'
              }`}
            >
              <span>{c.giorno}</span>
              <span className="mt-0.5 flex items-center gap-1 text-sm font-bold leading-none" aria-hidden="true">
                <span className={`h-1.5 w-1.5 rounded-full ${
                  c.iso === dataISO ? 'bg-surface' : c.n > 0 ? 'bg-action-accent' : 'bg-line-strong'
                }`} />
                <span>{c.n > 0 ? c.n : '—'}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-xs text-content-subtle">
        Il numero accanto al punto indica quanti turni sono disponibili; — indica nessun dato strutturato.
        Seleziona un giorno per vedere le farmacie.
      </p>
    </section>
  )
}
