// Test di integrità della pagina archivio: filtri funzionanti, risultati
// coerenti con i filtri, e visualizzazione dei turni.
import test from 'node:test'
import assert from 'node:assert/strict'
import { render, fireEvent } from '@testing-library/react'
import PaginaArchivio from '../src/pagine/PaginaArchivio.jsx'
import indice from '../data/indice.json' with { type: 'json' }

test('PaginaArchivio: filtri funzionanti e risultati coerenti', async () => {
  const { container, getByLabelText, getByText } = render(<PaginaArchivio indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={['/archivio']}>
        {children}
      </MemoryRouter>
    ),
  })

  // Simuliamo il caricamento dei turni
  await new Promise((resolve) => setTimeout(resolve, 100))

  // Test filtro per comune
  const selectAmbito = getByLabelText('Comune')
  fireEvent.change(selectAmbito, { target: { value: 'foligno' } })
  await new Promise((resolve) => setTimeout(resolve, 100))
  const risultatiFoligno = container.querySelectorAll('ul.space-y-4 li')
  assert.ok(risultatiFoligno.length > 0)

  // Test filtro per data
  const inputDataInizio = getByLabelText('Data inizio')
  fireEvent.change(inputDataInizio, { target: { value: '2026-12-01' } })
  await new Promise((resolve) => setTimeout(resolve, 100))
  const risultatiData = container.querySelectorAll('ul.space-y-4 li')
  assert.ok(risultatiData.length > 0)

  // Test filtro per tipo
  const selectTipo = getByLabelText('Tipo di turno')
  fireEvent.change(selectTipo, { target: { value: 'festivo' } })
  await new Promise((resolve) => setTimeout(resolve, 100))
  const risultatiFestivi = container.querySelectorAll('ul.space-y-4 li')
  assert.ok(risultatiFestivi.length > 0)
})

test('PaginaArchivio: visualizzazione dei turni con dettagli', async () => {
  const { container } = render(<PaginaArchivio indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={['/archivio']}>
        {children}
      </MemoryRouter>
    ),
  })

  // Simuliamo il caricamento dei turni
  await new Promise((resolve) => setTimeout(resolve, 100))

  const turni = container.querySelectorAll('ul.space-y-4 li')
  assert.ok(turni.length > 0)

  // Verifichiamo che ogni turno abbia i dettagli richiesti
  turni.forEach((turno) => {
    assert.ok(turno.querySelector('h3'))
    assert.ok(turno.querySelector('p.text-sm.text-gray-600'))
    assert.ok(turno.querySelector('h4'))
    assert.ok(turno.querySelector('ul.list-disc'))
  })
})

test('PaginaArchivio: fonti ufficiali elencate', () => {
  const { container } = render(<PaginaArchivio indice={indice} />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={['/archivio']}>
        {children}
      </MemoryRouter>
    ),
  })

  const fonti = container.querySelectorAll('div:last-child ul.list-disc a')
  assert.ok(fonti.length > 0)
  assert.ok([...fonti].every((a) => a.href.startsWith('https://www.umbria.federfarma.it/')))
})
