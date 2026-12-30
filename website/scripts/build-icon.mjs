// Draws the tab icon from the same power core the site uses, so the two always match.
import { writeFileSync } from 'node:fs';
import { coreMarkup } from '../src/ui/core.js';

// The bolder drawing, because a tab shows it at about 16 pixels.
const drawing = coreMarkup(undefined, false).replace(/<svg[^>]*>|<\/svg>/g, '').replace(/\s*\n\s*/g, '');
writeFileSync(new URL('../public/icon.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -4 400 400"><rect y="-4" width="400" height="400" fill="#0b0b0e"/>${drawing}</svg>\n`);
