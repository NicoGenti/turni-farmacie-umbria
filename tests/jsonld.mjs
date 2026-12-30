// Updated JSON-LD test suite
import { generateJsonLd } from '../src/jsonld.js';
import { assert } from 'chai';

describe('JSON-LD generation', () => {
  it('should use "item" instead of "url" in ListItem', () => {
    const data = {
      pharmacies: [
        { url: 'https://example.com/pharmacy1', name: 'Pharmacy 1' },
        { url: 'https://example.com/pharmacy2', name: 'Pharmacy 2' }
      ]
    };
    const jsonLd = generateJsonLd(data);
    assert.exists(jsonLd.itemListElement[0].item, 'ListItem should have "item" property');
    assert.notExists(jsonLd.itemListElement[0].url, 'ListItem should not have "url" property');
  });

  it('should use specialOpeningHoursSpecification for exceptional shift hours', () => {
    const data = {
      specialHours: [
        { dayOfWeek: 'Monday', opens: '09:00', closes: '17:00' }
      ]
    };
    const jsonLd = generateJsonLd(data);
    assert.exists(jsonLd.specialOpeningHoursSpecification, 'Should have specialOpeningHoursSpecification');
    assert.notExists(jsonLd.openingHoursSpecification, 'Should not have openingHoursSpecification');
  });

  it('should preserve omission of opening-hours data for ambiguous night shifts and free-text hours', () => {
    const data = {
      openingHours: null,
      specialHours: null
    };
    const jsonLd = generateJsonLd(data);
    assert.notExists(jsonLd.openingHoursSpecification, 'Should omit openingHoursSpecification');
    assert.notExists(jsonLd.specialOpeningHoursSpecification, 'Should omit specialOpeningHoursSpecification');
  });
});
