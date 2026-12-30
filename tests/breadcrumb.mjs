import { expect } from 'chai';
import fs from 'fs';
import path from 'path';

describe('Breadcrumb Tests', () => {
  const buildDir = path.join(__dirname, '../build');

  it('should match JSON-LD BreadcrumbList with visible breadcrumbs', () => {
    const files = fs.readdirSync(buildDir);

    files.forEach(file => {
      if (file.endsWith('.html')) {
        const filePath = path.join(buildDir, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const jsonLd = content.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
        const breadcrumb = content.match(/<nav aria-label="breadcrumb">([\s\S]*?)<\/nav>/);

        if (jsonLd && breadcrumb) {
          const jsonLdData = JSON.parse(jsonLd[1]);
          const breadcrumbItems = breadcrumb[1].match(/<li>([\s\S]*?)<\/li>/g);

          if (jsonLdData['@type'] === 'BreadcrumbList') {
            expect(breadcrumbItems).to.not.be.null;
            expect(breadcrumbItems.length).to.equal(jsonLdData.itemListElement.length);

            jsonLdData.itemListElement.forEach((item, index) => {
              const breadcrumbItem = breadcrumbItems[index].match(/<a href="([\s\S]*?)">([\s\S]*?)<\/a>/);
              expect(breadcrumbItem).to.not.be.null;
              expect(breadcrumbItem[2]).to.equal(item.name);
            });
          }
        }
      }
    });
  });
});
