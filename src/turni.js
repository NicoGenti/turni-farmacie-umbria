export const TIPI = {
  festivo: { etichetta: 'Apertura festiva', ordine: 1 },
  diurno: { etichetta: 'Turno diurno', ordine: 2 },
  settimanale: { etichetta: 'Turno settimanale', ordine: 3 },
  diurno_continuato: { etichetta: 'Diurno continuato (13:00–16:00)', ordine: 4 },
  diurno_notturno: { etichetta: 'Servizio diurno e notturno', ordine: 5 },
  reperibilita: { etichetta: 'Reperibilità', ordine: 6 },
  notturno: { etichetta: 'Turno notturno', ordine: 7 },
  supporto: { etichetta: 'Farmacia di supporto', ordine: 8 },
}

export function toISO(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function oggiISO() {
  return toISO(new Date())
}

export function formattaData(iso, opzioni = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return ''
  const [y, m, d] = iso.split('-').map(Number)
  const data = new Date(y, m - 1, d)
  if (Number.isNaN(data.getTime())) return ''
  if (data.getFullYear() !== y || data.getMonth() !== m - 1 || data.getDate() !== d) return ''
  return new Intl.DateTimeFormat('it-IT', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', ...opzioni,
  }).format(data)
}

export function turniPerGiorno(dataset, ambitoId, dataISO) {
  return dataset.turni
    .filter((t) => t.ambito === ambitoId && t.inizio <= dataISO &&
      (t.fine > dataISO || (t.fineInclusiva && t.fine >= dataISO)))
    .sort((a, b) => (TIPI[a.tipo]?.ordine ?? 9) - (TIPI[b.tipo]?.ordine ?? 9))
}

export function raggruppaPerTipo(turni) {
  const gruppi = new Map()
  for (const t of turni) {
    if (!gruppi.has(t.tipo)) gruppi.set(t.tipo, [])
    gruppi.get(t.tipo).push(t)
  }
  return [...gruppi.entries()].sort(
    (a, b) => (TIPI[a[0]]?.ordine ?? 9) - (TIPI[b[0]]?.ordine ?? 9),
  )
}

const ACRONIMI = new Set(['SNC', 'SRL', 'SAS', 'SPA', 'DR', 'DR.SSA', 'DOTT', 'DOTT.SSA',
  'N', 'N.', 'AFAM', 'IASO', 'AITA', 'A.F.C.', 'SAS', 'S.N.C.', 'S.R.L.', 'S.A.S.', 'C'])

export function titleCase(nome) {
  return nome.toLowerCase().split(/(\s+)/).map((parola) => {
    if (!parola.trim()) return parola
    const upper = parola.toUpperCase().replace(/[.,]/g, '')
    if (ACRONIMI.has(upper) || ACRONIMI.has(parola.toUpperCase())) {
      return parola.toUpperCase()
    }
    if (parola.length <= 2 && parola === parola.toUpperCase()) return parola
    return parola.charAt(0).toUpperCase() + parola.slice(1)
  }).join('')
}

export function statoDaUrl(search, dataset, ultimaZona = null) {
  const params = new URLSearchParams(search)
  const zona = params.get('zona')
  const data = params.get('data')
  const valida = (id) => dataset.ambiti.some((a) => a.id === id)
  const ambitoId = valida(zona) ? zona
    : valida(ultimaZona) ? ultimaZona
      : dataset.ambiti[0].id
  const dataISO = data && formattaData(data) ? data : oggiISO()
  return { ambitoId, dataISO }
}

export function urlPerStato(ambitoId, dataISO) {
  const params = new URLSearchParams()
  params.set('zona', ambitoId)
  params.set('data', dataISO)
  return `?${params.toString()}`
}

export function etichettaBreve(ambito) {
  const { nome, comuni } = ambito
  if (comuni.length > 1 && (nome === comuni.join(' · ') || nome.startsWith(`${comuni[0]} · `))) {
    return `${comuni[0]} +${comuni.length - 1}`
  }
  const parentesi = nome.indexOf(' (')
  if (parentesi > 0) return nome.slice(0, parentesi)
  return nome
}

export function mapsUrl(farmacia, ambitoNome) {
  const q = [farmacia.nome, farmacia.indirizzo, ambitoNome].filter(Boolean).join(' ')
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q)
}

export function telUrl(telefono) {
  return 'tel:' + telefono.replace(/[^\d+]/g, '')
}
