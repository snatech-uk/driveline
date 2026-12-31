/**
 * After the build: a file for each page the dealer made in SNA Hub (page/<slug>/index.html), so the address answers
 * 200 and carries the page's own title for search engines, and a line in the sitemap. Without this a new page works
 * for visitors at once, through 404.html; search engines take it from the next build on.
 *
 * If SNA Hub cannot be read, nothing is added and the build goes on.
 *
 * Usage: node scripts/own-pages.mjs [dist/driveline/browser]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.argv[2] ?? join(ROOT, 'dist/driveline/browser');
const SITE = readFileSync(join(ROOT, 'src/app/constants/site-origin.ts'), 'utf8').match(/SITE_ORIGIN = '([^']+)'/)[1];
const RECORD = 'https://firestore.googleapis.com/v1/projects/snatech-hub/databases/driveline/documents/dealers/driveline/siteContent/live';

const plain = (v) => ('mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, plain(x)])) : 'arrayValue' in v ? (v.arrayValue.values ?? []).map(plain) : Object.values(v)[0]);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let pages = [];
try {
  const from = process.env.OWN_PAGES_RECORD ?? RECORD;
  const r = await fetch(from, { signal: AbortSignal.timeout(15000) });
  if (r.status !== 404) {
    if (!r.ok) throw new Error(`answer ${r.status}`);
    const fields = (await r.json()).fields ?? {};
    pages = (fields.pages ? plain(fields.pages) : []).filter((p) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug ?? '') && p.title);
  }
} catch (e) {
  console.log(`The dealer's own pages: SNA Hub could not be read (${e.message}). None added.`);
  process.exit(0);
}

const shell = readFileSync(join(DIST, 'index.csr.html'), 'utf8');
for (const p of pages) {
  const about = p.description || p.lead || `${p.title}: DriveLine.`;
  const html = shell
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(p.title)} | DriveLine</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(about))
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => `${a}${SITE}/page/${p.slug}/`);
  mkdirSync(join(DIST, 'page', p.slug), { recursive: true });
  writeFileSync(join(DIST, 'page', p.slug, 'index.html'), html);
}
if (pages.length) {
  const map = join(DIST, 'sitemap.xml');
  const old = readFileSync(map, 'utf8');
  writeFileSync(map, old.replace('</urlset>', () => pages.map((p) => `  <url><loc>${SITE}/page/${p.slug}/</loc></url>\n`).join('') + '</urlset>'));
}
console.log(`The dealer's own pages: ${pages.length}.`);
