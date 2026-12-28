export default function AmbitoDetails({ ambito }) {
  return (
    <div className="mt-6 space-y-4">
      {ambito.note.length > 0 && (
        <details className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <summary className="cursor-pointer text-base font-semibold">
            Informazioni sul turno in questa zona
          </summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-gray-700">
            {ambito.note.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </details>
      )}

      <section aria-labelledby="fonti-titolo" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5">
        <h2 id="fonti-titolo" className="text-base font-semibold">Fonti ufficiali (PDF Federfarma Umbria)</h2>
        <p className="mt-1 text-sm text-gray-600">
          In caso di dubbio fa sempre fede il documento ufficiale.
        </p>
        <ul className="mt-3 space-y-2">
          {ambito.fonti.map((f, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <span className="text-sm">
                <span className="font-medium">{f.etichetta}</span>
                <span className="text-gray-600"> · {f.comune}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-sm font-semibold ${
                  f.strutturato ? 'bg-brand-100 text-brand-900' : 'bg-gray-200 text-gray-700'}`}>
                  {f.strutturato ? 'dati strutturati' : 'solo PDF'}
                </span>
                <a href={f.url} target="_blank" rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-brand-700 px-3 py-1.5 text-sm font-semibold text-brand-800 hover:bg-brand-50">
                  Apri PDF
                </a>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
