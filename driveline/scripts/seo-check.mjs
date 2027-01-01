/**
 * SEO checks on a built copy of the site, read the way a search engine does: page HTML and links only, no JavaScript.
 * Crawls every internal link from the home page and checks addresses, canonicals, robots rules and the sitemap.
 *
 *   node scripts/serve-dist.mjs            (in another terminal; DIST=… for another build folder)
 *   node scripts/seo-check.mjs [http://127.0.0.1:4310]
 */
const BASE = (process.argv[2] || 'http://127.0.0.1:4310').replace(/\/$/, '');
const PUBLIC = 'https://drivelinecarsales.co.uk';
const problems = [];
const bad = (m) => problems.push(m);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]?.replaceAll('&amp;', '&');
const tags = (html, re) => html.match(re) ?? [];

const pages = new Map(); // path → { depth, status, html }
const from = new Map();
let queue = ['/'];
pages.set('/', { depth: 0 });
let redirects = 0;
const local = (href) => (href.startsWith(PUBLIC) ? href.slice(PUBLIC.length) || '/' : href);

while (queue.length) {
  const next = [];
  await Promise.all(queue.map(async (path) => {
    const page = pages.get(path);
    const res = await fetch(BASE + path, { redirect: 'manual' });
    page.status = res.status;
    if (res.status >= 300 && res.status < 400) { redirects++; bad(`${from.get(path)} links to ${path}, which redirects`); return; }
    if (res.status !== 200) { bad(`${from.get(path)} links to ${path}: ${res.status}`); return; }
    page.html = await res.text();
    if (!/<html/i.test(page.html)) return;
    for (const tag of tags(page.html, /<a\s[^>]*>/g)) {
      const raw = attr(tag, 'href');
      if (!raw || /^(#|tel:|mailto:|sms:|javascript:|blob:|data:)/.test(raw)) continue;
      const href = local(raw);
      if (/^(https?:)?\/\//.test(href)) continue;
      const url = new URL(href, 'http://x/'); // <base href="/">
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) continue;
      if (!url.pathname.endsWith('/')) bad(`${path} links to ${href} (no "/" at the end)`);
      if (url.searchParams.has('reg') && !/nofollow/.test(attr(tag, 'rel') ?? '')) bad(`${path} has a followable ?reg= link`);
      if (url.search) continue;
      if (!pages.has(url.pathname)) { pages.set(url.pathname, { depth: page.depth + 1 }); from.set(url.pathname, path); next.push(url.pathname); }
    }
  }));
  queue = next;
}

const NOINDEX = new Set(['/saved/', '/compare/']);
for (const [path, { status, html }] of pages) {
  if (status !== 200) continue;
  const canon = tags(html, /<link\s[^>]*rel="canonical"[^>]*>/g).map((t) => attr(t, 'href'));
  const og = tags(html, /<meta\s[^>]*property="og:url"[^>]*>/g).map((t) => attr(t, 'content'));
  if (canon.length !== 1 || canon[0] !== PUBLIC + path) bad(`${path} canonical: ${canon.join(', ') || 'none'}`);
  if (og.length !== 1 || og[0] !== PUBLIC + path) bad(`${path} og:url: ${og.join(', ') || 'none'}`);
  // Every picture says what it shows, except the ones screen readers skip (aria-hidden): blurred placeholders, icons.
  for (const img of tags(html, /<img\s[^>]*>/g)) if (!attr(img, 'alt')?.trim() && attr(img, 'aria-hidden') !== 'true') bad(`${path} picture without alt text: ${attr(img, 'src')}`);
  const robots = tags(html, /<meta\s[^>]*name="robots"[^>]*>/g).map((t) => attr(t, 'content')).join();
  if (NOINDEX.has(path) ? robots !== 'noindex,follow' : /noindex/.test(robots)) bad(`${path} robots: ${robots || 'none'}`);
}

// Markup (JSON-LD): one script on the home, car and make pages, saying what the page itself says.
const text = (s) => s.replace(/<[^>]+>/g, ' ').replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"').replace(/\s+/g, ' ').trim();
for (const [path, { status, html }] of pages) {
  const kind = path === '/' ? 'home' : /^\/vehicle\//.test(path) ? 'car' : /^\/used-cars\//.test(path) ? 'make' : '';
  if (status !== 200 || !kind) continue;
  const scripts = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  if (scripts.length !== 1) { bad(`${path} has ${scripts.length} JSON-LD scripts`); continue; }
  if (/aggregateRating|"review"/.test(JSON.stringify(scripts[0]))) bad(`${path} markup has a rating or review`);
  if (!/property="og:site_name"[^>]*content="DriveLine Car Sales"|content="DriveLine Car Sales"[^>]*property="og:site_name"/.test(html)) bad(`${path} og:site_name`);
  const nodes = scripts[0]['@graph'] ?? [scripts[0]];
  if (kind === 'home') {
    if (nodes.map((n) => n['@type']).join() !== 'AutoDealer,WebSite') bad(`${path} markup types: ${nodes.map((n) => n['@type'])}`);
    continue;
  }
  const crumbs = nodes.find((n) => n['@type'] === 'BreadcrumbList')?.itemListElement ?? [];
  const nav = html.match(/<nav[^>]*aria-label="Breadcrumb"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  const shown = [...nav.matchAll(/<(a|span)\s([^>]*)>([\s\S]*?)<\/\1>/g)].map((m) => [text(m[3]), m[1] === 'a' ? PUBLIC + (attr(` ${m[2]}`, 'href') ?? '') : PUBLIC + path]);
  if (JSON.stringify(crumbs.map((c) => [c.name, c.item])) !== JSON.stringify(shown)) bad(`${path} breadcrumb markup differs from the page: ${JSON.stringify(shown)}`);
  if (kind === 'make') continue;
  const car = nodes[0];
  const heading = text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '');
  if (text(car.name) !== heading) bad(`${path} markup name "${car.name}", page "${heading}"`);
  if (car.name !== `${car.vehicleModelDate} ${car.brand.name} ${car.model} ${car.vehicleConfiguration ?? ''}`.trim()) bad(`${path} model and variant do not add up to the name`);
  if (!html.includes(`£${car.offers.price.toLocaleString('en-GB')}`)) bad(`${path} markup price ${car.offers.price} is not on the page`);
  if (car.offers.seller['@id'] !== `${PUBLIC}/#dealer`) bad(`${path} seller is not the home page's dealer`);
}

const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => !/\.(jpe?g|webp|png)$/i.test(u));
for (const u of listed) {
  const p = local(u);
  if (!pages.has(p)) { bad(`sitemap page not reachable by links: ${p}`); continue; }
  if (NOINDEX.has(p) || /\/page\/\d+\/|\?/.test(p)) bad(`should not be in the sitemap: ${p}`);
}
const cars = [...pages].filter(([p]) => /^\/vehicle\//.test(p));
const inMap = listed.filter((u) => u.includes('/vehicle/')).length;
if (cars.length !== inMap) bad(`${cars.length} cars found by links, ${inMap} in the sitemap`);
const deepest = Math.max(...cars.map(([, v]) => v.depth));
if (deepest > 3) bad(`a car is ${deepest} clicks from home`);
const beyond = await fetch(`${BASE}/cars/page/99/`, { redirect: 'manual' });
if (beyond.status !== 404) bad(`/cars/page/99/ gives ${beyond.status}, not 404`);

console.log(`${pages.size} pages, ${cars.length} cars (deepest ${deepest} clicks), ${[...pages.keys()].filter((p) => p.startsWith('/used-cars/')).length} make pages, ${[...pages.keys()].filter((p) => /\/page\/\d/.test(p)).length} list pages, ${redirects} redirects, ${listed.length} in the sitemap`);
for (const p of problems.slice(0, 40)) console.log('✗', p);
console.log(problems.length ? `${problems.length} problem(s)` : '✓ all checks passed');
process.exit(problems.length ? 1 : 0);
