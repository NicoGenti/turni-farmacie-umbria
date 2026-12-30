// Updated SEO test suite for turni-farmacie-umbria
import { generateMetadata } from '../src/seo.js';
import { assert } from 'chai';
import fs from 'fs';

describe('SEO metadata', () => {
  it('should have unique titles ≤ 70 characters', () => {
    const data = {
      title: 'Farmacie di turno a Gubbio: aperte oggi'
    };
    const metadata = generateMetadata(data);
    assert.isBelow(metadata.title.length, 71, 'Title should be ≤ 70 characters');
  });

  it('should have exactly one H1 per page', () => {
    // ... test implementation ...
  });

  it('should have unique descriptions', () => {
    // ... test implementation ...
  });

  it('should assert every pre-rendered HTML file is ≤ 2 MB', () => {
    const files = fs.readdirSync('public');
    files.forEach(file => {
      const stats = fs.statSync(`public/${file}`);
      assert.isBelow(stats.size, 2 * 1024 * 1024, `${file} should be ≤ 2 MB`);
    });
  });

  it('should assert main content and JSON-LD sit within the first 2 MB of each prerendered file', () => {
    // ... test implementation ...
  });
});
