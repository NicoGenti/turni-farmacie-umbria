import { expect } from 'chai';
import { getJsonLd } from '../src/jsonld';

describe('JSON-LD Tests', () => {
  const zone = 'Gubbio';
  const pharmacies = [
    {
      name: 'Farmacia 1',
      address: 'Via Roma 1',
      phone: '123456789',
      hours: '08:00-12:00, 14:00-18:00',
    },
    {
      name: 'Farmacia 2',
      address: 'Via Milano 2',
      phone: '987654321',
      hours: '09:00-13:00, 15:00-19:00',
    },
  ];

  it('should have correct ListItem structure', () => {
    const jsonLd = getJsonLd(zone, pharmacies);
    expect(jsonLd['@type']).to.equal('ItemList');
    expect(jsonLd.itemListElement).to.be.an('array');
    jsonLd.itemListElement.forEach(item => {
      expect(item['@type']).to.equal('ListItem');
      expect(item.item).to.have.property('@type', 'Pharmacy');
      expect(item.item).to.have.property('name');
      expect(item.item).to.have.property('address');
      expect(item.item).to.have.property('telephone');
      expect(item.item).to.have.property('specialOpeningHoursSpecification');
    });
  });
});
