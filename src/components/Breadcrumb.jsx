import React from 'react';

const Breadcrumb = ({ zone }) => {
  return (
    <nav aria-label="breadcrumb">
      <ol>
        <li><a href="/">Home</a></li>
        <li><a href="/turni/">Turni</a></li>
        <li>{zone}</li>
      </ol>
    </nav>
  );
};

export default Breadcrumb;
