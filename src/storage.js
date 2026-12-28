// Accesso a localStorage isolato in questo modulo: il test di sicurezza
// (tests/sicurezza.mjs) consente queste API solo qui e solo per la chiave
// "ultimaZona" (issue #31). Nessun altro dato viene letto o scritto.

export function leggiUltimaZona() {
  try {
    return window.localStorage.getItem('ultimaZona')
  } catch {
    return null
  }
}

export function salvaUltimaZona(ambitoId) {
  try {
    window.localStorage.setItem('ultimaZona', ambitoId)
  } catch {}
}
