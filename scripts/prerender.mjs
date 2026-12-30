import fs from 'fs';
import path from 'path';
import { getJsonLd } from '../src/jsonld';

const buildDir = path.join(__dirname, '../build');
const zones = ['Gubbio', 'Assisi', 'Perugia']; // Example zones

const prerenderHome = () => {
  const html = `
    <!DOCTYPE html>
    <html lang="it">
      <head>
        <title>Farmacie di turno in Umbria</title>
        <meta name="description" content="Farmacie di turno in Umbria: orari, indirizzi e telefoni.">
        <script type="application/ld+json">
          ${JSON.stringify(getJsonLd(zones.map(zone => ({ name: zone }))))}
        </script>
      </head>
      <body>
        <h1>Farmacie di turno in Umbria</h1>
        <ul>
          ${zones.map(zone => `<li><a href="/turni/${zone}/">${zone}</a></li>`).join('')}
        </ul>
      </body>
    </html>
  `;

  fs.writeFileSync(path.join(buildDir, 'index.html'), html);
};

prerenderHome();
