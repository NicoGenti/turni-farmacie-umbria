import App from './App.jsx'
import PaginaProvincia from './pagine/PaginaProvincia.jsx'
import PaginaTesto from './pagine/PaginaTesto.jsx'
import PaginaNonTrovata from './pagine/PaginaNonTrovata.jsx'
import PaginaComune from './pagine/PaginaComune.jsx'
import PaginaArchivio from './pagine/PaginaArchivio.jsx'
import PaginaDatiFonti from './pagine/PaginaDatiFonti.jsx'

export function vistaPerRotta(dati) {
  const rotta = dati?.rotta
  if (rotta?.tipo === 'provincia') return <PaginaProvincia indice={dati.indice} provincia={rotta.provincia} />
  if (rotta?.tipo === 'informativa') return <PaginaTesto slug={rotta.slug} indice={dati.indice} />
  if (rotta?.tipo === 'comune') return <PaginaComune comune={dati.comune} ambito={dati.ambito} chunk={dati.chunk} dati={dati} />
  if (rotta?.tipo === 'archivio') return <PaginaArchivio zona={dati.zona} mese={dati.mese} chunk={dati.chunk} dati={dati} />
  if (rotta?.tipo === 'dati-fonti') return <PaginaDatiFonti indice={dati.indice} />
  if (rotta?.tipo === 'non_trovata') return <PaginaNonTrovata indice={dati.indice} />
  return <App datiIniziali={dati} />
}
