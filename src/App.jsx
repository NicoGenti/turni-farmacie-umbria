import { useEffect, useMemo, useRef, useState } from 'react'
import SearchPanel from './components/SearchPanel.jsx'
import Results from './components/Results.jsx'
import Calendar from './components/Calendar.jsx'
import AmbitoDetails from './components/AmbitoDetails.jsx'
import RetryAlert from './components/RetryAlert.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import ElencoZone from './components/ElencoZone.jsx'
import { turniPerGiorno, oggiISO } from './turni.js'
import { ambitoIniziale, statoDaUrl, titoloPagina, urlPerStato } from './percorsi.js'

const SOTTOTITOLO_AMBITO = 'Turni diurni e notturni, orari e contatti delle farmacie aperte, con il calendario del mese.'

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
      <RetryAlert
        messaggio="Controlla la connessione e ricarica la pagina."
        etichettaPulsante="Ricarica"
        onRetry={() => window.location.reload()}
      />
    </main>
  )
}

export default function App({ datiIniziali = null }) {
  const [indice, setIndice] = useState(datiIniziali?.indice ?? null)
  const [chunk, setChunk] = useState(() => {
    const iniziale = datiIniziali?.chunk
    if (!iniziale) return null
    return Array.isArray(iniziale)
      ? { ambitoId: datiIniziali.ambitoId, turni: iniziale }
      : iniziale
  })
  const [rotta, setRotta] = useState(datiIniziali?.rotta ?? null)
  const [ambitoId, setAmbitoId] = useState(datiIniziali?.ambitoId ?? null)
  const [dataISO, setDataISO] = useState(datiIniziali?.dataISO ?? null)
  const [errore, setErrore] = useState(false)
  const [erroreZona, setErroreZona] = useState(false)
  const [tentativo, setTentativo] = useState(0)
  const [retryEsaurito, setRetryEsaurito] = useState(false)
  const focusIniziale = useRef(true)
  const dataset = useMemo(() => (
    indice && chunk?.ambitoId === ambitoId ? { ...indice, turni: chunk.turni } : null
  ), [indice, chunk, ambitoId])

  useEffect(() => {
    if (indice) return
    let attivo = true
    import('../data/indice.json')
      .then((mod) => { if (attivo) setIndice(mod.default) })
      .catch(() => { if (attivo) setErrore(true) })
    return () => { attivo = false }
  }, [indice])

  useEffect(() => {
    if (!indice) return
    const stato = statoDaUrl(window.location.pathname, window.location.search, indice)
    setRotta(stato.rotta)
    setAmbitoId(ambitoIniziale(stato.rotta, indice))
    setDataISO(stato.dataISO ?? oggiISO())
  }, [indice])

  useEffect(() => {
    if (!indice || !ambitoId || chunk?.ambitoId === ambitoId) return
    let attivo = true
    setErroreZona(false)
    setRetryEsaurito(false)
    const ambito = indice.ambiti.find((a) => a.id === ambitoId)
    const fileChunk = ambito?.chunk ?? [ambitoId]
    Promise.all(fileChunk.map((nome) => import(`../data/ambiti/${nome}.json`)))
      .then((mods) => {
        if (attivo) setChunk({ ambitoId, turni: mods.flatMap((m) => m.default) })
      })
      .catch(() => {
        if (!attivo) return
        if (tentativo > 0) setRetryEsaurito(true)
        setErroreZona(true)
      })
    return () => { attivo = false }
  }, [indice, ambitoId, tentativo, chunk])

  useEffect(() => {
    if (!indice || !rotta || !dataISO) return
    if (rotta.tipo !== 'home' && rotta.tipo !== 'ambito') return
    const percorso = urlPerStato(rotta, dataISO, oggiISO())
    if (`${window.location.pathname}${window.location.search}` !== percorso) {
      window.history.replaceState(null, '', percorso)
    }
  }, [indice, rotta, dataISO])

  useEffect(() => {
    if (!dataset || !ambitoId || !dataISO) return
    if (focusIniziale.current) {
      focusIniziale.current = false
      return
    }
    document.getElementById('risultati-titolo')?.focus()
  }, [dataset, ambitoId, dataISO])

  const selezionaAmbito = (id) => {
    setTentativo(0)
    setRetryEsaurito(false)
    setAmbitoId(id)
    setRotta({ tipo: 'ambito', ambitoId: id })
  }

  const ambito = indice?.ambiti.find((a) => a.id === ambitoId)
  const turni = useMemo(
    () => (dataset && ambitoId && dataISO ? turniPerGiorno(dataset, ambitoId, dataISO) : []),
    [dataset, ambitoId, dataISO],
  )
  const titolo = rotta && indice ? titoloPagina(rotta, indice) : undefined
  const intestazione = (
    <Header titolo={titolo} sottotitolo={rotta?.tipo === 'ambito' ? SOTTOTITOLO_AMBITO : undefined} />
  )

  if (errore) {
    return (
      <div className="min-h-screen">
        {intestazione}
        <ErroreCaricamento />
        <Footer />
      </div>
    )
  }

  if (!indice || !ambito || !dataISO) {
    return (
      <div className="min-h-screen">
        {intestazione}
        <main className="mx-auto max-w-3xl px-gutter py-section">
          <Caricamento />
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <a href="#risultati-titolo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-gutter focus:top-gutter focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold focus:text-action-strong focus:shadow-lg">
        Vai ai risultati
      </a>
      {intestazione}

      <main className="mx-auto max-w-3xl px-gutter py-section">
        <SearchPanel
          dataset={indice}
          ambitoId={ambitoId}
          setAmbitoId={selezionaAmbito}
          dataISO={dataISO}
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
          retryEsaurito ? (
            <RetryAlert
              messaggio="Ricarica la pagina per ottenere la versione più recente."
              etichettaPulsante="Ricarica"
              onRetry={() => window.location.reload()}
              className="mt-6"
            />
          ) : (
            <RetryAlert
              messaggio="Controlla la connessione e riprova."
              etichettaPulsante="Riprova"
              onRetry={() => setTentativo((t) => t + 1)}
              className="mt-6"
            />
          )
        ) : (
          <div className="mt-6">
            <Caricamento />
          </div>
        )}

        <AmbitoDetails ambito={ambito} />
        <ElencoZone indice={indice} />
      </main>

      <Footer dataset={indice} />
    </div>
  )
}
