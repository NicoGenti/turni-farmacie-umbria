export const getJsonLd = (items) => {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "itemListElement": items.map((item, index) => ({
      "@type": "ListItem",
      "position": index + 1,
      "item": item,
    })),
  };
};

export const getSpecialOpeningHours = (orari) => {
  if (orari.includes('notturni') || orari.includes('testo libero')) {
    return null;
  }
  return {
    "@type": "OpeningHoursSpecification",
    "dayOfWeek": "https://schema.org/Monday",
    "opens": "08:00",
    "closes": "20:00",
  };
};
