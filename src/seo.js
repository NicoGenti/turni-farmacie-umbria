export const getDescription = (zone, orari, indirizzi, telefoni, fonte) => {
  return `Farmacie di turno a ${zone} aperte oggi: ${orari}. Indirizzi: ${indirizzi}. Telefoni: ${telefoni}. Fonte: ${fonte}.`;
};
