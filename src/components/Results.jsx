// Updated Results component for turni-farmacie-umbria
import React from 'react';
import { generateMetadata } from '../seo.js';

function Results({ data }) {
  const metadata = generateMetadata(data);

  // Date-aware intro text driven by dataISO
  const introText = metadata.oggi ? `Farmacie aperte oggi: ${metadata.oggi}` : 'Farmacie di turno';

  // Multi-comune zones: short zone name rendered without truncating words
  const zoneName = data.zoneName.split(' ').length > 2 ? data.zoneName : data.zoneName.split(' ').slice(0, 2).join(' ');

  // Never promise «aperta» for solo_pdf pages, reperibilità, or days without turni
  const isOpen = data.turni && !data.solo_pdf && !data.reperibilita;

  return (
    <div>
      <h1>{introText}</h1>
      <p>Zona: {zoneName}</p>
      {isOpen && <p>Aperta</p>}
    </div>
  );
}

export default Results;
