export function rimuoviUltimaZona() {
  try {
    window.localStorage.removeItem('ultimaZona')
  } catch {}
}
