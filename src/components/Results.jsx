import React from 'react';
import { getMetadata } from '../metadataPagina';

const Results = ({ zone, pharmacies, dataISO }) => {
  const { title, description } = getMetadata(dataISO, zone);

  return (
    <div>
      <h1>{title}</h1>
      <p>{description}</p>
      <ul>
        {pharmacies.map((pharmacy, index) => (
          <li key={index}>
            <h2>{pharmacy.name}</h2>
            <p>{pharmacy.address}</p>
            <p>{pharmacy.phone}</p>
            <p>{pharmacy.hours}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Results;
