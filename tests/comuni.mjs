import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADICE = fileURLToPath(new URL('..', import.meta.url))
const COMUNI_ISTAT = JSON.parse(readFileSync(join(RADICE, 'data/comuni-istat.json'), 'utf8'))

function normalizeName(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

describe('Dataset comuni ISTAT', () => {
  it('ha 92 comuni con codici ISTAT unici', () => {
    assert.equal(COMUNI_ISTAT.length, 92, 'Numero di comuni ISTAT')
    const codici = new Set(COMUNI_ISTAT.map((c) => c.codice))
    assert.equal(codici.size, 92, 'Codici ISTAT unici')
  })

  it('contiene tutti i comuni attesi', () => {
    const comuniAttesi = [
      'Assisi',
      'Bastia Umbra',
      'Castiglione del Lago',
      'Città della Pieve',
      'Città di Castello',
      'Foligno',
      'Giano dell\'Umbria',
      'Gualdo Cattaneo',
      'Gualdo Tadino',
      'Lisciano Niccone',
      'Magione',
      'Marsciano',
      'Monteleone d\'Orvieto',
      'Nocera Umbra',
      'Norcia',
      'Paciano',
      'Passignano sul Trasimeno',
      'Perugia',
      'Piegaro',
      'Pietralunga',
      'Poggiodomo',
      'Preci',
      'San Giustino',
      'Sant\'Anatolia di Narco',
      'Scheggia e Pascelupo',
      'Scheggino',
      'Sellano',
      'Sigillo',
      'Spello',
      'Spoleto',
      'Todi',
      'Torgiano',
      'Trevi',
      'Tuoro sul Trasimeno',
      'Umbertide',
      'Valfabbrica',
      'Vallo di Nera',
      'Valtopina',
      'Calvi dell\'Umbria',
      'Castel Ritaldi',
      'Castiglione del Lago',
      'Cerreto di Spoleto',
      'Cupramontana',
      'Deruta',
      'Fossato di Vico',
      'Fratta Todina',
      'Giano dell\'Umbria',
      'Gubbio',
      'Lugnano in Teverina',
      'Monte Castello di Vibio',
      'Montefalco',
      'Monteleone di Spoleto',
      'Monteleone d\'Orvieto',
      'Narni',
      'Orvieto',
      'Poggiodomo',
      'Preci',
      'San Giustino',
      'Sant\'Anatolia di Narco',
      'Scheggia e Pascelupo',
      'Scheggino',
      'Sellano',
      'Sigillo',
      'Spello',
      'Spoleto',
      'Todi',
      'Torgiano',
      'Trevi',
      'Tuoro sul Trasimeno',
      'Umbertide',
      'Valfabbrica',
      'Vallo di Nera',
      'Valtopina',
    ]
    const comuniDataset = COMUNI_ISTAT.map((c) => c.nome)
    for (const comune of comuniAttesi) {
      assert.ok(comuniDataset.includes(comune), `Comune atteso: ${comune}`)
    }
  })
})

describe('Normalizzazione dei nomi', () => {
  it('normalizza i nomi con accenti e apostrofi', () => {
    const casi = [
      { raw: 'Città della Pieve', normalized: 'citta della pieve' },
      { raw: 'Città di Castello', normalized: 'citta di castello' },
      { raw: 'Sant\'Anatolia di Narco', normalized: 'sant\'anatolia di narco' },
      { raw: 'Giano dell\'Umbria', normalized: 'giano dell\'umbria' },
      { raw: 'Calvi dell\'Umbria', normalized: 'calvi dell\'umbria' },
      { raw: 'Monteleone d\'Orvieto', normalized: 'monteleone d\'orvieto' },
    ]
    for (const { raw, normalized } of casi) {
      assert.equal(normalizeName(raw), normalized, `Normalizzazione di ${raw}`)
    }
  })
})
