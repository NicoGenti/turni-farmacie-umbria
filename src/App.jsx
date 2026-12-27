import { useMemo, useState } from 'react'
import dataset from '../data/turni.json'
import SearchPanel from './components/SearchPanel.jsx'
import Results from './components/Results.jsx'
import Calendar from './components/Calendar.jsx'
import AmbitoDetails from './components/AmbitoDetails.jsx'
import { turniPerGiorno, oggiISO } from './turni.js'

export default function App() {
  const [ambitoId, setAmbitoId] = useState(dataset.ambiti[0].id)
  const [dataISO, setDataISO] = useState(oggiISO())

  const ambito = dataset.ambiti.find((a) => a.id === ambitoId)
  const turni = useMemo(
    () => turniPerGiorno(dataset, ambitoId, dataISO),
    [ambitoId, dataISO],
  )

  return (
    <div className="min-h-screen">
      <header className="bg-brand-800 text-white">
        <div className="mx-auto max-w-3xl px-4 py-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-200">
            Servizio di pubblica utilità · Dati Federfarma Umbria
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Farmacie di turno in Umbria</h1>
          <p className="mt-2 max-w-xl text-brand-50">
            Scopri subito quale farmacia è aperta nel tuo comune, oggi o in un altro giorno.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <SearchPanel
          dataset={dataset}
          ambitoId={ambitoId}
          setAmbitoId={setAmbitoId}
          dataISO={dataISO}
          setDataISO={setDataISO}
        />

        <Results dataset={dataset} ambito={ambito} dataISO={dataISO} turni={turni} />

        <Calendar
          dataset={dataset}
          ambitoId={ambitoId}
          dataISO={dataISO}
          setDataISO={setDataISO}
        />

        <AmbitoDetails ambito={ambito} />
      </main>

      <footer className="mt-10 border-t border-gray-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-6 text-sm text-gray-600">
          <p>{dataset.meta.disclaimer}</p>
          <p className="mt-2">
            Dati estratti dai PDF ufficiali del sito{' '}
            <a className="font-semibold text-brand-800 underline" href={dataset.meta.fonte} target="_blank" rel="noreferrer">
              Federfarma Umbria
            </a>
            {' '}(aggiornati al {dataset.meta.generatoIl}).
            Per emergenze sanitarie chiama il <strong>118</strong>; per la guardia medica contatta il servizio del tuo ambito.
          </p>
        </div>
      </footer>
    </div>
  )
}
