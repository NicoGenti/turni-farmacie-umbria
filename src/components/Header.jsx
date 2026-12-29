export default function Header({ titolo = 'Farmacie di turno in Umbria', sottotitolo = 'Scopri subito quale farmacia è aperta nel tuo comune, oggi o in un altro giorno.' }) {
  return (
    <header className="bg-action-strong text-content-inverse">
      <div className="mx-auto max-w-3xl px-gutter py-gutter sm:py-section">
        <p className="text-sm font-semibold uppercase tracking-wide text-action-soft">
          <span className="sm:hidden">Dati Federfarma Umbria</span>
          <span className="hidden sm:inline">Servizio di pubblica utilità · Dati Federfarma Umbria</span>
        </p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{titolo}</h1>
        <p className="mt-2 max-w-xl text-action-subtle">{sottotitolo}</p>
      </div>
    </header>
  )
}
