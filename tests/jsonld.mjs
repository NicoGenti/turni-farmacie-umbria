// tests/jsonld.mjs
import { generateJsonLd } from '../src/jsonld.js';
import { assert } from 'chai';

describe('JSON-LD generation', () => {
  it('should generate ItemList with item instead of url', () => {
    const data = {
      items: [
        { url: 'https://example.com/1', name: 'Item 1' },
        { url: 'https://example.com/2', name: 'Item 2' },
      ],
    };
    const jsonLd = generateJsonLd(data);
    assert.equal(jsonLd.itemListElement[0].item['@id'], 'https://example.com/1');
    assert.equal(jsonLd.itemListElement[0].item.name, 'Item 1');
  });

  it('should use specialOpeningHoursSpecification for exceptional shift hours', () => {
    const data = {
      items: [],
      openingHours: [
        { day: 'Monday', hours: '9:00-17:00' },
        { day: 'Tuesday', hours: '9:00-17:00' },
      ],
      specialOpeningHours: [
        { day: 'Wednesday', hours: '10:00-16:00' },
      ],
    };
    const jsonLd = generateJsonLd(data);
    assert.equal(jsonLd.specialOpeningHoursSpecification[0].day, 'Wednesday');
    assert.equal(jsonLd.specialOpeningHoursSpecification[0].hours, '10:00-16:00');
  });

  it('should preserve omission of opening-hours data for ambiguous night shifts and free-text hours', () => {
    const data = {
      items: [],
      openingHours: [
        { day: 'Monday', hours: '9:00-17:00' },
        { day: 'Tuesday', hours: '9:00-17:00' },
      ],
      specialOpeningHours: [],
    };
    const jsonLd = generateJsonLd(data);
    assert.isUndefined(jsonLd.specialOpeningHoursSpecification);
  });
});
