import { useEffect, useMemo, useRef, useState } from 'react'
import SearchPanel from './components/SearchPanel.jsx'
import Results from './components/Results.jsx'
import Calendar from './components/Calendar.jsx'
import AmbitoDetails from './components/AmbitoDetails.jsx'
import { turniPerGiorno, statoDaUrl, urlPerStato } from './turni.js'
import { leggiUltimaZona, salvaUltimaZona } from './storage.js'

function Header() {
  return (
    <header className="bg-action-strong text-content-inverse">
      <div className="mx-auto max-w-3xl px-gutter py-gutter sm:py-section">
        <p className="text-sm font-semibold uppercase tracking-wide text-action-soft">
          <span className="sm:hidden">Dati Federfarma Umbria</span>
          <span className="hidden sm:inline">Servizio di pubblica utilità · Dati Federfarma Umbria</span>
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Farmacie di turno in Umbria</h1>
        <p className="mt-2 max-w-xl text-action-subtle">
          Scopri subito quale farmacia è aperta nel tuo comune, oggi o in un altro giorno.
        </p>
      </div>
    </header>
  )
}

function Caricamento() {
  return (
    <div role="status" className="rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line sm:p-card-lg">
      <p className="font-semibold">Caricamento dei turni in corso…</p>
      <div className="mt-4 space-y-3 animate-pulse motion-reduce:animate-none" aria-hidden="true">
        <div className="h-11 rounded-lg bg-surface-muted" />
        <div className="h-11 rounded-lg bg-surface-muted" />
        <div className="h-32 rounded-lg bg-surface-muted" />
      </div>
    </div>
  )
}

function ErroreCaricamento() {
  return (
    <main className="mx-auto max-w-3xl px-gutter py-section">
      <div role="alert" className="rounded-2xl border border-warning bg-warning-subtle p-card sm:p-card-lg">
        <p className="font-semibold text-warning-content">Impossibile caricare i dati dei turni.</p>
        <p className="mt-1 text-sm text-warning-content">
          Controlla la connessione e ricarica la pagina.
        </p>
        <button type="button" onClick={() => window.location.reload()}
          className="mt-3 min-h-touch rounded-lg bg-action px-4 py-2 text-sm font-semibold text-content-inverse hover:bg-action-strong">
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
        <main className="mx-auto max-w-3xl px-gutter py-section">
          <Caricamento />
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <a href="#risultati-titolo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-gutter focus:top-gutter focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold focus:text-action-strong focus:shadow-lg">
        Vai ai risultati
      </a>
      <Header />

      <main className="mx-auto max-w-3xl px-gutter py-section">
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
          <div role="alert" className="mt-6 rounded-2xl border border-warning bg-warning-subtle p-card sm:p-card-lg">
            <p className="font-semibold text-warning-content">Impossibile caricare i dati dei turni.</p>
            <p className="mt-1 text-sm text-warning-content">
              Controlla la connessione e riprova.
            </p>
            <button type="button" onClick={() => setTentativo((t) => t + 1)}
              className="mt-3 min-h-touch rounded-lg bg-action px-4 py-2 text-sm font-semibold text-content-inverse hover:bg-action-strong">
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

      <footer className="mt-10 border-t border-line bg-surface">
        <div className="mx-auto max-w-3xl px-gutter py-section text-sm text-content-subtle">
          <p>
            Dati estratti automaticamente dai PDF ufficiali del sito{' '}
            <a className="font-semibold text-action-strong underline" href={indice.meta.fonte} target="_blank" rel="noreferrer">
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
