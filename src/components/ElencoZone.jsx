import { PROVINCE, ambitiProvincia, percorsoAmbito, percorsoProvincia } from '../percorsi.js'
import { etichettaBreve } from '../turni.js'

export default function ElencoZone({ indice, provincia = null, titoloId = 'zone-titolo' }) {
  const gruppi = PROVINCE
    .filter((p) => !provincia || p.sigla === provincia)
    .map((p) => ({ ...p, ambiti: ambitiProvincia(indice, p.sigla) }))
    .filter((g) => g.ambiti.length > 0)

  return (
    <section aria-labelledby={titoloId} className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
      <h2 id={titoloId} className="text-lg font-semibold">
        {provincia ? 'Zone e comuni della provincia' : 'Tutte le zone dell’Umbria'}
      </h2>
      <p className="mt-1 text-sm text-content-muted">
        Ogni zona raccoglie i comuni che condividono la stessa rotazione dei turni.
      </p>
      {gruppi.map((gruppo) => (
        <div key={gruppo.sigla} className="mt-4">
          <h3 className="text-base font-semibold">
            <a className="text-action-strong underline" href={percorsoProvincia(gruppo.sigla)}>
              Provincia di {gruppo.nome}
            </a>
            <span className="ml-2 text-sm font-normal text-content-muted">
              {gruppo.ambiti.length} zone
            </span>
          </h3>
          <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {gruppo.ambiti.map((ambito) => (
              <li key={ambito.id}>
                <a className="inline-flex min-h-touch min-w-touch items-center text-sm text-action-strong underline" href={percorsoAmbito(ambito.id)}>
                  {etichettaBreve(ambito)}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
