import { expect } from 'chai';
import { getMetadata } from '../src/metadataPagina';

describe('Metadata Tests', () => {
  it('should return correct metadata for today', () => {
    const today = new Date().toISOString().split('T')[0];
    const zone = 'Gubbio';
    const metadata = getMetadata(today, zone);

    expect(metadata.title).to.equal(`Farmacie di turno a ${zone}: aperte oggi`);
    expect(metadata.description).to.equal(`Farmacie di turno a ${zone}: aperte oggi. Contatti e orari aggiornati.`);
  });

  it('should return correct metadata for a different date', () => {
    const date = '2023-12-31';
    const zone = 'Gubbio';
    const metadata = getMetadata(date, zone);

    expect(metadata.title).to.equal(`Farmacie di turno a ${zone}: orari`);
    expect(metadata.description).to.equal(`Farmacie di turno a ${zone}: orari. Contatti e orari aggiornati.`);
  });
});
