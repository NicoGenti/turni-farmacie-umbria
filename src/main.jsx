import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App.jsx'
import { vistaPerRotta } from './vista.jsx'
import { rimuoviUltimaZona } from './storage.js'
import './index.css'

rimuoviUltimaZona()

function datiPrerenderizzati() {
  const nodo = document.getElementById('dati-iniziali')
  if (!nodo) return null
  try {
    return JSON.parse(nodo.textContent)
  } catch {
    return null
  }
}

const contenitore = document.getElementById('root')
const dati = datiPrerenderizzati()

if (dati && dati.rotta?.tipo === 'archivio') {
  // Le pagine archivio sono pre-renderizzate senza dati di idratazione:
  // restano HTML statico, già completo e coerente con i dati del build.
} else if (dati) {
  hydrateRoot(contenitore, <StrictMode>{vistaPerRotta(dati)}</StrictMode>)
} else {
  createRoot(contenitore).render(<StrictMode><App /></StrictMode>)
}
