import { PROVINCE, percorsoComune } from '../percorsi.js'

// Elenco dei comuni umbri con pagina dedicata, raggruppati per provincia.
// Renderizzato solo nella home: ogni voce linka /comune/<slug>/.
export default function ElencoComuni({ indice }) {
  const comuni = indice.comuni ?? []
  if (comuni.length === 0) return null

  return (
    <section aria-labelledby="elenco-comuni-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
      <h2 id="elenco-comuni-titolo" className="text-lg font-semibold">Tutti i comuni dell&apos;Umbria</h2>
      <p className="mt-1 text-sm text-content-muted">
        Ogni comune ha una pagina con i turni della propria zona: {comuni.length} comuni.
      </p>
      {PROVINCE.map((provincia) => {
        const dellaProvincia = comuni.filter((c) => c.provincia === provincia.sigla)
        if (dellaProvincia.length === 0) return null
        return (
          <div key={provincia.sigla} className="mt-4">
            <h3 className="text-base font-semibold">Provincia di {provincia.nome}</h3>
            <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {dellaProvincia.map((comune) => (
                <li key={comune.slug}>
                  <a className="inline-flex min-h-touch min-w-touch items-center text-sm text-action-strong underline"
                    href={percorsoComune(comune.slug)}>
                    {comune.nome}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
