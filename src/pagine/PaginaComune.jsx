import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { SITE_URL } from '../config.js'
import { statoDaUrl, urlPerStato, ambitoIniziale, titoloPagina } from '../percorsi.js'
import { formattaData, etichettaBreve, etichettaCompleta, etichettaData } from '../turni.js'
import { metadataPagina } from '../seo.js'
import { jsonLdPerRotta } from '../jsonld.js'

function PaginaComune({ indice }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [stato, setStato] = useState(() => statoDaUrl(location.pathname, location.search, indice))
  const [caricamento, setCaricamento] = useState({ stato: 'iniziale', errore: null })
  const [turni, setTurni] = useState([])

  const oggi = new Date().toISOString().split('T')[0]
  const dataISO = stato.dataISO ?? oggi
  const ambitoId = stato.rotta.tipo === 'ambito' ? stato.rotta.ambitoId : ambitoIniziale(stato.rotta, indice)
  const ambito = indice.ambiti.find((a) => a.id === ambitoId)

  useEffect(() => {
    if (!ambito) return
    setCaricamento({ stato: 'caricamento', errore: null })
    Promise.all(ambito.chunk.map((nome) =>
      import(`../data/ambiti/${nome}.json`).then((mod) => mod.default)
    )).then((chunks) => {
      const tuttiTurni = chunks.flat()
      setTurni(tuttiTurni)
      setCaricamento({ stato: 'pronto', errore: null })
    }).catch((err) => {
      console.error('Errore nel caricamento dei turni:', err)
      setCaricamento({ stato: 'errore', errore: 'Impossibile caricare i turni. Riprova più tardi.' })
    })
  }, [ambitoId])

  useEffect(() => {
    const nuovoStato = statoDaUrl(location.pathname, location.search, indice)
    if (JSON.stringify(nuovoStato) !== JSON.stringify(stato)) {
      setStato(nuovoStato)
    }
  }, [location, indice])

  useEffect(() => {
    if (stato.rotta.tipo !== 'ambito') return
    const nuovoUrl = urlPerStato(stato.rotta, stato.dataISO, oggi)
    if (nuovoUrl !== location.pathname + location.search) {
      navigate(nuovoUrl, { replace: true })
    }
  }, [stato, oggi, navigate])

  if (!ambito) {
    return <div className="p-4">Comune non trovato.</div>
  }

  const metadata = metadataPagina(stato.rotta, indice)
  const jsonLd = jsonLdPerRotta({ ...stato, indice, ambitoId, dataISO, chunk: turni })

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

  const turniDelGiorno = turni.filter((t) => t.ambito === ambitoId && t.inizio <= dataISO && dataISO < t.fine)
  const turniDomani = turni.filter((t) => t.ambito === ambitoId && t.inizio === dataISO && dataISO < t.fine)

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">{titoloPagina(stato.rotta, indice)}</h1>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Comuni serviti</h2>
        <ul className="list-disc pl-5">
          {ambito.comuni.map((comune) => (
            <li key={comune}>{comune}</li>
          ))}
        </ul>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Fonti ufficiali</h2>
        <p>I dati sono estratti dai PDF ufficiali di Federfarma Umbria:</p>
        <ul className="list-disc pl-5">
          {ambito.fonti.map((fonte) => (
            <li key={fonte.url}>
              <a href={fonte.url} className="text-blue-600 hover:underline">{fonte.nome}</a>
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Copertura temporale</h2>
        {ambito.stato === 'strutturato' ? (
          <p>
            I dati strutturati coprono il periodo dal {formattaData(ambito.inizio)} al {formattaData(ambito.fine)}.
          </p>
        ) : (
          <p>Nessun dato strutturato disponibile. I turni sono disponibili solo nei PDF ufficiali.</p>
        )}
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">Calendario dei turni</h2>
        {caricamento.stato === 'caricamento' && <p>Caricamento in corso...</p>}
        {caricamento.stato === 'errore' && <p className="text-danger-content">{caricamento.errore}</p>}
        {caricamento.stato === 'pronto' && (
          <>
            <div className="mb-4">
              <h3 className="text-lg font-medium">Turni del {formattaData(dataISO)}</h3>
              {turniDelGiorno.length > 0 ? (
                <ul className="mt-2 space-y-4">
                  {turniDelGiorno.map((turno) => (
                    <li key={turno.id} className="border p-4 rounded-lg">
                      <h4 className="font-medium">{etichettaBreve(turno)}</h4>
                      <p className="text-sm text-content-muted">{etichettaCompleta(turno)}</p>
                      <div className="mt-2">
                        <h5 className="font-medium">Farmacie:</h5>
                        <ul className="list-disc pl-5">
                          {turno.farmacie.map((farmacia) => (
                            <li key={farmacia.nome}>
                              {farmacia.nome}
                              {farmacia.telefono && <span className="ml-2 text-sm text-content-subtle">Tel: {farmacia.telefono}</span>}
                              {farmacia.indirizzo && <span className="ml-2 text-sm text-content-subtle">Indirizzo: {farmacia.indirizzo}</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Nessun turno disponibile per il {formattaData(dataISO)}.</p>
              )}
            </div>

            <div>
              <h3 className="text-lg font-medium">Turni del giorno successivo</h3>
              {turniDomani.length > 0 ? (
                <ul className="mt-2 space-y-4">
                  {turniDomani.map((turno) => (
                    <li key={turno.id} className="border p-4 rounded-lg">
                      <h4 className="font-medium">{etichettaBreve(turno)}</h4>
                      <p className="text-sm text-content-muted">{etichettaCompleta(turno)}</p>
                      <div className="mt-2">
                        <h5 className="font-medium">Farmacie:</h5>
                        <ul className="list-disc pl-5">
                          {turno.farmacie.map((farmacia) => (
                            <li key={farmacia.nome}>
                              {farmacia.nome}
                              {farmacia.telefono && <span className="ml-2 text-sm text-content-subtle">Tel: {farmacia.telefono}</span>}
                              {farmacia.indirizzo && <span className="ml-2 text-sm text-content-subtle">Indirizzo: {farmacia.indirizzo}</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Nessun turno disponibile per il giorno successivo.</p>
              )}
            </div>
          </>
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-2">Note</h2>
        {ambito.note.length > 0 ? (
          <ul className="list-disc pl-5">
            {ambito.note.map((nota, index) => (
              <li key={index}>{nota}</li>
            ))}
          </ul>
        ) : (
          <p>Nessuna nota disponibile per questo comune.</p>
        )}
      </div>
    </div>
  )
}

export default PaginaComune
