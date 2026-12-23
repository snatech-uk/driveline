/**
 * Writes public/sitemap.xml: the main pages, one page per make and one per vehicle on sale.
 * Runs before every website build, so a publish from SNA Hub adds new cars and drops sold ones at once.
 *
 * Each car has the photos Google may show (the main one and up to 10 more, full size) and a <lastmod>: when its
 * price, photos, description or status last really changed, never simply the day of the build. To know that, the
 * site carries public/sitemap-dates.json (a fingerprint of those four things and the date for each car). A build
 * reads the live site's copy: same fingerprint, same date; a different one, or a new car, gets the time SNA Hub
 * saved it. Before the first publish, scripts/sitemap-dates.json (worked out from this repository's history)
 * stands in. If the live copy cannot be read, cars that differ from that file go without a date.
 * The other pages have no <lastmod>: nothing records when their words changed, and a wrong date is worse than none.
 *
 * Usage: node scripts/generate-sitemap.mjs [--dates <file or address of an earlier sitemap-dates.json>]
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = readFileSync(join(ROOT, 'src/app/constants/site-origin.ts'), 'utf8').match(/SITE_ORIGIN = '([^']+)'/)[1];
const MAX_PHOTOS = 11;

const pages = [
  '/', '/cars', '/vans', '/finance', '/warranty', '/sell-your-car', '/reviews', '/contact', '/mot-check', '/faq',
  '/delivery', '/part-exchange', '/legal/privacy-policy', '/legal/cookie-policy', '/legal/disclaimer', '/legal/sitemap',
];

const data = readFileSync(join(ROOT, 'src/app/data/vehicles.data.ts'), 'utf8');
const START = 'export const VEHICLES: Vehicle[] = ';
const from = data.indexOf(START) + START.length;
// Sold cars keep their page for a few days but are not offered to search engines.
const onSale = JSON.parse(data.slice(from, data.indexOf('];', from) + 1)).filter((v) => v.status !== 'sold');
// Same slug rule as src/app/utils/make-slug.ts
const makeSlug = (m) => m.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const makes = [...new Set(onSale.map((v) => makeSlug(v.make)))].sort();

/** What counts as a change to a car's page. A photo's address changes when the photo does. */
const fingerprint = (v) =>
  createHash('sha256').update(JSON.stringify([v.price, v.status ?? '', v.description ?? '', v.images ?? []])).digest('hex').slice(0, 16);

/** The dates published last time: `known` is false when the live site could not be asked. */
async function earlierDates() {
  const seed = JSON.parse(readFileSync(join(ROOT, 'scripts/sitemap-dates.json'), 'utf8'));
  const at = process.argv.indexOf('--dates');
  const from = at > 0 ? process.argv[at + 1] : `${SITE}/sitemap-dates.json`;
  if (!/^https?:/.test(from)) return { cars: JSON.parse(readFileSync(from, 'utf8')), known: true };
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(`${from}?t=${Date.now()}`, { signal: AbortSignal.timeout(15000) });
      if (res.status === 404) return { cars: seed, known: true }; // the first publish with dates
      if (res.ok) return { cars: await res.json(), known: true };
    } catch {
      /* try again */
    }
  }
  console.warn('sitemap: the live dates could not be read; changed and new cars go without a date this time');
  return { cars: seed, known: false };
}

/** When SNA Hub saved each car, from the list scripts/stock-from-hub.mjs writes (only used while it matches this stock). */
function hubSaveTimes() {
  const file = join(ROOT, 'public/stock-version.json');
  const stock = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')).stock ?? []) : [];
  return new Map(stock.filter((c) => c.u).map((c) => [c.id, c.u]));
}

const earlier = await earlierDates();
const saved = hubSaveTimes();
const now = new Date().toISOString();
const dates = {};
for (const v of onSale) {
  const f = fingerprint(v);
  const was = earlier.cars[v.id];
  let changed = was?.f === f ? was.changed : undefined;
  if (was?.f !== f && earlier.known) {
    // Saved before the date already published: the save time does not cover this change, so it is only known to be new now
    const u = saved.get(v.id);
    changed = u && u <= now && (!was?.changed || u > was.changed) ? u : now;
  }
  dates[v.id] = changed ? { f, changed } : { f };
}

const xmlText = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const address = (path) => xmlText(`${SITE}${path.endsWith('/') ? path : `${path}/`}`);
const photo = (src) => xmlText(new URL(src, `${SITE}/`).href);
const entry = (path) => `  <url><loc>${address(path)}</loc></url>`;
const carEntry = (v) =>
  [
    '  <url>',
    `    <loc>${address(`/vehicle/${encodeURIComponent(v.id)}`)}</loc>`,
    ...(dates[v.id].changed ? [`    <lastmod>${dates[v.id].changed}</lastmod>`] : []),
    ...(v.images ?? []).slice(0, MAX_PHOTOS).map((src) => `    <image:image><image:loc>${photo(src)}</image:loc></image:image>`),
    '  </url>',
  ].join('\n');

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...pages.map(entry),
  ...makes.map((m) => entry(`/used-cars/${m}`)),
  ...onSale.map(carEntry),
  '</urlset>',
  '',
].join('\n');

writeFileSync(join(ROOT, 'public/sitemap.xml'), xml);
writeFileSync(join(ROOT, 'public/sitemap-dates.json'), `${JSON.stringify(dates)}\n`);
const dated = Object.values(dates).filter((d) => d.changed).length;
const same = onSale.filter((v) => earlier.cars[v.id]?.f === dates[v.id].f).length;
console.log(`sitemap.xml: ${pages.length} pages + ${makes.length} makes + ${onSale.length} vehicles (${dated} dated, ${same} unchanged since the last publish)`);
