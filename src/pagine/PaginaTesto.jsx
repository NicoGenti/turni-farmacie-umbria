import Pagina from '../components/Pagina.jsx'
import { CONTENUTI } from '../contenuti.js'

function Sezione({ sezione }) {
  return (
    <section className="mt-6">
      <h2 className="text-lg font-semibold">{sezione.titolo}</h2>
      {sezione.paragrafi?.map((paragrafo) => (
        <p key={paragrafo} className="mt-2 text-content-subtle">{paragrafo}</p>
      ))}
      {sezione.elenco && (
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-content-subtle">
          {sezione.elenco.map((voce) => <li key={voce}>{voce}</li>)}
        </ul>
      )}
      {sezione.collegamenti && (
        <ul className="mt-2 space-y-1">
          {sezione.collegamenti.map((collegamento) => (
            <li key={collegamento.href}>
              <a className="inline-flex min-h-touch min-w-touch items-center font-semibold text-action-strong underline" href={collegamento.href} target="_blank" rel="noreferrer">
                {collegamento.testo}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function PaginaTesto({ slug, indice }) {
  const contenuto = CONTENUTI[slug]

  return (
    <Pagina titolo={contenuto.titolo} sottotitolo={contenuto.sommario} dataset={indice}>
      <p className="text-sm">
        <a className="inline-flex min-h-touch min-w-touch items-center font-semibold text-action-strong underline" href="/">
          Farmacie di turno in Umbria
        </a>
      </p>
      <article aria-label={contenuto.titolo}>
        {contenuto.sezioni.map((sezione) => <Sezione key={sezione.titolo} sezione={sezione} />)}
      </article>
    </Pagina>
  )
}
