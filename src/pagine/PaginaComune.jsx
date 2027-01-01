import Pagina from '../components/Pagina.jsx'
import Results from '../components/Results.jsx'
import GiornoSuccessivo from '../components/GiornoSuccessivo.jsx'
import {
  aggiungiGiorni, coperturaTurni, formattaData, mesiArchivio, toISO, turniPerGiorno,
} from '../turni.js'
import {
  PROVINCE, percorsoAmbito, percorsoArchivio, percorsoComune, percorsoDatiFonti,
  percorsoProvincia, slugAmbito,
} from '../percorsi.js'

const GIORNI_SETTIMANA = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']

// Griglia statica del mese: nessun componente interattivo, i turni sono
// conteggiati dai dati strutturati della zona.
function GrigliaMese({ dataset, ambitoId, mese, dataISO }) {
  const [anno, numeroMese] = mese.split('-').map(Number)
  const giorniTotali = new Date(anno, numeroMese, 0).getDate()
  const offset = (new Date(anno, numeroMese - 1, 1).getDay() + 6) % 7
  const celle = []
  for (let i = 0; i < offset; i += 1) celle.push(null)
  for (let giorno = 1; giorno <= giorniTotali; giorno += 1) {
    const iso = toISO(new Date(anno, numeroMese - 1, giorno))
    celle.push({
      iso,
      giorno,
      numero: turniPerGiorno(dataset, ambitoId, iso).length,
      oggi: iso === dataISO,
    })
  }
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {GIORNI_SETTIMANA.map((g) => (
          <span key={g} className="py-1 text-xs font-semibold text-content-muted">{g}</span>
        ))}
        {celle.map((cella, i) => (
          cella === null ? (
            <span key={`vuoto-${i}`} aria-hidden="true" />
          ) : (
            <span key={cella.iso} className={
              cella.oggi
                ? 'rounded-lg py-1.5 text-sm font-bold bg-action text-content-inverse'
                : cella.numero > 0
                  ? 'rounded-lg py-1.5 text-sm font-semibold bg-action-muted text-action-emphasis'
                  : 'rounded-lg py-1.5 text-sm bg-surface-muted text-content-muted'
            }>
              {cella.giorno}
            </span>
          )
        ))}
      </div>
      <p className="mt-2 text-xs text-content-muted">
        In evidenza i giorni con almeno un turno in dati strutturati; il giorno corrente è evidenziato.
      </p>
    </div>
  )
}

export default function PaginaComune({ comune, ambito, chunk, dati }) {
  const { indice, dataISO } = dati
  const provincia = PROVINCE.find((p) => p.sigla === comune.provincia)
  const dataset = chunk ? { ...indice, turni: chunk } : null
  const turniOggi = dataset && dataISO ? turniPerGiorno(dataset, comune.ambitoId, dataISO) : []
  const domani = dataISO ? aggiungiGiorni(dataISO, 1) : null
  const copertura = chunk ? coperturaTurni(chunk) : null
  const comuniZona = ambito ? (indice.comuni ?? []).filter((c) => c.ambitoId === ambito.id) : []
  const localitaZona = ambito
    ? ambito.comuni.filter((nome) => !comuniZona.some((c) => c.nome === nome))
    : []
  const mesi = chunk ? mesiArchivio(chunk) : []
  const meseCorrente = dataISO ? dataISO.slice(0, 7) : null
  const nFarmacieOggi = new Set(turniOggi.flatMap((t) => (t.farmacie ?? []).map((f) => f.nome))).size
  const fuoriCopertura = Boolean(dataISO && copertura && (dataISO < copertura.dal || dataISO > copertura.al))
  const primaFonte = ambito?.fonti?.find((f) => f.url)

  return (
    <Pagina
      titolo={`Farmacia di turno a ${comune.nome} oggi`}
      sottotitolo={`Turni, orari e telefoni delle farmacie aperte a ${comune.nome} (${comune.provincia}), con i PDF ufficiali Federfarma Umbria.`}
      dataset={indice}
    >
      <p id="sintesi-comune" className="mt-6 text-content-subtle">
        {ambito ? (
          <>
            A {comune.nome} il turno attivo oggi{dataISO ? <> ({formattaData(dataISO)})</> : null} è quello
            della zona{' '}
            <a className="font-semibold text-action-strong underline" href={percorsoAmbito(ambito.id)}>
              {ambito.nome}
            </a>
            : {nFarmacieOggi === 1 ? 'una farmacia' : `${nFarmacieOggi} farmacie`} in servizio nella
            rotazione che serve {comuniZona.length === 1 ? 'un solo comune' : `${comuniZona.length} comuni`}.
            {copertura ? (
              <>
                {' '}I dati strutturati coprono il periodo dal{' '}
                {formattaData(copertura.dal, { weekday: undefined })} al{' '}
                {formattaData(copertura.al, { weekday: undefined })}.
              </>
            ) : (
              ' Per questa zona non ci sono ancora turni digitalizzati.'
            )}
            {' '}In caso di dubbio fa sempre fede il PDF ufficiale.
          </>
        ) : (
          <>
            A {comune.nome} ({provincia.nome}) non è possibile mostrare i turni di oggi: nessuna
            delle {indice.ambiti.length} zone dei turni pubblicate da Federfarma Umbria dichiara
            questo comune nei propri dati strutturati. Il servizio notturno e festivo in Umbria è
            organizzato per zone che raggruppano più comuni: il turno più vicino si trova nella
            pagina della provincia di {provincia.nome} o nei PDF ufficiali.
          </>
        )}
      </p>

      {fuoriCopertura && primaFonte && (
        <div className="mt-4 rounded-xl border border-warning bg-warning-subtle p-card-sm">
          <p className="font-semibold text-warning-content">
            Attenzione: la data di oggi è fuori dal periodo coperto dai dati strutturati.
          </p>
          <p className="mt-1 text-sm text-warning-content">
            Il turno pubblicato qui sotto potrebbe non essere aggiornato. Apri il{' '}
            <a className="font-semibold underline" href={primaFonte.url} target="_blank" rel="noreferrer">
              PDF ufficiale Federfarma
            </a>{' '}
            e verifica il turno valido: fa sempre fede il documento ufficiale.
          </p>
        </div>
      )}

      {ambito && dataset && dataISO ? (
        <>
          <Results dataset={dataset} ambito={ambito} dataISO={dataISO} turni={turniOggi} />
          <GiornoSuccessivo dataset={dataset} ambito={ambito} dataISO={dataISO} />

          <section aria-labelledby="calendario-comune-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
            <h2 id="calendario-comune-titolo" className="text-lg font-semibold">Calendario dei turni del mese</h2>
            {meseCorrente && (
              <div className="mt-3">
                <GrigliaMese dataset={dataset} ambitoId={ambito.id} mese={meseCorrente} dataISO={dataISO} />
              </div>
            )}
            {mesi.length > 0 && (
              <>
                <h3 className="mt-4 text-base font-semibold">Archivi mensili della zona</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {mesi.map((m) => (
                    <li key={m}>
                      <a className="inline-flex min-h-touch items-center rounded-lg border border-action px-3 py-1.5 text-sm font-semibold text-action-strong hover:bg-action-subtle"
                        href={percorsoArchivio(slugAmbito(ambito.id), m)}>
                        {m}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      ) : (
        <section aria-labelledby="nessuna-zona-titolo" className="mt-6 rounded-xl border border-warning bg-warning-subtle p-card-sm">
          <h2 id="nessuna-zona-titolo" className="font-semibold text-warning-content">
            Nessuna zona dei turni associata a {comune.nome}
          </h2>
          <p className="mt-1 text-sm text-warning-content">
            Non pubblichiamo turni per questo comune perché i dati ufficiali non lo collegano a
            nessuna zona: preferiamo un avviso onesto a dati inventati.
          </p>
        </section>
      )}

      <section aria-labelledby="comuni-zona-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="comuni-zona-titolo" className="text-lg font-semibold">
          {ambito ? 'Comuni e località della stessa rotazione' : 'Come trovare il turno'}
        </h2>
        {ambito ? (
          <>
            <p className="mt-1 text-sm text-content-muted">
              La zona {ambito.nome} serve {comuniZona.length === 1 ? 'un comune' : `${comuniZona.length} comuni`}:
            </p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {comuniZona.map((c) => (
                <li key={c.slug}>
                  <a className="font-semibold text-action-strong underline" href={percorsoComune(c.slug)}>
                    {c.nome}
                  </a>
                </li>
              ))}
              {localitaZona.map((nome) => (
                <li key={nome} className="text-content-subtle">{nome}</li>
              ))}
            </ul>
          </>
        ) : (
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-content-subtle">
            <li>
              Zone e PDF ufficiali della{' '}
              <a className="font-semibold text-action-strong underline" href={percorsoProvincia(comune.provincia)}>
                provincia di {provincia.nome}
              </a>
            </li>
            <li>
              Elenco completo delle{' '}
              <a className="font-semibold text-action-strong underline" href="/">zone dei turni dell&apos;Umbria</a>
            </li>
            <li>
              <a className="font-semibold text-action-strong underline" href={indice.meta.fonte} target="_blank" rel="noreferrer">
                Pagina dei turni sul sito Federfarma Umbria
              </a>
            </li>
            <li>
              <a className="font-semibold text-action-strong underline" href={percorsoDatiFonti()}>
                Metodologia e fonti dei dati
              </a>
            </li>
          </ul>
        )}
      </section>

      <section aria-labelledby="copertura-comune-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="copertura-comune-titolo" className="text-lg font-semibold">Copertura temporale</h2>
        {copertura ? (
          <p className="mt-2 text-sm text-content-subtle">
            I dati strutturati della zona {ambito.nome} coprono il periodo dal{' '}
            {formattaData(copertura.dal, { weekday: undefined })} al{' '}
            {formattaData(copertura.al, { weekday: undefined })}. Fuori da queste date fa sempre
            fede il PDF ufficiale.
          </p>
        ) : (
          <p className="mt-2 text-sm text-content-subtle">
            {ambito
              ? 'Nessun dato strutturato disponibile per questa zona: la copertura temporale si legge dal PDF ufficiale qui sotto.'
              : `Nessuna copertura dichiarata per ${comune.nome}: questo comune non è collegato a una zona nei dati ufficiali.`}
          </p>
        )}
      </section>

      {ambito && (
        <section aria-labelledby="fonti-comune-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
          <h2 id="fonti-comune-titolo" className="text-lg font-semibold">Fonti ufficiali (PDF Federfarma Umbria)</h2>
          <p className="mt-1 text-sm text-content-muted">
            In caso di dubbio fa sempre fede il documento ufficiale.
          </p>
          <ul className="mt-3 space-y-2">
            {ambito.fonti.map((f, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
                <span className="text-sm">
                  <span className="font-medium">{f.etichetta}</span>
                  <span className="text-content-muted"> · {f.comune}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-sm font-semibold ${
                    f.strutturato ? 'bg-action-muted text-action-emphasis' : 'bg-surface-strong text-content-subtle'
                  }`}>
                    {f.strutturato ? 'dati strutturati' : 'solo PDF'}
                  </span>
                  <a href={f.url} target="_blank" rel="noreferrer"
                    className="inline-flex min-h-touch items-center rounded-lg border border-action px-3 py-1.5 text-sm font-semibold text-action-strong hover:bg-action-subtle">
                    Apri PDF
                  </a>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Pagina>
  )
}
