import { CONTENUTI } from './contenuti.js'
import { SITE_URL } from './config.js'
import { etichettaBreve } from './turni.js'
import { percorsoRotta, provinciaDaSigla, titoloPagina } from './percorsi.js'

const NOME_SITO = 'Farmacie di turno in Umbria'
const DESCRIZIONE_HOME = 'Trova subito la farmacia di turno aperta oggi nel tuo comune in Umbria. Dati ufficiali Federfarma Umbria.'

function descrizionePagina(rotta, indice) {
  if (rotta.tipo === 'ambito') {
    const ambito = indice.ambiti.find((a) => a.id === rotta.ambitoId)
    if (!ambito) throw new Error(`Ambito senza metadata: ${rotta.ambitoId}`)
    if (ambito.stato === 'solo_pdf') {
      return `Farmacie di turno a ${ambito.nome}: dati strutturati non disponibili, note e PDF ufficiale Federfarma Umbria.`
    }
    return `Turni delle farmacie a ${ambito.nome}: orari, calendario e fonti ufficiali Federfarma Umbria.`
  }
  if (rotta.tipo === 'provincia') {
    const provincia = provinciaDaSigla(rotta.provincia)
    if (!provincia) throw new Error(`Provincia senza metadata: ${rotta.provincia}`)
    return `Farmacie di turno nella provincia di ${provincia.nome}: zone, comuni serviti, orari e PDF ufficiali Federfarma Umbria.`
  }
  if (rotta.tipo === 'informativa') {
    const contenuto = CONTENUTI[rotta.slug]
    if (!contenuto) throw new Error(`Informativa senza metadata: ${rotta.slug}`)
    return contenuto.sommario
  }
  if (rotta.tipo === 'comune') {
    const comune = (indice.comuni ?? []).find((c) => c.slug === rotta.slug)
    if (!comune) throw new Error(`Comune senza metadata: ${rotta.slug}`)
    const base = `Farmacia di turno a ${comune.nome} (${comune.provincia}) oggi: `
    const ambito = indice.ambiti.find((a) => a.id === comune.ambitoId)
    if (!ambito) {
      // Nessuna zona dichiara il comune nei dati ufficiali: risposta onesta,
      // senza dati inventati. Lunghezza garantita tra 120 e 155 caratteri.
      return `${base}nessuna zona dei turni lo associa nei dati ufficiali: consulta le zone e i PDF Federfarma Umbria.`
    }
    if (ambito.stato !== 'strutturato') {
      const soloPdf = `${base}la zona ${etichettaBreve(ambito)} pubblica i turni solo nel PDF ufficiale Federfarma Umbria.`
      return soloPdf.length >= 120 ? soloPdf : `${soloPdf} Aggiornati ogni giorno.`
    }
    // Descrizione con la zona quando resta nei limiti 120-155 caratteri,
    // altrimenti variante generica comunque unica (contiene il nome del comune).
    const conZona = `${base}orari e telefoni delle farmacie aperte nella zona ${etichettaBreve(ambito)}, dati ufficiali Federfarma Umbria.`
    return conZona.length >= 120 && conZona.length <= 155
      ? conZona
      : `${base}turni, orari e telefoni delle farmacie aperte oggi, con i PDF ufficiali Federfarma Umbria.`
  }
  if (rotta.tipo === 'archivio') {
    const ambito = indice.ambiti.find((a) => a.id === rotta.ambitoId)
    if (!ambito) throw new Error(`Archivio senza metadata: ${rotta.zoneSlug}`)
    const [yyyy, mm] = rotta.yyyyMm.split('-')
    const mese = new Date(Number(yyyy), Number(mm) - 1, 1)
      .toLocaleString('it-IT', { month: 'long' })
    return `Archivio turni ${ambito.nome} ${mese} ${yyyy}: giorno per giorno le farmacie in servizio, con orari e fonti ufficiali Federfarma Umbria.`
  }
  if (rotta.tipo === 'dati-fonti') {
    return 'Metodo, fonti ufficiali e documentazione dei dati strutturati delle farmacie di turno in Umbria.'
  }
  if (rotta.tipo === 'non_trovata') {
    return 'La pagina richiesta non è disponibile: torna alla ricerca delle farmacie di turno in Umbria.'
  }
  return DESCRIZIONE_HOME
}

export function metadataPagina(rotta, indice) {
  const titolo = titoloPagina(rotta, indice)
  const descrizione = descrizionePagina(rotta, indice)
  const canonico = rotta.tipo === 'non_trovata' ? null : `${SITE_URL}${percorsoRotta(rotta)}`
  return {
    titolo,
    descrizione,
    canonico,
    openGraph: {
      'og:title': titolo,
      'og:description': descrizione,
      'og:url': canonico,
      'og:type': 'website',
      'og:locale': 'it_IT',
      'og:site_name': NOME_SITO,
      'og:image': `${SITE_URL}/icon-512.png`,
      'og:image:width': '512',
      'og:image:height': '512',
      'og:image:alt': titolo,
    },
  }
}

function impostaMeta(documento, attributo, nome, valore) {
  const selettore = `meta[${attributo}="${nome}"]`
  let tag = documento.head.querySelector(selettore)
  if (valore === null) {
    tag?.remove()
    return
  }
  if (!tag) {
    tag = documento.createElement('meta')
    tag.setAttribute(attributo, nome)
    documento.head.appendChild(tag)
  }
  tag.setAttribute('content', valore)
}

export function aggiornaMetadataNelDocumento(documento, rotta, indice) {
  const metadata = metadataPagina(rotta, indice)
  documento.title = metadata.titolo
  impostaMeta(documento, 'name', 'description', metadata.descrizione)
  let canonical = documento.head.querySelector('link[rel="canonical"]')
  if (metadata.canonico === null) {
    canonical?.remove()
  } else {
    if (!canonical) {
      canonical = documento.createElement('link')
      canonical.setAttribute('rel', 'canonical')
      documento.head.appendChild(canonical)
    }
    canonical.setAttribute('href', metadata.canonico)
  }
  for (const [proprieta, valore] of Object.entries(metadata.openGraph)) {
    impostaMeta(documento, 'property', proprieta, valore)
  }
}

export function aggiornaJsonLdNelDocumento(documento, jsonLd) {
  let script = documento.head.querySelector('script[type="application/ld+json"]')
  if (!jsonLd) {
    script?.remove()
    return
  }
  if (!script) {
    script = documento.createElement('script')
    script.setAttribute('type', 'application/ld+json')
    documento.head.appendChild(script)
  }
  script.textContent = JSON.stringify(jsonLd).replace(/</g, '\\u003c')
}
