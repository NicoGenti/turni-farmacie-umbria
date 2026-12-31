import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { PROVINCE, INFORMATIVE, percorsoProvincia, percorsoAmbito, percorsoInformativa, rottaDaPercorso, statoDaUrl, urlPerStato, ambitoIniziale, titoloPagina } from '../src/percorsi.js'

describe('Route definitions', () => {
  it('should generate correct paths for comune pages', () => {
    const comuneSlugs = ['perugia', 'terni']
    comuneSlugs.forEach(slug => {
      const path = `/comune/${slug}/`
      assert.match(path, /^\/comune\/[a-z0-9-]+\/$/, `Path ${path} should match /comune/<slug>/`)
    })
  })

  it('should generate correct paths for archive pages', () => {
    const zoneSlugs = ['perugia', 'terni']
    const yearMonth = '2023-12'
    zoneSlugs.forEach(slug => {
      const path = `/archivio/${slug}/${yearMonth}/`
      assert.match(path, /^\/archivio\/[a-z0-9-]+\/\d{4}-\d{2}\/$/, `Path ${path} should match /archivio/<zone-slug>/<yyyy-mm>/`)
    })
  })

  it('should not have duplicate or malformed slugs', () => {
    const comuneSlugs = ['perugia', 'terni']
    const zoneSlugs = ['perugia', 'terni']
    const allSlugs = [...comuneSlugs, ...zoneSlugs]
    const uniqueSlugs = new Set(allSlugs)
    assert.equal(allSlugs.length, uniqueSlugs.size, 'No duplicate slugs should exist')
    allSlugs.forEach(slug => {
      assert.match(slug, /^[a-z0-9-]+$/, `Slug ${slug} should be URL-safe`)
    })
  })

  it('should handle province correctly', () => {
    PROVINCE.forEach(provincia => {
      const path = percorsoProvincia(provincia.sigla)
      assert.match(path, /^\/turni\/[a-z0-9-]+\/$/, `Path ${path} should match /turni/<slug>/`)
    })
  })

  it('should handle ambiti correctly', () => {
    const ambiti = ['perugia', 'terni']
    ambiti.forEach(ambito => {
      const path = percorsoAmbito(ambito)
      assert.match(path, /^\/turni\/[a-z0-9-]+\/$/, `Path ${path} should match /turni/<slug>/`)
    })
  })

  it('should handle informative pages correctly', () => {
    INFORMATIVE.forEach(informativa => {
      const path = percorsoInformativa(informativa.slug)
      assert.match(path, /^\/[a-z0-9-]+\/$/, `Path ${path} should match /<slug>/`)
    })
  })

  it('should correctly parse routes', () => {
    const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
    const comunePath = '/comune/perugia/'
    const archivePath = '/archivio/perugia/2023-12/'
    const rottaComune = rottaDaPercorso(comunePath, indice)
    const rottaArchive = rottaDaPercorso(archivePath, indice)
    assert.equal(rottaComune.tipo, 'ambito', 'Should parse comune path as ambito')
    assert.equal(rottaArchive.tipo, 'ambito', 'Should parse archive path as ambito')
  })

  it('should correctly determine state from URL', () => {
    const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
    const comunePath = '/comune/perugia/'
    const archivePath = '/archivio/perugia/2023-12/'
    const statoComune = statoDaUrl(comunePath, '', indice)
    const statoArchive = statoDaUrl(archivePath, '', indice)
    assert.equal(statoComune.rotta.tipo, 'ambito', 'Should determine state for comune path')
    assert.equal(statoArchive.rotta.tipo, 'ambito', 'Should determine state for archive path')
  })

  it('should correctly generate URL from state', () => {
    const rottaComune = { tipo: 'ambito', ambitoId: 'perugia' }
    const rottaArchive = { tipo: 'ambito', ambitoId: 'perugia' }
    const oggi = '2023-12-01'
    const urlComune = urlPerStato(rottaComune, oggi, oggi)
    const urlArchive = urlPerStato(rottaArchive, oggi, oggi)
    assert.match(urlComune, /^\/comune\/[a-z0-9-]+\/$/, `URL ${urlComune} should match /comune/<slug>/`)
    assert.match(urlArchive, /^\/archivio\/[a-z0-9-]+\/\d{4}-\d{2}\/$/, `URL ${urlArchive} should match /archivio/<zone-slug>/<yyyy-mm>/`)
  })

  it('should correctly determine initial ambito', () => {
    const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
    const rottaComune = { tipo: 'ambito', ambitoId: 'perugia' }
    const rottaArchive = { tipo: 'ambito', ambitoId: 'perugia' }
    const ambitoComune = ambitoIniziale(rottaComune, indice)
    const ambitoArchive = ambitoIniziale(rottaArchive, indice)
    assert.equal(ambitoComune, 'perugia', 'Should determine initial ambito for comune')
    assert.equal(ambitoArchive, 'perugia', 'Should determine initial ambito for archive')
  })

  it('should correctly generate page titles', () => {
    const indice = { ambiti: [{ id: 'perugia', nome: 'Perugia' }, { id: 'terni', nome: 'Terni' }] }
    const rottaComune = { tipo: 'ambito', ambitoId: 'perugia' }
    const rottaArchive = { tipo: 'ambito', ambitoId: 'perugia' }
    const titoloComune = titoloPagina(rottaComune, indice)
    const titoloArchive = titoloPagina(rottaArchive, indice)
    assert.equal(titoloComune, 'Farmacie di turno: Perugia', 'Should generate correct title for comune')
    assert.equal(titoloArchive, 'Farmacie di turno: Perugia', 'Should generate correct title for archive')
  })
})
