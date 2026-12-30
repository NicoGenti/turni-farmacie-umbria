export const getMetadata = (dataISO, zone) => {
  const today = new Date().toISOString().split('T')[0];
  const isToday = dataISO === today;

  return {
    title: `Farmacie di turno a ${zone}: ${isToday ? 'aperte oggi' : 'orari'}`,
    description: `Farmacie di turno a ${zone}: ${isToday ? 'aperte oggi' : 'orari'}. Contatti e orari aggiornati.`,
    dataISO,
  };
};
