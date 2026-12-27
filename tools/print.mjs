// Prints every element of print/sheet.html to an image and puts it in assets/ (and a phone size in assets/s/).
// Usage: npm run art            all of them
//        npm run art -- card    only names that contain "card"
import { chromium } from 'playwright';
import sharp from 'sharp';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url)), assets = path.join(here, '../assets'), only = process.argv[2] || '';
const phone = { cover: 760, card: 900, page: 1040, phone: 760, polaroid: 600, bar: 1280 }; // widths for phones
const scale = id => /^(bar|page|phone|sticky)/.test(id) ? 1.6 : 2;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
await Promise.all([1.6, 2].map(async k => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: k });
  await page.goto(pathToFileURL(path.join(here, 'print/sheet.html')).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  for (const el of await page.$$('.p')) {
    const id = await el.getAttribute('id'); if (scale(id) !== k || !id.includes(only)) continue;
    const png = await el.screenshot(), w = phone[id.split('_')[0]];
    await sharp(png).webp({ quality: 90, effort: 6 }).toFile(`${assets}/${id}.webp`);
    if (w) await sharp(png).resize(w).webp({ quality: 88, effort: 6 }).toFile(`${assets}/s/${id}.webp`);
    console.log(id);
  }
}));
await browser.close();
