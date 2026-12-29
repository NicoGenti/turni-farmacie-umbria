import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { vistaPerRotta } from './vista.jsx'
import { titoloPagina } from './percorsi.js'

export { SITE_URL, BASE_PATH } from './config.js'

export function renderRoute(dati) {
  return {
    html: renderToString(<StrictMode>{vistaPerRotta(dati)}</StrictMode>),
    titolo: titoloPagina(dati.rotta, dati.indice),
  }
}
