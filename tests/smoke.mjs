import { expect } from 'chai';
import fs from 'fs';
import path from 'path';

describe('Smoke Tests', () => {
  const buildDir = path.join(__dirname, '../build');

  it('should have valid robots.txt', () => {
    const filePath = path.join(buildDir, 'robots.txt');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).to.include('User-agent: *');
    expect(content).to.include('Disallow:');
  });

  it('should have valid sitemap.xml', () => {
    const filePath = path.join(buildDir, 'sitemap.xml');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).to.include('<?xml version="1.0" encoding="UTF-8"?>');
    expect(content).to.include('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  });
});
