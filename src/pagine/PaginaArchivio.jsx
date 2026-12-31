import React, { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { SITE_URL } from '../config.js'
import { statoDaUrl, urlPerStato, titoloPagina } from '../percorsi.js'
import { formattaData, etichettaBreve, etichettaCompleta } from '../turni.js'
import { metadataPagina } from '../seo.js'
import { jsonLdPerRotta } from '../jsonld.js'

function PaginaArchivio({ indice }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [stato, setStato] = useState(() => statoDaUrl(location.pathname, location.search, indice))
  const [caricamento, setCaricamento] = useState({ stato: 'iniziale', errore: null })
  const [turni, setTurni] = useState([])
  const [filtri, setFiltri] = useState({
    ambito: '',
    dataInizio: '',
    dataFine: '',
    tipo: '',
    orario: ''
  })

  const oggi = new Date().toISOString().split('T')[0]

  useEffect(() => {
    setCaricamento({ stato: 'caricamento', errore: null })
    const ambiti = indice.ambiti
    const promises = ambiti.flatMap((ambito) =>
      ambito.chunk.map((nome) =>
        import(`../data/ambiti/${nome}.json`).then((mod) => mod.default)
      )
    )

    Promise.all(promises).then((chunks) => {
      const tuttiTurni = chunks.flat()
      setTurni(tuttiTurni)
      setCaricamento({ stato: 'pronto', errore: null })
    }).catch((err) => {
      console.error('Errore nel caricamento dei turni:', err)
      setCaricamento({ stato: 'errore', errore: 'Impossibile caricare i turni. Riprova più tardi.' })
    })
  }, [indice.ambiti])

  useEffect(() => {
    const nuovoStato = statoDaUrl(location.pathname, location.search, indice)
    if (JSON.stringify(nuovoStato) !== JSON.stringify(stato)) {
      setStato(nuovoStato)
    }
  }, [location, indice])

  const metadata = metadataPagina(stato.rotta, indice)
  const jsonLd = jsonLdPerRotta({ ...stato, indice, chunk: turni })

  useEffect(() => {
    if (jsonLd) {
      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.textContent = JSON.stringify(jsonLd)
      document.head.appendChild(script)
      return () => {
        document.head.removeChild(script)
      }
    }
  }, [jsonLd])

  const handleFiltriChange = (e) => {
    const { name, value } = e.target
    setFiltri(prev => ({ ...prev, [name]: value }))
  }

  const turniFiltrati = turni.filter((turno) => {
    if (filtri.ambito && turno.ambito !== filtri.ambito) return false
    if (filtri.dataInizio && turno.inizio < filtri.dataInizio) return false
    if (filtri.dataFine && turno.fine > filtri.dataFine) return false
    if (filtri.tipo && turno.tipo !== filtri.tipo) return false
    if (filtri.orario && !turno.orario.includes(filtri.orario)) return false
    return true
  })

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Archivio dei turni</h1>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">Filtri di ricerca</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="ambito" className="block text-sm font-medium text-gray-700">Comune</label>
            <select
              id="ambito"
              name="ambito"
              value={filtri.ambito}
              onChange={handleFiltriChange}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
            >
              <option value="">Tutti i comuni</option>
              {indice.ambiti.map((ambito) => (
                <option key={ambito.id} value={ambito.id}>{ambito.nome}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="dataInizio" className="block text-sm font-medium text-gray-700">Data inizio</label>
            <input
              type="date"
              id="dataInizio"
              name="dataInizio"
              value={filtri.dataInizio}
              onChange={handleFiltriChange}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
            />
          </div>

          <div>
            <label htmlFor="dataFine" className="block text-sm font-medium text-gray-700">Data fine</label>
            <input
              type="date"
              id="dataFine"
              name="dataFine"
              value={filtri.dataFine}
              onChange={handleFiltriChange}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
            />
          </div>

          <div>
            <label htmlFor="tipo" className="block text-sm font-medium text-gray-700">Tipo di turno</label>
            <select
              id="tipo"
              name="tipo"
              value={filtri.tipo}
              onChange={handleFiltriChange}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
            >
              <option value="">Tutti i tipi</option>
              <option value="festivo">Festivo</option>
              <option value="settimanale">Settimanale</option>
              <option value="notturno">Notturno</option>
            </select>
          </div>

          <div>
            <label htmlFor="orario" className="block text-sm font-medium text-gray-700">Orario</label>
            <input
              type="text"
              id="orario"
              name="orario"
              value={filtri.orario}
              onChange={handleFiltriChange}
              placeholder="Es. 09:00-20:00"
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
            />
          </div>
        </div>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Risultati della ricerca</h2>
        {caricamento.stato === 'caricamento' && <p>Caricamento in corso...</p>}
        {caricamento.stato === 'errore' && <p className="text-red-600">{caricamento.errore}</p>}
        {caricamento.stato === 'pronto' && (
          <>
            {turniFiltrati.length > 0 ? (
              <ul className="space-y-4">
                {turniFiltrati.map((turno) => (
                  <li key={turno.id} className="border p-4 rounded-lg">
                    <h3 className="font-medium">{etichettaBreve(turno)}</h3>
                    <p className="text-sm text-gray-600">{etichettaCompleta(turno)}</p>
                    <div className="mt-2">
                      <h4 className="font-medium">Farmacie:</h4>
                      <ul className="list-disc pl-5">
                        {turno.farmacie.map((farmacia) => (
                          <li key={farmacia.nome}>
                            {farmacia.nome}
                            {farmacia.telefono && <span className="ml-2 text-sm text-gray-500">Tel: {farmacia.telefono}</span>}
                            {farmacia.indirizzo && <span className="ml-2 text-sm text-gray-500">Indirizzo: {farmacia.indirizzo}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nessun turno trovato con i filtri selezionati.</p>
            )}
          </>
        )}
      </div>

      <div>
        <h2 className="text-xl font-semibold mb-2">Fonti ufficiali</h2>
        <p>I dati sono estratti dai PDF ufficiali di Federfarma Umbria:</p>
        <ul className="list-disc pl-5">
          {indice.ambiti.flatMap((ambito) => ambito.fonti).map((fonte, index) => (
            <li key={index}>
              <a href={fonte.url} className="text-blue-600 hover:underline">{fonte.nome}</a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default PaginaArchivio
