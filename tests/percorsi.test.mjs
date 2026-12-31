import { strict as assert } from 'node:assert'
import { describe, it } from 'node:test'
import { PROVINCE, INFORMATIVE, percorsoProvincia, percorsoAmbito, percorsoInformativa, rottaDaPercorso, statoDaUrl, urlPerStato, ambitoIniziale, titoloPagina } from '../src/percorsi.js'

describe('percorsi.js', () => {
  describe('percorsoProvincia', () => {
    it('returns the correct path for a valid province sigla', () => {
      assert.equal(percorsoProvincia('PG'), '/turni/perugia/')
      assert.equal(percorsoProvincia('TR'), '/turni/terni/')
    })

    it('returns null for an invalid province sigla', () => {
      assert.equal(percorsoProvincia('XX'), null)
    })
  })

  describe('percorsoAmbito', () => {
    it('returns the correct path for a valid ambito id', () => {
      assert.equal(percorsoAmbito('perugia'), '/turni/perugia/')
      assert.equal(percorsoAmbito('terni'), '/turni/terni-citta/')
    })
  })

  describe('percorsoInformativa', () => {
    it('returns the correct path for a valid informativa slug', () => {
      assert.equal(percorsoInformativa('guida'), '/guida/')
      assert.equal(percorsoInformativa('fonti-e-metodo'), '/fonti-e-metodo/')
    })
  })

  describe('rottaDaPercorso', () => {
    it('returns the correct rotta for a valid path', () => {
      const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
      assert.deepEqual(rottaDaPercorso('/turni/perugia/', indice), { tipo: 'ambito', ambitoId: 'perugia' })
      assert.deepEqual(rottaDaPercorso('/turni/terni-citta/', indice), { tipo: 'ambito', ambitoId: 'terni' })
      assert.deepEqual(rottaDaPercorso('/turni/perugia/?data=2023-01-01', indice), { tipo: 'ambito', ambitoId: 'perugia' })
      assert.deepEqual(rottaDaPercorso('/guida/', indice), { tipo: 'informativa', slug: 'guida' })
      assert.deepEqual(rottaDaPercorso('/turni/perugia/', indice), { tipo: 'ambito', ambitoId: 'perugia' })
      assert.deepEqual(rottaDaPercorso('/turni/terni/', indice), { tipo: 'provincia', provincia: 'TR' })
    })

    it('returns the correct rotta for the home path', () => {
      const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
      assert.deepEqual(rottaDaPercorso('/', indice), { tipo: 'home' })
    })

    it('returns the correct rotta for an invalid path', () => {
      const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
      assert.deepEqual(rottaDaPercorso('/invalid/', indice), { tipo: 'non_trovata' })
    })
  })

  describe('statoDaUrl', () => {
    it('returns the correct stato for a valid URL', () => {
      const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
      assert.deepEqual(statoDaUrl('/turni/perugia/', '', indice), { rotta: { tipo: 'ambito', ambitoId: 'perugia' }, dataISO: null, ambitoLegacy: false })
      assert.deepEqual(statoDaUrl('/turni/terni-citta/', '?data=2023-01-01', indice), { rotta: { tipo: 'ambito', ambitoId: 'terni' }, dataISO: '2023-01-01', ambitoLegacy: false })
      assert.deepEqual(statoDaUrl('/', '?zona=perugia', indice), { rotta: { tipo: 'ambito', ambitoId: 'perugia' }, dataISO: null, ambitoLegacy: true })
    })
  })

  describe('urlPerStato', () => {
    it('returns the correct URL for a valid stato', () => {
      assert.equal(urlPerStato({ tipo: 'ambito', ambitoId: 'perugia' }, null, '2023-01-01'), '/turni/perugia/')
      assert.equal(urlPerStato({ tipo: 'ambito', ambitoId: 'terni' }, '2023-01-01', '2023-01-01'), '/turni/terni-citta/')
      assert.equal(urlPerStato({ tipo: 'ambito', ambitoId: 'perugia' }, '2023-01-02', '2023-01-01'), '/turni/perugia/?data=2023-01-02')
    })
  })

  describe('ambitoIniziale', () => {
    it('returns the correct ambito for a valid rotta', () => {
      const indice = { ambiti: [{ id: 'perugia' }, { id: 'terni' }] }
      assert.equal(ambitoIniziale({ tipo: 'ambito', ambitoId: 'perugia' }, indice), 'perugia')
      assert.equal(ambitoIniziale({ tipo: 'provincia', provincia: 'PG' }, indice), 'perugia')
      assert.equal(ambitoIniziale({ tipo: 'informativa', slug: 'guida' }, indice), 'perugia')
    })
  })

  describe('titoloPagina', () => {
    it('returns the correct title for a valid rotta', () => {
      const indice = { ambiti: [{ id: 'perugia', nome: 'Perugia' }, { id: 'terni', nome: 'Terni' }] }
      assert.equal(titoloPagina({ tipo: 'ambito', ambitoId: 'perugia' }, indice), 'Farmacie di turno: Perugia')
      assert.equal(titoloPagina({ tipo: 'provincia', provincia: 'PG' }, indice), 'Farmacie di turno in provincia di Perugia')
      assert.equal(titoloPagina({ tipo: 'informativa', slug: 'guida' }, indice), 'Guida ai turni delle farmacie')
    })
  })
})
