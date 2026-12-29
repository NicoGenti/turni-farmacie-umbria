import Header from './Header.jsx'
import Footer from './Footer.jsx'

export default function Pagina({ titolo, sottotitolo, dataset, saltoAlContenuto = false, children }) {
  return (
    <div className="min-h-screen">
      {saltoAlContenuto && (
        <a href="#risultati-titolo"
          className="sr-only focus:not-sr-only focus:fixed focus:left-gutter focus:top-gutter focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:font-semibold focus:text-action-strong focus:shadow-lg">
          Vai ai risultati
        </a>
      )}
      <Header titolo={titolo} sottotitolo={sottotitolo} />
      <main className="mx-auto max-w-3xl px-gutter py-section">{children}</main>
      <Footer dataset={dataset} />
    </div>
  )
}
