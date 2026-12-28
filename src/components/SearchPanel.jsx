import { useState, useEffect, useRef } from 'react'
import { oggiISO, toISO, etichettaBreve, formattaData } from '../turni.js'

function PinIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
      <path fillRule="evenodd" d="M10 2a6 6 0 00-6 6c0 4.2 5.1 9.4 5.25 9.53a.75.75 0 001.5 0C10.9 17.4 16 12.2 16 8a6 6 0 00-6-6zm0 8.25A2.25 2.25 0 1110 5.75a2.25 2.25 0 010 4.5z" clipRule="evenodd" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm10 8a1 1 0 100-2 1 1 0 000 2zM5 8a1 1 0 000 2h2a1 1 0 100-2H5z" clipRule="evenodd" />
    </svg>
  )
}

export default function SearchPanel({ dataset, ambitoId, setAmbitoId, dataISO, setDataISO }) {
  const [testoComune, setTestoComune] = useState('')
  const [nessunRisultato, setNessunRisultato] = useState(false)
  const [indiceAttivo, setIndiceAttivo] = useState(-1)
  const [listaAperta, setListaAperta] = useState(false)
  const [annuncio, setAnnuncio] = useState('')
  const eraApertaRef = useRef(false)
  const [pannelloAperto, setPannelloAperto] = useState(() => (
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 640px)').matches
      : true
  ))

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(min-width: 640px)')
    const handler = (e) => setPannelloAperto(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  const ambitPerProv = (prov) => dataset.ambiti.filter((a) => a.provincia === prov)
  const ambito = dataset.ambiti.find((a) => a.id === ambitoId)

  const qComune = testoComune.trim().toLowerCase()
  const suggerimenti = qComune.length >= 3
    ? dataset.ambiti.filter((a) =>
        a.comuni.some((c) => c.toLowerCase().includes(qComune)) ||
        a.nome.toLowerCase().includes(qComune))
    : []
  const mostraSuggerimenti = listaAperta && suggerimenti.length > 0

  useEffect(() => {
    if (mostraSuggerimenti === eraApertaRef.current) return
    eraApertaRef.current = mostraSuggerimenti
    setAnnuncio(mostraSuggerimenti
      ? `${suggerimenti.length} ${suggerimenti.length === 1 ? 'suggerimento' : 'suggerimenti'}`
      : '')
  }, [mostraSuggerimenti, suggerimenti.length])

  function selezionaAmbito(id) {
    setAmbitoId(id)
    setTestoComune('')
    setNessunRisultato(false)
    setIndiceAttivo(-1)
    setListaAperta(false)
    if (typeof window.matchMedia === 'function' && !window.matchMedia('(min-width: 640px)').matches) {
      setPannelloAperto(false)
    }
  }

  function cercaComune(e) {
    e.preventDefault()
    if (suggerimenti.length > 0) return selezionaAmbito(suggerimenti[0].id)
    const q = qComune
    if (q.length < 3) return
    const trovato = dataset.ambiti.find((a) =>
      a.comuni.some((c) => c.toLowerCase().includes(q)) || a.nome.toLowerCase().includes(q))
    if (trovato) selezionaAmbito(trovato.id)
    else {
      setNessunRisultato(true)
      setListaAperta(false)
      setIndiceAttivo(-1)
    }
  }

  function gestisciTastieraComune(e) {
    if (e.key === 'Escape' && mostraSuggerimenti) {
      e.preventDefault()
      setListaAperta(false)
      setIndiceAttivo(-1)
      return
    }
    if (suggerimenti.length === 0) return
    if (e.key === 'Enter' && mostraSuggerimenti) {
      e.preventDefault()
      selezionaAmbito(suggerimenti[indiceAttivo >= 0 ? indiceAttivo : 0].id)
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    setListaAperta(true)
    setIndiceAttivo((attuale) => {
      if (!mostraSuggerimenti) return e.key === 'ArrowDown' ? 0 : suggerimenti.length - 1
      if (e.key === 'ArrowDown') return (attuale + 1) % suggerimenti.length
      return attuale <= 0 ? suggerimenti.length - 1 : attuale - 1
    })
  }

  function dataDomani() {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return toISO(d)
  }

  function dataProssimoSabato() {
    const d = new Date()
    const giorniAlSabato = (6 - d.getDay() + 7) % 7 || 7
    d.setDate(d.getDate() + giorniAlSabato)
    return toISO(d)
  }

  return (
    <section aria-labelledby="ricerca-titolo" className="rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line sm:p-card-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="ricerca-titolo" className="text-lg font-semibold">Cerca la farmacia aperta</h2>
        <button type="button" onClick={() => setPannelloAperto((v) => !v)}
          aria-expanded={pannelloAperto} aria-controls="pannello-ricerca"
          className="min-h-touch rounded-lg border border-action px-3 py-2 text-sm font-semibold text-action-strong hover:bg-action-subtle">
          {pannelloAperto ? 'Riduci' : 'Modifica'}
        </button>
      </div>

      {!pannelloAperto && ambito && (
        <p className="mt-1 text-sm text-content-subtle">
          <span className="font-semibold">{etichettaBreve(ambito)}</span>
          {' · '}
          {formattaData(dataISO, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      )}

      {pannelloAperto && (
        <div id="pannello-ricerca">
          <form onSubmit={cercaComune} className="mt-4">
            <label htmlFor="comune" className="block text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5"><PinIcon /> Cerca per comune</span>
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="comune"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-haspopup="listbox"
                aria-expanded={mostraSuggerimenti}
                aria-controls="suggerimenti-comune"
                aria-activedescendant={mostraSuggerimenti && indiceAttivo >= 0
                  ? `suggerimento-comune-${suggerimenti[indiceAttivo].id}`
                  : undefined}
                value={testoComune}
                onChange={(e) => {
                  setTestoComune(e.target.value)
                  setNessunRisultato(false)
                  setIndiceAttivo(-1)
                  setListaAperta(true)
                }}
                onKeyDown={gestisciTastieraComune}
                onBlur={() => { setListaAperta(false); setIndiceAttivo(-1) }}
                placeholder="Es. Foligno, Norcia, Orvieto…"
                className="min-h-touch w-full rounded-lg border border-line-strong px-3 text-base placeholder:text-content-subtle"
              />
              <button type="submit" className="min-h-touch shrink-0 rounded-lg bg-action px-4 font-semibold text-content-inverse hover:bg-action-strong">
                Trova
              </button>
            </div>
            <p role="status" className="sr-only">{annuncio}</p>
            {mostraSuggerimenti && (
              <ul id="suggerimenti-comune" role="listbox" className="mt-2 space-y-1" aria-label="Suggerimenti di ricerca">
                {suggerimenti.map((a, i) => (
                  <li
                    key={a.id}
                    id={`suggerimento-comune-${a.id}`}
                    role="option"
                    aria-selected={i === indiceAttivo}
                    onMouseEnter={() => setIndiceAttivo(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selezionaAmbito(a.id)}
                    className={`flex min-h-touch w-full cursor-pointer items-center rounded-lg border px-3 py-2 text-left text-sm ${
                      i === indiceAttivo
                        ? 'border-action bg-action-subtle text-action-emphasis'
                        : 'border-line bg-surface'
                    }`}
                  >
                    {a.nome}
                  </li>
                ))}
              </ul>
            )}
            {nessunRisultato && (
              <p role="status" className="mt-2 text-sm text-danger-content">
                Nessun comune trovato. Prova con il nome della zona dall’elenco qui sotto.
              </p>
            )}
          </form>

          <div className="mt-4">
            <label htmlFor="ambito" className="block text-sm font-semibold">oppure scegli la zona</label>
            <select
              id="ambito"
              value={ambitoId}
              onChange={(e) => selezionaAmbito(e.target.value)}
              className="mt-1.5 min-h-touch w-full rounded-lg border border-line-strong bg-surface px-3 text-base"
            >
              {['PG', 'TR'].map((prov) => (
                <optgroup key={prov} label={prov === 'PG' ? 'Provincia di Perugia' : 'Provincia di Terni'}>
                  {ambitPerProv(prov).map((a) => (
                    <option key={a.id} value={a.id} title={a.nome}>{etichettaBreve(a)}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <fieldset className="mt-4">
            <legend className="block text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5"><CalendarIcon /> Quando</span>
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label="Scorciatoie data">
              {[
                { etichetta: 'Oggi', iso: oggiISO() },
                { etichetta: 'Domani', iso: dataDomani() },
                { etichetta: 'Prossimo sabato', iso: dataProssimoSabato() },
              ].map(({ etichetta, iso }) => (
                <button key={etichetta} type="button" onClick={() => setDataISO(iso)}
                  aria-pressed={dataISO === iso}
                  className={`min-h-touch rounded-lg border border-action px-3 py-2 text-sm font-semibold ${
                    dataISO === iso
                      ? 'bg-action text-content-inverse hover:bg-action-strong'
                      : 'text-action-strong hover:bg-action-subtle'
                  }`}>
                  {etichetta}
                </button>
              ))}
            </div>
            <label htmlFor="data" className="mt-3 block text-sm font-medium">o scegli una data</label>
            <input
              id="data"
              type="date"
              value={dataISO}
              onChange={(e) => { if (e.target.value) setDataISO(e.target.value) }}
              className="mt-1.5 min-h-touch w-full rounded-lg border border-line-strong px-3 text-base sm:w-auto"
            />
          </fieldset>
        </div>
      )}
    </section>
  )
}
