// src/jsonld.js
import { getSpecialOpeningHours } from './utils';

export function generateJsonLd(data) {
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    'itemListElement': data.items.map((item, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'item': {
        '@id': item.url,
        'name': item.name,
      },
    })),
  };

  const specialOpeningHours = getSpecialOpeningHours(data.openingHours);
  if (specialOpeningHours.length > 0) {
    itemList.specialOpeningHoursSpecification = specialOpeningHours;
  }

  return itemList;
}
