// Draws the tab icon from the same rose the site uses, so the two always match.
import { writeFileSync } from 'node:fs';
import { roseMarkup } from '../src/ui/rose.js';

const drawing = roseMarkup().replace(/<svg[^>]*>|<\/svg>/g, '').replace(/\s*\n\s*/g, '');
// Cropped closer than on the page, so the flower stays readable at tab size.
writeFileSync(new URL('../public/icon.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 -4 400 400"><rect x="4" y="-4" width="400" height="400" fill="#12090b"/>${drawing}</svg>\n`);
