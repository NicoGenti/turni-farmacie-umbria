import { useEffect, useMemo, useRef, useState } from 'react'
import SearchPanel from './components/SearchPanel.jsx'
import Results from './components/Results.jsx'
import Calendar from './components/Calendar.jsx'
import AmbitoDetails from './components/AmbitoDetails.jsx'
import { turniPerGiorno, statoDaUrl, urlPerStato } from './turni.js'
import { leggiUltimaZona, salvaUltimaZona } from './storage.js'

function Header() {
  return (
    <header className="bg-brand-800 text-white">
      <div className="mx-auto max-w-3xl px-4 py-4 sm:py-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-200">
          <span className="sm:hidden">Dati Federfarma Umbria</span>
          <span className="hidden sm:inline">Servizio di pubblica utilità · Dati Federfarma Umbria</span>
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Farmacie di turno in Umbria</h1>
        <p className="mt-2 max-w-xl text-brand-50">
          Scopri subito quale farmacia è aperta nel tuo comune, oggi o in un altro giorno.
        </p>
      </div>
    </header>
  )
}

function Caricamento() {
  return (
    <div role="status" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 sm:p-6">
      <p className="font-semibold">Caricamento dei turni in corso…</p>
      <div className="mt-4 space-y-3 animate-pulse motion-reduce:animate-none" aria-hidden="true">
        <div className="h-11 rounded-lg bg-gray-100" />
        <div className="h-11 rounded-lg bg-gray-100" />
        <div className="h-32 rounded-lg bg-gray-100" />
      </div>
    </div>
  )
}

function ErroreCaricamento() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:p-6">
        <p className="font-semibold text-amber-900">Impossibile caricare i dati dei turni.</p>
        <p className="mt-1 text-sm text-amber-900">
          Controlla la connessione e ricarica la pagina.
        </p>
        <button type="button" onClick={() => window.location.reload()}
          className="mt-3 min-h-[44px] rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
          Ricarica
        </button>
      </div>
    </main>
  )
}

export default function App() {
  const [indice, setIndice] = useState(null)
  const [chunk, setChunk] = useState(null)
  const [ambitoId, setAmbitoId] = useState(null)
  const [dataISO, setDataISO] = useState(null)
  const [errore, setErrore] = useState(false)
  const [erroreZona, setErroreZona] = useState(false)
  const [tentativo, setTentativo] = useState(0)
  const focusIniziale = useRef(true)
  const dataset = useMemo(() => (
    indice && chunk?.ambitoId === ambitoId ? { ...indice, turni: chunk.turni } : null
  ), [indice, chunk, ambitoId])

  useEffect(() => {
    let attivo = true
    import('../data/indice.json').then((mod) => {
      if (!attivo) return
      const stato = statoDaUrl(window.location.search, mod.default, leggiUltimaZona())
      setIndice(mod.default)
      setAmbitoId(stato.ambitoId)
      setDataISO(stato.dataISO)
    }).catch(() => {
      if (attivo) setErrore(true)
    })
    return () => { attivo = false }
  }, [])

  useEffect(() => {
    if (!indice || !ambitoId) return
    let attivo = true
    setErroreZona(false)
    import(`../data/ambiti/${ambitoId}.json`).then((mod) => {
      if (attivo) setChunk({ ambitoId, turni: mod.default })
    }).catch(() => {
      if (attivo) setErroreZona(true)
    })
    return () => { attivo = false }
  }, [indice, ambitoId, tentativo])

  useEffect(() => {
    if (!dataset || !ambitoId || !dataISO) return
    window.history.replaceState(null, '', urlPerStato(ambitoId, dataISO))
    salvaUltimaZona(ambitoId)
  }, [dataset, ambitoId, dataISO])

  useEffect(() => {
    if (!dataset || !ambitoId || !dataISO) return
    if (focusIniziale.current) {
      focusIniziale.current = false
      return
    }
    document.getElementById('risultati-titolo')?.focus()
  }, [dataset, ambitoId, dataISO])

  const ambito = indice?.ambiti.find((a) => a.id === ambitoId)
  const turni = useMemo(
    () => (dataset && ambitoId && dataISO ? turniPerGiorno(dataset, ambitoId, dataISO) : []),
    [dataset, ambitoId, dataISO],
  )

  if (errore) {
    return (
      <div className="min-h-screen">
        <Header />
        <ErroreCaricamento />
      </div>
    )
  }

  if (!indice || !ambito || !dataISO) {
    return (
      <div className="min-h-screen">
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-6">
          <Caricamento />
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <a href="#risultati-titolo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:font-semibold focus:text-brand-800 focus:shadow-lg">
        Vai ai risultati
      </a>
      <Header />

      <main className="mx-auto max-w-3xl px-4 py-6">
        <SearchPanel
          dataset={indice}
          ambitoId={ambitoId}
          setAmbitoId={setAmbitoId}
          dataISO={dataISO}
          setDataISO={setDataISO}
        />

        {dataset ? (
          <>
            <Results dataset={dataset} ambito={ambito} dataISO={dataISO} turni={turni} />
            <Calendar
              dataset={dataset}
              ambitoId={ambitoId}
              dataISO={dataISO}
              setDataISO={setDataISO}
            />
          </>
        ) : erroreZona ? (
          <div role="alert" className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:p-6">
            <p className="font-semibold text-amber-900">Impossibile caricare i dati dei turni.</p>
            <p className="mt-1 text-sm text-amber-900">
              Controlla la connessione e riprova.
            </p>
            <button type="button" onClick={() => setTentativo((t) => t + 1)}
              className="mt-3 min-h-[44px] rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">
              Riprova
            </button>
          </div>
        ) : (
          <div className="mt-6">
            <Caricamento />
          </div>
        )}

        <AmbitoDetails ambito={ambito} />
      </main>

      <footer className="mt-10 border-t border-gray-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-6 text-sm text-gray-600">
          <p>
            Dati estratti automaticamente dai PDF ufficiali del sito{' '}
            <a className="font-semibold text-brand-800 underline" href={indice.meta.fonte} target="_blank" rel="noreferrer">
              Federfarma Umbria
            </a>
            {' '}(aggiornati al {indice.meta.generatoIl}): in caso di dubbio fa sempre fede il documento ufficiale.
            Per emergenze sanitarie chiama il <strong>118</strong>; per la guardia medica contatta il servizio del tuo ambito.
          </p>
        </div>
      </footer>
    </div>
  )
}
