import { etichettaBreve, formattaData } from './turni.js'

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
const SUFFISSO_TITOLO = ' | Turni Farmacie Umbria'

export const TITOLO_HOME = 'Farmacie di turno in Umbria'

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

export function percorsoComune(slug) {
  return `/comune/${slug}/`
}

export function percorsoArchivio(zoneSlug, yyyyMm) {
  return `/archivio/${zoneSlug}/${yyyyMm}/`
}

export function percorsoDatiFonti() {
  return '/dati-e-fonti/'
}

export function percorsoRotta(rotta) {
  if (rotta?.tipo === 'ambito') return percorsoAmbito(rotta.ambitoId)
  if (rotta?.tipo === 'provincia') {
    const percorso = percorsoProvincia(rotta.provincia)
    if (!percorso) throw new Error(`Provincia senza percorso: ${rotta.provincia}`)
    return percorso
  }
  if (rotta?.tipo === 'informativa') return percorsoInformativa(rotta.slug)
  if (rotta?.tipo === 'comune') return percorsoComune(rotta.slug)
  if (rotta?.tipo === 'archivio') return percorsoArchivio(rotta.zoneSlug, rotta.yyyyMm)
  if (rotta?.tipo === 'dati-fonti') return percorsoDatiFonti()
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
  const comuneMatch = normalizzato.match(/^\/comune\/([a-z0-9-]{1,60})\/$/)
  if (comuneMatch) {
    const slug = comuneMatch[1]
    const comune = (indice.comuni ?? []).find((c) => c.slug === slug)
    if (comune) return { tipo: 'comune', slug, ambitoId: comune.ambitoId }
  }
  const archivioMatch = normalizzato.match(/^\/archivio\/([a-z0-9-]{1,60})\/(\d{4}-\d{2})\/$/)
  if (archivioMatch) {
    const zoneSlug = archivioMatch[1]
    const yyyyMm = archivioMatch[2]
    const ambito = indice.ambiti.find((a) => slugAmbito(a.id) === zoneSlug)
    // Ogni mese con dati strutturati ha una pagina archivio, anche futuro:
    // la validità dei mesi è decisa dai dati, non dalla data odierna.
    if (ambito) return { tipo: 'archivio', zoneSlug, yyyyMm, ambitoId: ambito.id }
  }
  if (normalizzato === '/dati-e-fonti/') return { tipo: 'dati-fonti' }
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
  if (rotta.tipo === 'comune') {
    const comune = (indice.comuni ?? []).find((c) => c.slug === rotta.slug)
    if (!comune) return TITOLO_HOME
    // Pattern richiesto: "Farmacia di turno a [Comune] oggi | Turni Farmacie Umbria".
    // Per i comuni con nome lungo si omette il suffisso per restare entro 70 caratteri.
    const titolo = `Farmacia di turno a ${comune.nome} oggi${SUFFISSO_TITOLO}`
    return titolo.length <= LIMITE_TITOLO ? titolo : `Farmacia di turno a ${comune.nome} oggi`
  }
  if (rotta.tipo === 'archivio') {
    const ambito = indice.ambiti.find((a) => slugAmbito(a.id) === rotta.zoneSlug)
    if (!ambito) return TITOLO_HOME
    const [yyyy, mm] = rotta.yyyyMm.split('-')
    const mese = new Date(Number(yyyy), Number(mm) - 1, 1)
      .toLocaleString('it-IT', { month: 'long' })
    const completo = `Archivio turni ${etichettaBreve(ambito)} ${mese} ${yyyy}`
    if (completo.length <= LIMITE_TITOLO) return completo
    const daSlug = `Archivio turni ${slugAmbito(ambito.id)} ${mese} ${yyyy}`
    return daSlug.length <= LIMITE_TITOLO ? daSlug : `${daSlug.slice(0, LIMITE_TITOLO - 1).trimEnd()}\u2026`
  }
  if (rotta.tipo === 'dati-fonti') {
    return 'Dati e fonti'
  }
  if (rotta.tipo === 'non_trovata') return 'Pagina non trovata'
  return TITOLO_HOME
}
