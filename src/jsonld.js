export const getJsonLd = (zone, pharmacies) => {
  const itemList = pharmacies.map((pharmacy, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item: {
      '@type': 'Pharmacy',
      name: pharmacy.name,
      address: pharmacy.address,
      telephone: pharmacy.phone,
      specialOpeningHoursSpecification: pharmacy.hours,
    },
  }));

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: itemList,
  };
};
