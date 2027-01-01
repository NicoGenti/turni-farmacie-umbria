import Pagina from '../components/Pagina.jsx'
import { SITE_URL } from '../config.js'

export default function PaginaDatiFonti({ indice }) {
  const nAmbiti = indice.ambiti.length
  const nComuni = (indice.comuni ?? []).length
  const nStrutturati = indice.ambiti.filter((a) => a.stato === 'strutturato').length

  return (
    <Pagina
      titolo="Dati e fonti"
      sottotitolo="Metodo, fonti ufficiali e documentazione dei dati strutturati delle farmacie di turno in Umbria."
      dataset={indice}
    >
      <section aria-labelledby="metodo-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="metodo-titolo" className="text-lg font-semibold">Metodo</h2>
        <p className="mt-2 text-sm text-content-subtle">
          I turni delle farmacie dell&apos;Umbria sono pubblicati da Federfarma Umbria in
          documenti PDF, uno per zona. Questo sito ricostruisce ogni giorno quei PDF in dati
          strutturati e genera le pagine. La pipeline è:
        </p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-content-subtle">
          <li>Scarico dei PDF ufficiali dalla pagina dei turni del sito Federfarma Umbria.</li>
          <li>Estrazione del testo (inclusa l&apos;analisi ottica dei caratteri quando necessario) e interpretazione dei calendari dei turni.</li>
          <li>Validazione dei dati estratti: date, orari, farmacie e copertura dichiarata di ogni zona.</li>
          <li>Build giornaliera con pre-rendering di tutte le pagine in HTML statico.</li>
          <li>Monitoraggio delle fonti: checksum di ogni PDF e controllo HTTP, con fallimento esplicito del build se una fonte sparisce o cambia struttura.</li>
        </ol>
        <p className="mt-3 text-sm text-content-subtle">
          Ogni pagina dichiara la propria finestra di copertura: se i dati non coprono la data
          odierna, la pagina mostra un avviso esplicito e il link al PDF ufficiale, mai un turno
          non verificato presentato come attuale. Dati aggiornati al {indice.meta.generatoIl}.
        </p>
      </section>

      <section aria-labelledby="fonti-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="fonti-titolo" className="text-lg font-semibold">Fonti ufficiali</h2>
        <p className="mt-2 text-sm text-content-subtle">
          Fonte unica e autorevole dei dati:{' '}
          <a className="font-semibold text-action-strong underline" href={indice.meta.fonte} target="_blank" rel="noreferrer">
            Federfarma Umbria, pagina dei turni delle farmacie
          </a>
          . I documenti PDF originali sono pubblicati lì e sono linkati zona per zona in ogni
          pagina di questo sito ({nAmbiti} zone, di cui {nStrutturati} con dati strutturati, e{' '}
          {nComuni} comuni umbri). Federfarma Umbria è l&apos;unico titolare dei dati: questo
          servizio li ripubblica in forma aggregata citando sempre l&apos;origine.
        </p>
      </section>

      <section aria-labelledby="precedenza-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="precedenza-titolo" className="text-lg font-semibold">Precedenza del PDF ufficiale</h2>
        <p className="mt-2 text-sm text-content-subtle">
          In caso di dubbio fa sempre fede il PDF ufficiale pubblicato da Federfarma Umbria.
          I dati strutturati di questo sito sono una ricostruzione automatica e possono
          contenere ritardi o imprecisioni: prima di raggiungere una farmacia, verifica
          l&apos;orario sul documento ufficiale linkato nella pagina della zona.
        </p>
      </section>

      <section aria-labelledby="indice-json-titolo" className="mt-6 rounded-2xl bg-surface p-card shadow-sm ring-1 ring-line">
        <h2 id="indice-json-titolo" className="text-lg font-semibold">Documentazione dell&apos;indice JSON</h2>
        <p className="mt-2 text-sm text-content-subtle">
          L&apos;indice pubblico delle zone e dei comuni è disponibile in{' '}
          <a className="font-semibold text-action-strong underline" href={`${SITE_URL}/dati/v1/indice.json`} target="_blank" rel="noreferrer">
            /dati/v1/indice.json
          </a>{' '}
          e il contratto dei dati in{' '}
          <a className="font-semibold text-action-strong underline" href={`${SITE_URL}/dati/v1/schema.json`} target="_blank" rel="noreferrer">
            /dati/v1/schema.json
          </a>
          . L&apos;indice contiene:
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-content-subtle">
          <li><code>meta</code>: data di generazione, fonte e disclaimer.</li>
          <li><code>ambiti</code>: le {nAmbiti} zone con nome, provincia, comuni serviti, stato (dati strutturati o solo PDF), note, fonti PDF e file chunk dei turni.</li>
          <li><code>comuni</code>: i {nComuni} comuni umbri con codice ISTAT, provincia, slug della pagina e zona dei turni associata (o null).</li>
        </ul>
        <p className="mt-3 text-sm text-content-subtle">
          L&apos;indice si aggiorna a ogni build giornaliera ed è lo stesso dato con cui
          vengono generate le pagine.
        </p>
      </section>
    </Pagina>
  )
}
