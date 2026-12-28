export default function Footer({ indice }) {
  return (
    <footer className="mt-10 border-t border-line bg-surface">
      <div className="mx-auto max-w-3xl px-gutter py-section text-sm text-content-muted">
        {indice && (
          <p>
            Dati estratti automaticamente dai PDF ufficiali del sito{' '}
            <a className="font-semibold text-action-strong underline" href={indice.meta.fonte} target="_blank" rel="noreferrer">
              Federfarma Umbria
            </a>
            {' '}(aggiornati al {indice.meta.generatoIl}): in caso di dubbio fa sempre fede il documento ufficiale.
            Per emergenze sanitarie chiama il <strong>118</strong>; per la guardia medica contatta il servizio del tuo ambito.
          </p>
        )}
        <nav aria-label="Informative legali" className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          <a className="inline-flex min-h-touch items-center font-semibold text-action-strong underline" href="./privacy.html">
            Privacy policy
          </a>
          <a className="inline-flex min-h-touch items-center font-semibold text-action-strong underline" href="./cookie-policy.html">
            Cookie policy
          </a>
        </nav>
      </div>
    </footer>
  )
}
