import { expect } from 'chai';
import { getJsonLd, getSpecialOpeningHours } from '../src/jsonld';

describe('JSON-LD Tests', () => {
  it('should use item instead of url in ListItem', () => {
    const items = [{ name: 'Item 1' }, { name: 'Item 2' }];
    const jsonLd = getJsonLd(items);
    expect(jsonLd.itemListElement[0].item).to.not.be.undefined;
    expect(jsonLd.itemListElement[0].url).to.be.undefined;
  });

  it('should use specialOpeningHoursSpecification for special hours', () => {
    const orari = '08:00-20:00';
    const specialHours = getSpecialOpeningHours(orari);
    expect(specialHours).to.not.be.null;
    expect(specialHours['@type']).to.equal('OpeningHoursSpecification');
  });

  it('should omit specialOpeningHoursSpecification for ambiguous or free text hours', () => {
    const orariNotturni = 'notturni';
    const orariTestoLibero = 'testo libero';
    expect(getSpecialOpeningHours(orariNotturni)).to.be.null;
    expect(getSpecialOpeningHours(orariTestoLibero)).to.be.null;
  });

  it('should validate JSON-LD schema', () => {
    const items = [{ name: 'Item 1' }, { name: 'Item 2' }];
    const jsonLd = getJsonLd(items);
    expect(jsonLd['@context']).to.equal('https://schema.org');
    expect(jsonLd['@type']).to.equal('ItemList');
    expect(jsonLd.itemListElement).to.be.an('array');
    jsonLd.itemListElement.forEach(item => {
      expect(item['@type']).to.equal('ListItem');
      expect(item.position).to.be.a('number');
      expect(item.item).to.not.be.undefined;
    });
  });
});
