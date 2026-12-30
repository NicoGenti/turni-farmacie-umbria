// Updated paths implementation for turni-farmacie-umbria
export function generatePaths(data) {
  // ... existing code ...

  // Split HTML <title> from the visible title
  const titleParts = data.title.split(':');
  const htmlTitle = titleParts[0].trim();
  const visibleTitle = titleParts.length > 1 ? titleParts[1].trim() : htmlTitle;

  // ... rest of the function ...
}
