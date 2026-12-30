import { expect } from 'chai';
import fs from 'fs';
import path from 'path';

describe('SEO Tests', () => {
  const buildDir = path.join(__dirname, '../build');

  it('should have HTML files under 2MB', () => {
    const files = fs.readdirSync(buildDir);
    files.forEach(file => {
      if (file.endsWith('.html')) {
        const filePath = path.join(buildDir, file);
        const stats = fs.statSync(filePath);
        expect(stats.size).to.be.lessThan(2 * 1024 * 1024);
      }
    });
  });

  it('should have main content and JSON-LD within the first 2MB of each HTML', () => {
    const files = fs.readdirSync(buildDir);
    files.forEach(file => {
      if (file.endsWith('.html')) {
        const filePath = path.join(buildDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const mainContent = content.match(/<main>([\s\S]*?)<\/main>/);
        const jsonLd = content.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);

        expect(mainContent).to.not.be.null;
        expect(jsonLd).to.not.be.null;
        expect(content.indexOf(mainContent[0])).to.be.lessThan(2 * 1024 * 1024);
        expect(content.indexOf(jsonLd[0])).to.be.lessThan(2 * 1024 * 1024);
      }
    });
  });
});
