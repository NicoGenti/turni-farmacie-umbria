import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { vistaPerRotta } from './vista.jsx'
import { metadataPagina } from './seo.js'

export { SITE_URL, BASE_PATH } from './config.js'

export function renderRoute(dati) {
  return {
    html: renderToString(<StrictMode>{vistaPerRotta(dati)}</StrictMode>),
    ...metadataPagina(dati.rotta, dati.indice),
  }
}
