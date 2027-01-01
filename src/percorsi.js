import { formattaData } from './turni.js'

export const PROVINCE = [
  { sigla: 'PG', slug: 'perugia', nome: 'Perugia' },
  { sigla: 'TR', slug: 'terni', nome: 'Terni' },
]

export const INFORMATIVE = [
  { slug: 'guida', titolo: 'Guida ai turni delle farmacie' },
  { slug: 'fonti-e-metodo', titolo: 'Fonti e metodo' },
  { slug: 'guida-dati', titolo: 'Guida ai dati' },
]

// "terni" è sia la sigla della provincia sia l'id dell'ambito del comune di Terni:
// le pagine provincia occupano /turni/perugia/ e /turni/terni/, quindi l'ambito
// del comune usa lo slug dedicato.
const SLUG_AMBITI = { terni: 'terni-citta' }
const ID_DA_SLUG = Object.fromEntries(
  Object.entries(SLUG_AMBITI).map(([id, slug]) => [slug, id]),
)
const PERCORSO_PROVINCIA = new Map(PROVINCE.map((p) => [p.sigla, `/turni/${p.slug}/`]))
const INFORMATIVA_DA_SLUG = new Map(INFORMATIVE.map((i) => [i.slug, i]))

export const TITOLO_HOME = 'Farmacie di turno in Umbria'

function normalizeName(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function slugAmbito(id) {
  return SLUG_AMBITI[id] ?? id
}

export function provinciaDaSigla(sigla) {
  return PROVINCE.find((p) => p.sigla === sigla) ?? null
}

export function ambitiProvincia(indice, sigla) {
  return indice.ambiti.filter((a) => a.provincia === sigla)
}

export function percorsoProvincia(sigla) {
  return PERCORSO_PROVINCIA.get(sigla) ?? null
}

export function percorsoAmbito(id) {
  return `/turni/${slugAmbito(id)}/`
}

export function percorsoInformativa(slug) {
  return `/${slug}/`
}

export function percorsoRotta(rotta) {
  if (rotta?.tipo === 'ambito') return percorsoAmbito(rotta.ambitoId)
  if (rotta?.tipo === 'provincia') {
    const percorso = percorsoProvincia(rotta.provincia)
    if (!percorso) throw new Error(`Provincia senza percorso: ${rotta.provincia}`)
    return percorso
  }
  if (rotta?.tipo === 'informativa') return percorsoInformativa(rotta.slug)
  return '/'
}

export function rottaDaPercorso(percorso, indice) {
  const sentiero = (percorso.split('?')[0] || '/').replace(/\/{2,}/g, '/')
  const normalizzato = sentiero.endsWith('/') ? sentiero : `${sentiero}/`
  if (normalizzato === '/') return { tipo: 'home' }
  const provincia = PROVINCE.find((p) => percorsoProvincia(p.sigla) === normalizzato)
  if (provincia) return { tipo: 'provincia', provincia: provincia.sigla }
  const informativa = INFORMATIVE.find((i) => percorsoInformativa(i.slug) === normalizzato)
  if (informativa) return { tipo: 'informativa', slug: informativa.slug }
  const trovato = normalizzato.match(/^\/turni\/([a-z0-9-]{1,60})\/$/)
  if (trovato) {
    const id = ID_DA_SLUG[trovato[1]] ?? trovato[1]
    if (indice.ambiti.some((a) => a.id === id)) return { tipo: 'ambito', ambitoId: id }
  }
  return { tipo: 'non_trovata' }
}

export function dataDaQuery(search) {
  const data = new URLSearchParams(search).get('data')
  return data && formattaData(data) ? data : null
}

export function statoDaUrl(percorso, search, indice) {
  const rotta = rottaDaPercorso(percorso, indice)
  const zona = new URLSearchParams(search).get('zona')
  const dataISO = dataDaQuery(search)
  const ambitoLegacy = rotta.tipo === 'home' && zona && indice.ambiti.some((a) => a.id === zona)
    ? zona
    : null
  return {
    rotta: ambitoLegacy ? { tipo: 'ambito', ambitoId: ambitoLegacy } : rotta,
    dataISO,
    ambitoLegacy: Boolean(ambitoLegacy),
  }
}

export function urlPerStato(rotta, dataISO, oggi) {
  const percorso = percorsoRotta(rotta)
  return dataISO && dataISO !== oggi ? `${percorso}?data=${dataISO}` : percorso
}

export function ambitoIniziale(rotta, indice) {
  if (rotta.tipo === 'ambito') return rotta.ambitoId
  if (rotta.tipo === 'provincia') {
    return ambitiProvincia(indice, rotta.provincia)[0]?.id ?? indice.ambiti[0].id
  }
  return indice.ambiti[0].id
}

const LIMITE_TITOLO = 70

// Bing Webmaster Tools segnala come warning i title oltre i 70 caratteri
function titoloAmbito(ambito) {
  const titolo = `Farmacie di turno: ${ambito.nome}`
  if (titolo.length <= LIMITE_TITOLO) return titolo
  const parentesi = ambito.nome.indexOf(' (')
  const comuni = ambito.comuni ?? []
  const nomeBreve = parentesi > 0 ? ambito.nome.slice(0, parentesi)
    : comuni.length > 1 ? `${comuni[0]} e altri ${comuni.length - 1} comuni`
    : null
  const ridotto = nomeBreve ? `Farmacie di turno: ${nomeBreve}` : null
  return ridotto && ridotto.length <= LIMITE_TITOLO
    ? ridotto
    : `${titolo.slice(0, LIMITE_TITOLO - 1).trimEnd()}\u2026`
}

export function titoloPagina(rotta, indice) {
  if (rotta.tipo === 'ambito') {
    const ambito = indice.ambiti.find((a) => a.id === rotta.ambitoId)
    return ambito ? titoloAmbito(ambito) : TITOLO_HOME
  }
  if (rotta.tipo === 'provincia') {
    const provincia = provinciaDaSigla(rotta.provincia)
    return provincia ? `Farmacie di turno in provincia di ${provincia.nome}` : TITOLO_HOME
  }
  if (rotta.tipo === 'informativa') {
    return INFORMATIVA_DA_SLUG.get(rotta.slug)?.titolo ?? TITOLO_HOME
  }
  if (rotta.tipo === 'non_trovata') return 'Pagina non trovata'
  return TITOLO_HOME
}
