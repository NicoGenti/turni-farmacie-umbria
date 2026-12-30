import React from 'react';

const Breadcrumb = ({ province, zone }) => {
  return (
    <nav aria-label="breadcrumb">
      <ol>
        <li><a href="/">Home</a></li>
        <li><a href={`/turni/${province}/`}>{province}</a></li>
        <li>{zone}</li>
      </ol>
    </nav>
  );
};

export default Breadcrumb;
