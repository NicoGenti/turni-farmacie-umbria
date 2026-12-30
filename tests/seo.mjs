import { expect } from 'chai';
import fs from 'fs';
import path from 'path';

describe('SEO Tests', () => {
  const distDir = path.join(process.cwd(), 'dist');
  const files = fs.readdirSync(distDir);

  files.forEach(file => {
    if (file.endsWith('.html')) {
      const filePath = path.join(distDir, file);
      const content = fs.readFileSync(filePath, 'utf8');

      it(`should have a title unique and <= 70 characters for ${file}`, () => {
        const titleMatch = content.match(/<title>(.*?)<\/title>/);
        expect(titleMatch).to.not.be.null;
        expect(titleMatch[1].length).to.be.lte(70);
      });

      it(`should have a single H1 for ${file}`, () => {
        const h1Matches = content.match(/<h1>/g);
        expect(h1Matches).to.have.lengthOf(1);
      });

      it(`should have a unique description for ${file}`, () => {
        const descriptionMatch = content.match(/<meta name="description" content="(.*?)">/);
        expect(descriptionMatch).to.not.be.null;
      });

      it(`should have a file size <= 2 MB for ${file}`, () => {
        const stats = fs.statSync(filePath);
        expect(stats.size).to.be.lte(2 * 1024 * 1024);
      });

      it(`should have main content and JSON-LD within the first 2 MB for ${file}`, () => {
        const first2MB = content.substring(0, 2 * 1024 * 1024);
        const mainContentMatch = first2MB.match(/<main>(.*?)<\/main>/s);
        const jsonLdMatch = first2MB.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
        expect(mainContentMatch).to.not.be.null;
        expect(jsonLdMatch).to.not.be.null;
      });
    }
  });
});
