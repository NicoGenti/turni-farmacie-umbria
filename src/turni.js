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

export function aggiungiGiorni(iso, giorni) {
  const [y, m, d] = iso.split('-').map(Number)
  return toISO(new Date(y, m - 1, d + giorni))
}

export function ultimoGiornoCoperto(turno) {
  return turno.fineInclusiva ? turno.fine : aggiungiGiorni(turno.fine, -1)
}

export function coperturaTurni(turni) {
  let dal = null
  let al = null
  for (const t of turni) {
    const ultimo = ultimoGiornoCoperto(t)
    if (ultimo < t.inizio) continue
    if (dal === null || t.inizio < dal) dal = t.inizio
    if (al === null || ultimo > al) al = ultimo
  }
  return dal === null ? null : { dal, al }
}

// Mesi (AAAA-MM) in cui la zona ha almeno un turno con dati strutturati:
// solo questi mesi hanno una pagina archivio, nessun mese è costruito da un modello.
export function mesiArchivio(turni) {
  const mesi = new Set()
  for (const turno of turni) {
    const ultimo = ultimoGiornoCoperto(turno)
    if (ultimo < turno.inizio) continue
    const [inizioAnno, inizioMese] = turno.inizio.split('-').map(Number)
    const [fineAnno, fineMese] = ultimo.split('-').map(Number)
    let anno = inizioAnno
    let mese = inizioMese
    while (anno < fineAnno || (anno === fineAnno && mese <= fineMese)) {
      mesi.add(`${anno}-${String(mese).padStart(2, '0')}`)
      mese += 1
      if (mese > 12) {
        mese = 1
        anno += 1
      }
    }
  }
  return [...mesi].sort()
}

// Slug URL dal nome del comune: minuscole, senza accenti, parole separate da trattini.
export function slugDaNome(nome) {
  return nome
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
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
