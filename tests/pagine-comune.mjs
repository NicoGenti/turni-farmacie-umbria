// Test di integrità della pagina comune: rotte valide, titoli specifici,
// comuni serviti, fonti ufficiali, copertura temporale, e turni del giorno.
import test from 'node:test'
import assert from 'node:assert/strict'
import { render } from '@testing-library/react'
import PaginaComune from '../src/pagine/PaginaComune.jsx'
import { percorsoAmbito, titoloPagina } from '../src/percorsi.js'
import indice from '../data/indice.json' with { type: 'json' }

test('PaginaComune: rotta valida e titolo specifico', () => {
  const ambito = indice.ambiti[0]
  const rotta = { tipo: 'ambito', ambitoId: ambito.id }
  const { container } = render(<PaginaComune indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={[percorsoAmbito(ambito.id)]}>
        {children}
      </MemoryRouter>
    ),
  })
  assert.equal(container.querySelector('h1').textContent, titoloPagina(rotta, indice))
})

test('PaginaComune: comuni serviti elencati', () => {
  const ambito = indice.ambiti.find((a) => a.id === 'foligno')
  const { container } = render(<PaginaComune indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={[percorsoAmbito(ambito.id)]}>
        {children}
      </MemoryRouter>
    ),
  })
  const comuni = container.querySelectorAll('ul.list-disc li')
  assert.equal(comuni.length, ambito.comuni.length)
  assert.ok([...comuni].every((li) => ambito.comuni.includes(li.textContent)))
})

test('PaginaComune: fonti ufficiali elencate', () => {
  const ambito = indice.ambiti.find((a) => a.id === 'assisi-et-altri')
  const { container } = render(<PaginaComune indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={[percorsoAmbito(ambito.id)]}>
        {children}
      </MemoryRouter>
    ),
  })
  const fonti = container.querySelectorAll('ul.list-disc a')
  assert.equal(fonti.length, ambito.fonti.length)
  assert.ok([...fonti].every((a, i) => a.textContent === ambito.fonti[i].nome))
})

test('PaginaComune: copertura temporale dichiarata', () => {
  const ambito = indice.ambiti.find((a) => a.stato === 'strutturato')
  const { container } = render(<PaginaComune indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={[percorsoAmbito(ambito.id)]}>
        {children}
      </MemoryRouter>
    ),
  })
  const copertura = container.querySelector('div.mb-8:nth-child(4) p').textContent
  assert.ok(copertura.includes('dal') && copertura.includes('al'))
})

test('PaginaComune: turni del giorno e del giorno successivo', async () => {
  const ambito = indice.ambiti.find((a) => a.id === 'foligno')
  const { container } = render(<PaginaComune indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={[percorsoAmbito(ambito.id)]}>
        {children}
      </MemoryRouter>
    ),
  })

  // Simuliamo il caricamento dei turni
  await new Promise((resolve) => setTimeout(resolve, 100))

  const turniDelGiorno = container.querySelectorAll('div.mb-8:nth-child(5) div.mb-4 ul li')
  const turniDomani = container.querySelectorAll('div.mb-8:nth-child(5) div:last-child ul li')
  assert.ok(turniDelGiorno.length > 0 || turniDomani.length > 0)
})
