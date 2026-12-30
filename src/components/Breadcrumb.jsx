// Updated Breadcrumb component for turni-farmacie-umbria
import React from 'react';

function Breadcrumb({ data }) {
  // Render visible breadcrumbs consistent with the JSON-LD BreadcrumbList
  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: data.province, url: `/${data.province.toLowerCase()}` },
    { name: data.zone, url: `/${data.province.toLowerCase()}/${data.zone.toLowerCase()}` }
  ];

  return (
    <nav>
      <ol>
        {breadcrumbs.map((crumb, index) => (
          <li key={index}>
            <a href={crumb.url}>{crumb.name}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default Breadcrumb;
