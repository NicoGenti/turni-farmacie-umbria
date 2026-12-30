import fs from 'fs';
import path from 'path';
import { getJsonLd } from '../src/jsonld';

const zones = [
  'Gubbio',
  'Assisi',
  'Spoleto',
  // ... altre zone
];

const distDir = path.join(process.cwd(), 'dist');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir);
}

zones.forEach(zone => {
  const filePath = path.join(distDir, `turni-${zone.toLowerCase()}.html`);
  const jsonLd = getJsonLd(zone, []);

  const html = `
    <!DOCTYPE html>
    <html lang="it">
    <head>
      <meta charset="UTF-8">
      <title>Farmacie di turno a ${zone}</title>
      <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
    </head>
    <body>
      <h1>Farmacie di turno a ${zone}</h1>
      <nav aria-label="breadcrumb">
        <ol>
          <li><a href="/">Home</a></li>
          <li><a href="/turni/">Turni</a></li>
          <li>${zone}</li>
        </ol>
      </nav>
      <div id="root"></div>
      <script src="/bundle.js"></script>
    </body>
    </html>
  `;

  fs.writeFileSync(filePath, html);
});
