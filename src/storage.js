// Unico punto del codice che tocca lo storage: il test di sicurezza
// (tests/sicurezza.mjs) consente qui solo window.localStorage.removeItem
// per la chiave legacy "ultimaZona" (issue #51); nessuna lettura, nessuna
// scrittura, nessun altro dato.
export function rimuoviUltimaZona() {
  try {
    window.localStorage.removeItem('ultimaZona')
  } catch {}
}
