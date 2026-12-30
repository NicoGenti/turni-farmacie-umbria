import { expect } from 'chai';
import fs from 'fs';
import path from 'path';

describe('Prerender Tests', () => {
  const buildDir = path.join(__dirname, '../build');

  it('should prerender home without Pharmacy of Assisi', () => {
    const filePath = path.join(buildDir, 'index.html');
    const content = fs.readFileSync(filePath, 'utf8');
    const jsonLd = content.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);

    expect(jsonLd).to.not.be.null;
    const jsonLdData = JSON.parse(jsonLd[1]);
    jsonLdData.itemListElement.forEach(item => {
      expect(item.name).to.not.equal('Assisi');
    });
  });

  it('should have 36 zones in the static home', () => {
    const filePath = path.join(__dirname, '../build/index.html');
    const content = fs.readFileSync(filePath, 'utf8');
    const zones = content.match(/<li><a href="\/turni\/([\s\S]*?)\/">([\s\S]*?)<\/a><\/li>/g);

    expect(zones).to.not.be.null;
    expect(zones.length).to.equal(36);
  });

  it('should maintain interactive behavior post-hydration', () => {
    // This test would require a browser environment to verify interactive behavior
    // For now, we can check that the necessary scripts are included
    const filePath = path.join(__dirname, '../build/index.html');
    const content = fs.readFileSync(filePath, 'utf8');
    const scripts = content.match(/<script src="([\s\S]*?)"><\/script>/g);

    expect(scripts).to.not.be.null;
    expect(scripts.some(script => script.includes('hydration'))).to.be.true;
  });
});
