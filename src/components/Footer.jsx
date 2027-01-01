import { INFORMATIVE, percorsoDatiFonti, percorsoInformativa } from '../percorsi.js'

function LinkFooter({ href, children }) {
  return (
    <a className="inline-flex min-h-touch min-w-touch items-center font-semibold text-action-strong underline" href={href}>
      {children}
    </a>
  )
}

export default function Footer({ dataset }) {
  return (
    <footer className="mt-10 border-t border-line bg-surface">
      <div className="mx-auto max-w-3xl px-gutter py-section text-sm text-content-muted">
        {dataset && (
          <p>
            Dati estratti automaticamente dai PDF ufficiali del sito{' '}
            <a className="font-semibold text-action-strong underline" href={dataset.meta.fonte} target="_blank" rel="noreferrer">
              Federfarma Umbria
            </a>
            {' '}(aggiornati al {dataset.meta.generatoIl}): in caso di dubbio fa sempre fede il documento ufficiale.
            Per emergenze sanitarie chiama il <strong>118</strong>; per la guardia medica contatta il servizio del tuo ambito.
          </p>
        )}
        <nav aria-label="Sezioni del sito" className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          <LinkFooter href="/">Home</LinkFooter>
          {INFORMATIVE.map((informativa) => (
            <LinkFooter key={informativa.slug} href={percorsoInformativa(informativa.slug)}>
              {informativa.titolo}
            </LinkFooter>
          ))}
          <LinkFooter href={percorsoDatiFonti()}>Dati e fonti</LinkFooter>
        </nav>
        <nav aria-label="Informative legali" className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          <LinkFooter href="/privacy.html">Privacy policy</LinkFooter>
          <LinkFooter href="/cookie-policy.html">Cookie policy</LinkFooter>
        </nav>
      </div>
    </footer>
  )
}
