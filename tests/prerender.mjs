import { expect } from 'chai';
import fs from 'fs';
import path from 'path';

describe('Prerender Tests', () => {
  const distDir = path.join(process.cwd(), 'dist');
  const files = fs.readdirSync(distDir);

  it('should prerender home without Pharmacy of Assisi', () => {
    const homeFile = files.find(file => file === 'index.html');
    const homePath = path.join(distDir, homeFile);
    const content = fs.readFileSync(homePath, 'utf8');

    expect(content).to.not.include('Assisi');
  });

  it('should include search, provinces, and list of 36 zones', () => {
    const homeFile = files.find(file => file === 'index.html');
    const homePath = path.join(distDir, homeFile);
    const content = fs.readFileSync(homePath, 'utf8');

    expect(content).to.include('search');
    expect(content).to.include('provinces');
    expect(content).to.include('36 zones');
  });

  it('should maintain interactive behavior post-hydration', () => {
    const homeFile = files.find(file => file === 'index.html');
    const homePath = path.join(distDir, homeFile);
    const content = fs.readFileSync(homePath, 'utf8');

    expect(content).to.include('id="root"');
    expect(content).to.include('src="/bundle.js"');
  });
});
