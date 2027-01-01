// Builder JSON-LD condiviso tra pre-rendering e navigazione client (issue #55, ramo 3).
// Un solo grafo per pagina, coerente con il contenuto visibile e con le URL canoniche:
// WebSite (solo home), WebPage, BreadcrumbList, ItemList delle zone (home e province)
// e Pharmacy dei turni del giorno mostrato. OpeningHoursSpecification solo quando
// data e orario sono univoci (singolo giorno coperto, orario HH:MM-HH:MM nello stesso
// giorno); mai Event, FAQ, recensioni o Organization non verificata.
import { SITE_URL } from './config.js'
import { metadataPagina } from './seo.js'
import {
  TITOLO_HOME, ambitiProvincia, percorsoAmbito, percorsoProvincia, percorsoRotta,
  provinciaDaSigla, titoloPagina,
} from './percorsi.js'
import {
  etichettaBreve, formattaData, titleCase, turniPerGiorno, ultimoGiornoCoperto,
} from './turni.js'

const ID_SITO = `${SITE_URL}/#website`
const ORARIO_UNIVOCO = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/

function slugFarmacia(nome) {
  const slug = nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug || 'farmacia'
}

function openingHoursUnivoci(turno, dataISO) {
  const corrispondenze = ORARIO_UNIVOCO.exec(turno.orario ?? '')
  if (!corrispondenze) return null
  const apre = `${corrispondenze[1]}:${corrispondenze[2]}`
  const chiude = `${corrispondenze[3]}:${corrispondenze[4]}`
  if (apre >= chiude) return null
  if (turno.inizio !== dataISO) return null
  if (ultimoGiornoCoperto(turno) !== dataISO) return null
  return {
    '@type': 'OpeningHoursSpecification',
    opens: apre,
    closes: chiude,
    validFrom: dataISO,
    validThrough: dataISO,
  }
}

function breadcrumb(canonico, voci) {
  return {
    '@id': `${canonico}#breadcrumb`,
    '@type': 'BreadcrumbList',
    itemListElement: voci.map((voce, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: voce.nome,
      item: voce.url,
    })),
  }
}

function briciolePerRotta(rotta, indice, canonico) {
  const home = { nome: TITOLO_HOME, url: `${SITE_URL}/` }
  if (rotta.tipo === 'provincia') {
    return breadcrumb(canonico, [
      home,
      { nome: titoloPagina(rotta, indice), url: `${SITE_URL}${percorsoProvincia(rotta.provincia)}` },
    ])
  }
  if (rotta.tipo === 'ambito') {
    const ambito = indice.ambiti.find((a) => a.id === rotta.ambitoId)
    if (!ambito) return null
    const voci = [home]
    const provincia = provinciaDaSigla(ambito.provincia)
    if (provincia) {
      voci.push({
        nome: titoloPagina({ tipo: 'provincia', provincia: provincia.sigla }, indice),
        url: `${SITE_URL}${percorsoProvincia(provincia.sigla)}`,
      })
    }
    voci.push({ nome: titoloPagina(rotta, indice), url: `${SITE_URL}${percorsoAmbito(ambito.id)}` })
    return breadcrumb(canonico, voci)
  }
  if (rotta.tipo === 'informativa') {
    return breadcrumb(canonico, [
      home,
      { nome: titoloPagina(rotta, indice), url: `${SITE_URL}${percorsoRotta(rotta)}` },
    ])
  }
  if (rotta.tipo === 'comune') {
    const comune = indice.comuni.find(c => c.slug === rotta.slug)
    if (!comune) return null
    const ambito = indice.ambiti.find(a => a.id === comune.ambitoId)
    const voci = [home]
    if (ambito) {
      const provincia = provinciaDaSigla(ambito.provincia)
      if (provincia) {
        voci.push({
          nome: titoloPagina({ tipo: 'provincia', provincia: provincia.sigla }, indice),
          url: `${SITE_URL}${percorsoProvincia(provincia.sigla)}`,
        })
      }
      voci.push({
        nome: titoloPagina({ tipo: 'ambito', ambitoId: ambito.id }, indice),
        url: `${SITE_URL}${percorsoAmbito(ambito.id)}`,
      })
    }
    voci.push({ nome: titoloPagina(rotta, indice), url: `${SITE_URL}${percorsoRotta(rotta)}` })
    return breadcrumb(canonico, voci)
  }
  if (rotta.tipo === 'archivio') {
    const ambito = indice.ambiti.find(a => a.id === rotta.ambitoId)
    const voci = [home]
    if (ambito) {
      const provincia = provinciaDaSigla(ambito.provincia)
      if (provincia) {
        voci.push({
          nome: titoloPagina({ tipo: 'provincia', provincia: provincia.sigla }, indice),
          url: `${SITE_URL}${percorsoProvincia(provincia.sigla)}`,
        })
      }
      voci.push({
        nome: titoloPagina({ tipo: 'ambito', ambitoId: ambito.id }, indice),
        url: `${SITE_URL}${percorsoAmbito(ambito.id)}`,
      })
    }
    voci.push({ nome: titoloPagina(rotta, indice), url: `${SITE_URL}${percorsoRotta(rotta)}` })
    return breadcrumb(canonico, voci)
  }
  return null
}

function itemListZone(rotta, indice, canonico) {
  if (rotta.tipo !== 'home' && rotta.tipo !== 'provincia') return null
  const ambiti = rotta.tipo === 'provincia'
    ? ambitiProvincia(indice, rotta.provincia)
    : indice.ambiti
  return {
    '@id': `${canonico}#zone`,
    '@type': 'ItemList',
    name: rotta.tipo === 'provincia' ? 'Zone e comuni della provincia' : 'Tutte le zone dell’Umbria',
    numberOfItems: ambiti.length,
    itemListElement: ambiti.map((ambito, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: etichettaBreve(ambito),
      url: `${SITE_URL}${percorsoAmbito(ambito.id)}`,
    })),
  }
}

function itemListFarmacie(dati, canonico) {
  const { rotta, indice, ambitoId, dataISO, chunk } = dati
  if (rotta.tipo !== 'home' && rotta.tipo !== 'ambito' && rotta.tipo !== 'comune') return null
  if (!ambitoId || !dataISO || !Array.isArray(chunk)) return null
  const ambito = indice.ambiti.find((a) => a.id === ambitoId)
  if (!ambito) return null
  const turni = turniPerGiorno({ ...indice, turni: chunk }, ambitoId, dataISO)
  if (turni.length === 0) return null

  const perNome = new Map()
  const idsUsati = new Set()
  const elementi = []
  for (const turno of turni) {
    const ore = openingHoursUnivoci(turno, dataISO)
    for (const farmacia of turno.farmacie ?? []) {
      let voce = perNome.get(farmacia.nome)
      if (!voce) {
        const base = `${canonico}#farmacia-${slugFarmacia(titleCase(farmacia.nome))}`
        let id = base
        let suffisso = 2
        while (idsUsati.has(id)) id = `${base}-${suffisso++}`
        idsUsati.add(id)
        const nodo = { '@id': id, '@type': 'Pharmacy', name: titleCase(farmacia.nome) }
        if (farmacia.telefono) nodo.telephone = farmacia.telefono
        if (farmacia.indirizzo) nodo.address = farmacia.indirizzo
        voce = { id, nodo }
        perNome.set(farmacia.nome, voce)
        elementi.push({
          '@type': 'ListItem',
          position: elementi.length + 1,
          item: { '@id': id },
        })
      }
      if (ore) {
        const esistenti = voce.nodo.openingHoursSpecification ?? []
        if (!esistenti.some((o) => o.opens === ore.opens && o.closes === ore.closes)) {
          voce.nodo.openingHoursSpecification = [...esistenti, ore]
        }
      }
    }
  }

  const lista = {
    '@id': `${canonico}#farmacie`,
    '@type': 'ItemList',
    name: `Farmacie di turno: ${ambito.nome} — ${formattaData(dataISO)}`,
    numberOfItems: elementi.length,
    itemListElement: elementi,
  }
  return { lista, nodi: [...perNome.values()].map((v) => v.nodo) }
}

function faqPage(rotta, indice, canonico) {
  if (rotta.tipo !== 'comune') return null
  const comune = indice.comuni.find(c => c.slug === rotta.slug)
  if (!comune) return null
  const ambito = indice.ambiti.find(a => a.id === comune.ambitoId)
  if (!ambito) return null

  const domande = [
    {
      '@type': 'Question',
      name: `Quali farmacie sono di turno a ${comune.nome} oggi?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `A ${comune.nome} le farmacie di turno oggi sono: [elenco delle farmacie]. I turni sono aggiornati con i dati ufficiali Federfarma Umbria.`,
      },
    },
    {
      '@type': 'Question',
      name: `Qual è l'orario di apertura delle farmacie a ${comune.nome} oggi?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `Le farmacie a ${comune.nome} oggi aprono alle [orario] e chiudono alle [orario]. Gli orari sono basati sui dati ufficiali Federfarma Umbria.`,
      },
    },
    {
      '@type': 'Question',
      name: `Dove posso trovare i turni delle farmacie a ${comune.nome}?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `I turni delle farmacie a ${comune.nome} sono disponibili su questo sito e nei PDF ufficiali Federfarma Umbria.`,
      },
    },
    {
      '@type': 'Question',
      name: `Quali comuni sono serviti dalla stessa rotazione di farmacie a ${comune.nome}?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `I comuni serviti dalla stessa rotazione di farmacie a ${comune.nome} sono: [elenco dei comuni].`,
      },
    },
    {
      '@type': 'Question',
      name: `Qual è la copertura temporale dei dati strutturati per ${comune.nome}?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `I dati strutturati per ${comune.nome} coprono il periodo dal [data inizio] al [data fine].`,
      },
    },
  ]

  return {
    '@id': `${canonico}#faq`,
    '@type': 'FAQPage',
    mainEntity: domande,
  }
}

export function jsonLdPerRotta(dati) {
  const { rotta, indice } = dati
  if (!rotta || rotta.tipo === 'non_trovata') return null
  const metadata = metadataPagina(rotta, indice)
  const canonico = metadata.canonico
  const grafo = []

  if (rotta.tipo === 'home') {
    grafo.push({
      '@id': ID_SITO,
      '@type': 'WebSite',
      url: `${SITE_URL}/`,
      name: TITOLO_HOME,
      inLanguage: 'it-IT',
    })
  }

  const pagina = {
    '@id': `${canonico}#webpage`,
    '@type': 'WebPage',
    url: canonico,
    name: metadata.titolo,
    description: metadata.descrizione,
    inLanguage: 'it-IT',
    isPartOf: { '@id': ID_SITO },
  }
  grafo.push(pagina)

  const briciole = briciolePerRotta(rotta, indice, canonico)
  if (briciole) grafo.push(briciole)

  const zone = itemListZone(rotta, indice, canonico)
  if (zone) grafo.push(zone)

  const farmacie = itemListFarmacie(dati, canonico)
  if (farmacie) {
    grafo.push(farmacie.lista, ...farmacie.nodi)
  }

  const faq = faqPage(rotta, indice, canonico)
  if (faq) grafo.push(faq)

  const principale = farmacie?.lista ?? zone ?? faq
  if (principale) pagina.mainEntity = { '@id': principale['@id'] }

  return { '@context': 'https://schema.org', '@graph': grafo }
}
