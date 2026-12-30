// Corrected JSON-LD implementation for turni-farmacie-umbria
export function generateJsonLd(data) {
  // ... existing code ...

  // Corrected ItemList output with 'item' instead of 'url'
  const itemList = {
    "@type": "ItemList",
    "itemListElement": data.pharmacies.map((pharmacy, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": {
        "@id": pharmacy.url,
        "name": pharmacy.name
      }
    }))
  };

  // Use specialOpeningHoursSpecification for exceptional shift hours
  if (data.specialHours) {
    itemList.specialOpeningHoursSpecification = data.specialHours.map(hour => ({
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": hour.dayOfWeek,
      "opens": hour.opens,
      "closes": hour.closes
    }));
  }

  // Preserve omission of opening-hours data for ambiguous night shifts and free-text hours
  if (!data.specialHours && !data.openingHours) {
    // Omit openingHoursSpecification
  } else if (data.openingHours) {
    itemList.openingHoursSpecification = data.openingHours.map(hour => ({
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": hour.dayOfWeek,
      "opens": hour.opens,
      "closes": hour.closes
    }));
  }

  // ... rest of the function ...
}
