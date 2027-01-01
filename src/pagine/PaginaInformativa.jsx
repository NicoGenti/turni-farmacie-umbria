import React, { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { SITE_URL } from '../config.js'
import { statoDaUrl, titoloPagina } from '../percorsi.js'
import { CONTENUTI } from '../contenuti.js'
import { metadataPagina } from '../seo.js'
import { jsonLdPerRotta } from '../jsonld.js'

function PaginaInformativa({ indice }) {
  const location = useLocation()
  const stato = statoDaUrl(location.pathname, location.search, indice)
  const contenuto = stato.rotta.tipo === 'informativa' ? CONTENUTI[stato.rotta.slug] : null

  const metadata = metadataPagina(stato.rotta, indice)
  const jsonLd = jsonLdPerRotta({ ...stato, indice })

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

  if (!contenuto) {
    return <div className="p-4">Pagina informativa non trovata.</div>
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">{contenuto.titolo}</h1>

      <div className="prose max-w-none mb-8">
        <p className="text-lg">{contenuto.sommario}</p>
      </div>

      {contenuto.sezioni.map((sezione, index) => (
        <div key={index} className="mb-8">
          <h2 className="text-2xl font-semibold mb-4">{sezione.titolo}</h2>

          {sezione.paragrafi && (
            <div className="prose max-w-none">
              {sezione.paragrafi.map((paragrafo, pIndex) => (
                <p key={pIndex} className="mb-4">{paragrafo}</p>
              ))}
            </div>
          )}

          {sezione.elenco && (
            <ul className="list-disc pl-5 mb-4">
              {sezione.elenco.map((elemento, eIndex) => (
                <li key={eIndex}>{elemento}</li>
              ))}
            </ul>
          )}

          {sezione.note && (
            <div className="bg-surface-muted p-4 rounded-lg">
              <h3 className="font-medium mb-2">Note:</h3>
              <ul className="list-disc pl-5">
                {sezione.note.map((nota, nIndex) => (
                  <li key={nIndex}>{nota}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default PaginaInformativa
