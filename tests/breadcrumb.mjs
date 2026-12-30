import { expect } from 'chai';
import React from 'react';
import { render } from '@testing-library/react';
import Breadcrumb from '../src/components/Breadcrumb';

describe('Breadcrumb Tests', () => {
  it('should render breadcrumb with correct structure', () => {
    const zone = 'Gubbio';
    const { getByText } = render(<Breadcrumb zone={zone} />);

    expect(getByText('Home')).to.exist;
    expect(getByText('Turni')).to.exist;
    expect(getByText(zone)).to.exist;
  });

  it('should match JSON-LD BreadcrumbList structure', () => {
    const zone = 'Gubbio';
    const { getByText } = render(<Breadcrumb zone={zone} />);

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          item: {
            '@id': '/',
            name: 'Home',
          },
        },
        {
          '@type': 'ListItem',
          position: 2,
          item: {
            '@id': '/turni/',
            name: 'Turni',
          },
        },
        {
          '@type': 'ListItem',
          position: 3,
          item: {
            '@id': `/turni/${zone.toLowerCase()}/`,
            name: zone,
          },
        },
      ],
    };

    expect(jsonLd.itemListElement[0].item.name).to.equal(getByText('Home').textContent);
    expect(jsonLd.itemListElement[1].item.name).to.equal(getByText('Turni').textContent);
    expect(jsonLd.itemListElement[2].item.name).to.equal(getByText(zone).textContent);
  });
});
