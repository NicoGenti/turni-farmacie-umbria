export const getDescription = (zone, pharmacies) => {
  const pharmacyDetails = pharmacies.map(pharmacy => {
    return `${pharmacy.name}, ${pharmacy.address}, ${pharmacy.phone}, ${pharmacy.hours}`;
  }).join('; ');

  return `Farmacie di turno a ${zone}: ${pharmacyDetails}. Orari e contatti aggiornati. Fonte: [Nome del sito]`;
};
