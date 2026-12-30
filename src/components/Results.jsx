import React from 'react';
import { getMetadata } from '../metadataPagina';

const Results = ({ zone, dataISO }) => {
  const metadata = getMetadata(dataISO);

  return (
    <div>
      <h1>Farmacie di turno a {zone}</h1>
      <p>Turni {metadata.oggi ? 'oggi' : `il ${metadata.data}`}</p>
      {/* Other content */}
    </div>
  );
};

export default Results;
