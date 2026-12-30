// Updated prerender script for turni-farmacie-umbria
import { generateMetadata } from '../src/seo.js';
import { generateJsonLd } from '../src/jsonld.js';

// ... existing code ...

// Prerender the home without ambitoId/chunk of the first zone
const homeData = {
  // ... existing data ...
  zoneName: 'Umbria',
  pharmacies: [] // No Pharmacy of Assisi in static HTML or embedded JSON-LD
};

const homeMetadata = generateMetadata(homeData);
const homeJsonLd = generateJsonLd(homeData);

// ... rest of the script ...
