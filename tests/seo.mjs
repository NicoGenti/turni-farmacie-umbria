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

  it('should have unique titles under 70 characters', () => {
    const files = fs.readdirSync(buildDir);
    const titles = new Set();

    files.forEach(file => {
      if (file.endsWith('.html')) {
        const filePath = path.join(buildDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const title = content.match(/<title>([\s\S]*?)<\/title>/);

        expect(title).to.not.be.null;
        expect(title[1].length).to.be.lessThan(70);
        expect(titles.has(title[1])).to.be.false;
        titles.add(title[1]);
      }
    });
  });

  it('should have one H1 per page', () => {
    const files = fs.readdirSync(buildDir);

    files.forEach(file => {
      if (file.endsWith('.html')) {
        const filePath = path.join(buildDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const h1Tags = content.match(/<h1>([\s\S]*?)<\/h1>/g);

        expect(h1Tags).to.not.be.null;
        expect(h1Tags.length).to.equal(1);
      }
    });
  });

  it('should have unique descriptions', () => {
    const files = fs.readdirSync(buildDir);
    const descriptions = new Set();

    files.forEach(file => {
      if (file.endsWith('.html')) {
        const filePath = path.join(buildDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const description = content.match(/<meta name="description" content="([\s\S]*?)">/);

        expect(description).to.not.be.null;
        expect(descriptions.has(description[1])).to.be.false;
        descriptions.add(description[1]);
      }
    });
  });
});
