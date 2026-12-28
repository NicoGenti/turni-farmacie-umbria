export default function RetryAlert({ messaggio, etichettaPulsante, onRetry, className = '' }) {
  return (
    <div role="alert" className={`rounded-2xl border border-warning bg-warning-subtle p-card sm:p-card-lg ${className}`}>
      <p className="font-semibold text-warning-content">Impossibile caricare i dati dei turni.</p>
      <p className="mt-1 text-sm text-warning-content">{messaggio}</p>
      <button type="button" onClick={onRetry}
        className="mt-3 min-h-touch rounded-lg bg-action px-4 py-2 text-sm font-semibold text-content-inverse hover:bg-action-strong">
        {etichettaPulsante}
      </button>
    </div>
  )
}
