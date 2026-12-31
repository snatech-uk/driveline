/**
 * Lists every place on the website whose words or picture can be changed from SNA Hub, with what it says as
 * built: opens the built pages in Chrome and notes what the `own` lookups ask for. SNA Tech puts the result
 * in the dealer's SNA Hub, so its Website page knows which boxes to show.
 * Usage: npm run build:gh-pages && node scripts/content-map.mjs <playwright folder> <out.json> [address of the website]
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const [from, out] = process.argv.slice(2);
const { chromium } = createRequire(join(from, 'package.json'))('playwright');
const dist = 'dist/driveline/browser';
const PAGES = [['/', 'Home page'], ['/finance', 'Finance'], ['/warranty', 'Warranty'], ['/sell-your-car', 'Sell Your Car'], ['/part-exchange', 'Part exchange'], ['/delivery', 'Delivery'], ['/faq', 'FAQ'], ['/reviews', 'Reviews'], ['/contact', 'Contact'], ['/cars', 'Cars'], ['/vans', 'Vans'], ['/mot-check', 'MOT Check'], ['/legal/privacy-policy', 'Privacy Policy'], ['/legal/cookie-policy', 'Cookie Policy'], ['/legal/disclaimer', 'Disclaimer']];
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = createServer((q, r) => { let f = join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': type[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: 'chrome' });
/** Wording the FCA or the law has a say in: only SNA Tech changes it. */
const LOCKED = /^(finance|legal)\.|^search\.(finance|legal)/; const LOCKED_WORDS = /\bFCA\b|Financial Conduct|\bAPR\b|credit histor|finance/i;
const shared = { menu: ['menu', 'Menu'], footer: ['footer', 'Footer'], 'find-a-car': ['find-a-car', 'Find me a car box'], 'mot-band': ['mot-band', 'MOT check band'] };
const seen = new Set(); const pages = new Map();
for (const [path, name] of PAGES) {
  const p = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  await p.route((u) => !['127.0.0.1'].includes(u.hostname), (r) => r.abort());
  await p.addInitScript(() => { globalThis.__ownMap = new Map(); });
  await p.goto(base + path, { waitUntil: 'load' });
  for (let y = 0; y < 14; y++) { await p.mouse.wheel(0, 900); await p.waitForTimeout(120); }
  for (const [key, value] of await p.evaluate(() => [...globalThis.__ownMap])) {
    if (seen.has(key) || (key.startsWith('search.') && key.split('.')[1] !== (path === '/' ? 'home' : path.slice(1)))) continue;
    seen.add(key);
    const [id, title] = shared[key.split('.')[0]] ?? [path === '/' ? 'home' : path.slice(1), name];
    if (!pages.has(id)) pages.set(id, { id, name: title, path: shared[id] ? '' : path, fields: [] });
    pages.get(id).fields.push({ key, value, kind: key.endsWith('.photo') ? 'photo' : value.length > 70 ? 'long' : 'line', locked: LOCKED.test(key) || LOCKED_WORDS.test(value) });
  }
  await p.context().close();
}
await browser.close(); server.close();
// What a visit does not show: the thanks after a form is sent, and parts that are switched off in a test build.
for (const f of readdirSync('src/app', { recursive: true }).filter((x) => /\.(ts|html)$/.test(x))) {
  for (const [, one, two, three, key] of readFileSync(join('src/app', f), 'utf8').matchAll(/(?:'((?:[^'\\\n]|\\.)*)'|"([^"\n]*)"|&quot;((?:(?!&quot;)[^\n])*)&quot;)\s*\|\s*own:\s*'([^']+)'/g)) {
    if (seen.has(key) || key.endsWith('.')) continue;
    const value = (one ?? two ?? three).replace(/\\(.)/g, '$1').replace(/&amp;/g, '&').replace(/&rsquo;/g, '’');
    const id = shared[key.split('.')[0]]?.[0] ?? key.split('.')[0]; const title = shared[id]?.[1];
    if (!pages.has(id) && title) pages.set(id, { id, name: title, path: '', fields: [] });
    if (!pages.has(id)) { console.error('No page for', key); process.exitCode = 1; continue; }
    seen.add(key); pages.get(id).fields.push({ key, value, kind: value.length > 70 ? 'long' : 'line', locked: LOCKED.test(key) || LOCKED_WORDS.test(value) });
  }
}
const list = [...pages.values()];
// The lists as built, from the website's own data files.
const data = async (f) => import(new URL(`../src/app/data/${f}.data.ts`, import.meta.url).href);
const faqs = (await data('faqs')).BUILT_FAQS.map((g) => ({ title: g.title, items: g.items.map(({ q, a }) => ({ q, a })) }));
const partners = (await data('finance-partners')).FINANCE_PARTNERS.map((p) => ({ name: p.name, url: p.url, logo: p.logoSrc }));
const src = readFileSync('src/app/data/reviews.data.ts', 'utf8');
const literal = (name) => { const i = src.indexOf('= ', src.indexOf(`export const ${name}`)) + 2; return Function('SALES_EMAIL', `return ${src.slice(i, src.indexOf(';\n', i)).replace(/ as const| satisfies \w+/g, '')}`)(''); };
const reviews = literal('REVIEWS').map(({ author, date, rating, title, body, source }) => ({ author, date, rating, title, body, source }));
const { line1, line2, town, county, postcode } = literal('BUSINESS_INFO').address;
writeFileSync(out, JSON.stringify({ base: process.argv[4] ?? 'https://drivelinecarsales.co.uk/', pages: list, faqs, reviews, partners, address: { line1, line2, town, county, postcode } }, null, 1));
for (const p of list) console.log(p.name.padEnd(20), String(p.fields.length).padStart(3), 'places,', p.fields.filter((f) => f.locked).length, 'locked');
