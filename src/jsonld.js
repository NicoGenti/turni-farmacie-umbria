// Builder JSON-LD condiviso tra pre-rendering e navigazione client (issue #55, ramo 3).
// Un solo grafo per pagina, coerente con il contenuto visibile e con le URL canoniche:
// WebSite (solo home), WebPage, BreadcrumbList delle zone (home e province)
// e Pharmacy dei turni del giorno mostrato. OpeningHoursSpecification solo quando
// data e orario sono univoci (singolo giorno coperto, orario HH:MM-HH:MM nello stesso
// giorno). FAQPage solo sulle pagine comune, e solo con risposte derivate dai
// dati mostrati nella pagina: nessun segnaposto, nessuna risposta inventata.
// Mai Event, recensioni o Organization non verificata.
import { SITE_URL } from './config.js'
import { metadataPagina } from './seo.js'
import {
  TITOLO_HOME, ambitiProvincia, percorsoAmbito, percorsoProvincia, percorsoRotta,
  provinciaDaSigla, titoloPagina,
} from './percorsi.js'
import {
  coperturaTurni, etichettaBreve, formattaData, titleCase, turniPerGiorno,
  ultimoGiornoCoperto,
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

// FAQPage solo per le pagine comune e solo con risposte derivabili dai dati
// della pagina (turni del giorno, telefoni, orari, comuni della zona, copertura).
// Se non si raggiungono almeno 3 risposte reali, nessun FAQPage.
function faqPage(dati, canonico) {
  const { rotta, indice, dataISO, chunk } = dati
  if (rotta.tipo !== 'comune') return null
  const comune = (indice.comuni ?? []).find((c) => c.slug === rotta.slug)
  if (!comune) return null
  const ambito = indice.ambiti.find((a) => a.id === comune.ambitoId)
  if (!ambito || !dataISO || !Array.isArray(chunk)) return null

  const dataset = { ...indice, turni: chunk }
  const turni = turniPerGiorno(dataset, comune.ambitoId, dataISO)
  const domande = []

  if (turni.length > 0) {
    const nomi = [...new Set(turni.flatMap((t) => (t.farmacie ?? []).map((f) => titleCase(f.nome))))]
    if (nomi.length > 0) {
      domande.push({
        '@type': 'Question',
        name: `Quali farmacie sono di turno a ${comune.nome} oggi?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `A ${comune.nome} le farmacie di turno oggi, ${formattaData(dataISO)}, sono: ${nomi.join(', ')}. I turni sono quelli della zona ${ambito.nome}, dai dati ufficiali Federfarma Umbria.`,
        },
      })
    }
    const conTelefono = turni.flatMap((t) => t.farmacie ?? []).filter((f) => f.telefono)
    if (conTelefono.length > 0) {
      const elenco = [...new Map(conTelefono.map((f) => [titleCase(f.nome), f.telefono])).entries()]
        .map(([nome, telefono]) => `${nome} (${telefono})`).join(', ')
      domande.push({
        '@type': 'Question',
        name: `Chi devo chiamare per sapere quale farmacia è aperta a ${comune.nome}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Puoi chiamare direttamente le farmacie di turno a ${comune.nome}: ${elenco}.`,
        },
      })
    }
    const orari = [...new Set(turni.map((t) => t.orario).filter(Boolean))]
    if (orari.length > 0) {
      domande.push({
        '@type': 'Question',
        name: `A che ora sono aperte le farmacie di turno a ${comune.nome} oggi?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Gli orari di servizio dichiarati dai dati per ${formattaData(dataISO)} sono: ${orari.join('; ')}. Per gli orari di apertura ordinaria di ciascuna farmacia fa fede il PDF ufficiale Federfarma Umbria.`,
        },
      })
    }
    const notturni = turni.filter((t) => /notturn/i.test(t.tipo ?? ''))
    if (notturni.length > 0) {
      const nomiNotturno = [...new Set(notturni.flatMap((t) => (t.farmacie ?? []).map((f) => titleCase(f.nome))))]
      const orariNotturno = [...new Set(notturni.map((t) => t.orario).filter(Boolean))]
      domande.push({
        '@type': 'Question',
        name: `Quale farmacia è aperta stanotte a ${comune.nome}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Per la notte del ${formattaData(dataISO)} i dati della zona ${ambito.nome} indicano ${nomiNotturno.join(', ')}${orariNotturno.length > 0 ? ` con orario ${orariNotturno.join('; ')}` : ''}. Fa fede il PDF ufficiale Federfarma Umbria.`,
        },
      })
    }
  }

  const comuniZona = (indice.comuni ?? []).filter((c) => c.ambitoId === ambito.id)
  if (comuniZona.length > 0) {
    domande.push({
      '@type': 'Question',
      name: `Quali comuni seguono la stessa rotazione delle farmacie di ${comune.nome}?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `La zona ${ambito.nome} serve ${comuniZona.length} comuni: ${comuniZona.map((c) => c.nome).join(', ')}.`,
      },
    })
  }

  const copertura = coperturaTurni(chunk)
  if (copertura) {
    domande.push({
      '@type': 'Question',
      name: `Fino a quando sono pubblicati i turni di ${comune.nome}?`,
      acceptedAnswer: {
        '@type': 'Answer',
        text: `I dati strutturati della zona ${ambito.nome} coprono il periodo dal ${formattaData(copertura.dal)} al ${formattaData(copertura.al)}. Oltre questa data fa fede il PDF ufficiale Federfarma Umbria.`,
      },
    })
  }

  if (domande.length < 3) return null
  return {
    '@id': `${canonico}#faq`,
    '@type': 'FAQPage',
    mainEntity: domande.slice(0, 5),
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

  const faq = faqPage(dati, canonico)
  if (faq) grafo.push(faq)

  const principale = farmacie?.lista ?? zone ?? faq
  if (principale) pagina.mainEntity = { '@id': principale['@id'] }

  return { '@context': 'https://schema.org', '@graph': grafo }
}
