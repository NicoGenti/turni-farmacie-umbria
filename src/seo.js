// Updated SEO metadata implementation for turni-farmacie-umbria
export function generateMetadata(data) {
  // ... existing code ...

  // Description includes orari, indirizzi, telefoni and fonte
  const description = `Orari: ${data.openingHours.join(', ')}. Indirizzi: ${data.addresses.join(', ')}. Telefoni: ${data.phones.join(', ')}. Fonte: ${data.source}`;

  // metadataPagina receives dataISO and renders «oggi» only when the displayed date is today
  const metadataPagina = {
    dataISO: data.dataISO,
    oggi: isToday(data.dataISO) ? 'oggi' : null
  };

  // ... rest of the function ...
}
