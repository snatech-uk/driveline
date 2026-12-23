/**
 * Last step of the website build: makes the prerendered pages paint right, and early.
 *
 * 1. Puts back the theme rules Angular's first-paint CSS leaves out. That tool only keeps rules for elements
 *    inside <html>, so rules on the <html> tag itself were lost, and those hold the theme's fonts and colours.
 *    Pages were drawn in Classic's fonts first and jumped when the full stylesheet arrived (CLS 0.178 on
 *    /used-cars/ford/ in Google's test).
 * 2. Starts the app's scripts once the page has loaded, or at the visitor's first touch, scroll or key press if
 *    that is sooner (3 seconds at the latest). The page is already complete without them, so on a phone's
 *    connection the main photo and the fonts no longer share the line with ~240 KB of scripts. Clicks made
 *    before then are kept and replayed by Angular (withEventReplay).
 *
 * Only index.html files are changed: index.csr.html is in the service worker's list with a checksum.
 *
 *   node scripts/first-paint.mjs [dist/driveline/browser]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';

const DIST = process.argv[2] || 'dist/driveline/browser';
const sheet = readdirSync(DIST).find((f) => /^styles-.*\.css$/.test(f));
if (!sheet) throw new Error(`No styles-*.css in ${DIST}`);

/** A selector for the <html> tag itself, for Prestige (the theme visitors get) or for every theme, light or dark. */
const onRoot = (sel) => /^html(?:[.:[][^\s>+~,]*)+$/.test(sel) && (!/data-theme/.test(sel) || /prestige/.test(sel));
const root = postcss.root();
postcss.parse(readFileSync(join(DIST, sheet), 'utf8')).walkRules((rule) => {
  const keep = rule.selectors.filter(onRoot);
  if (!keep.length) return;
  let node = rule.clone({ selectors: keep });
  for (let up = rule.parent; up && up.type === 'atrule'; up = up.parent) {
    if (up.name !== 'media' && up.name !== 'supports') return;
    node = up.clone({ nodes: [node] });
  }
  root.append(node);
});
const css = root.toString();
if (!css.includes('--dl-font-sans')) throw new Error('The theme rules on <html> were not found in the stylesheet: first paint would use the wrong fonts.');

/** Runs in the page: adds the app's script (and hints for the files it needs) when it is time. */
const start = function (main, parts) {
  var d = document, begun = 0;
  function go() {
    if (begun) return;
    begun = 1;
    parts.forEach(function (href) { var l = d.createElement('link'); l.rel = 'modulepreload'; l.href = href; d.head.appendChild(l); });
    var s = d.createElement('script'); s.type = 'module'; s.src = main; d.body.appendChild(s);
  }
  // After the load event, and once the browser says it has drawn the page (then two more frames)
  function drawn() {
    if (!performance.getEntriesByName('first-contentful-paint').length) { setTimeout(drawn, 50); return; }
    requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(go, 0); }); });
  }
  if (d.readyState === 'complete') drawn(); else addEventListener('load', drawn, { once: true });
  setTimeout(go, 3000);
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (e) { addEventListener(e, go, { once: true, passive: true, capture: true }); });
  // The page's own scrolling only: a strip of cards that snaps into place also sends a scroll event
  d.addEventListener('scroll', function (e) { if (e.target === d) go(); }, { passive: true });
}.toString().replace(/\n\s*\/\/.*/g, '').replace(/\n\s*/g, ' ');

const pages = readdirSync(DIST, { recursive: true }).filter((f) => /(^|[\\/])index\.html$/.test(f));
let done = 0;
for (const page of pages) {
  const file = join(DIST, page);
  const html = readFileSync(file, 'utf8');
  if (html.includes('data-first-paint')) { done++; continue; }
  const at = html.search(/<link rel="stylesheet" href="styles-/);
  if (at < 0) continue; // a redirect page has no styles
  const parts = [];
  const main = [];
  const out = `${html.slice(0, at)}<style data-first-paint>${css}</style>${html.slice(at)}`
    .replace(/<link rel="modulepreload" href="([^"]+)"[^>]*>/g, (_, href) => { parts.push(href); return ''; })
    .replace(/<script src="(main-[^"]+\.js)" type="module"[^>]*><\/script>/g, (_, src) => { main.push(src); return `<script data-app-start>(${start})(${JSON.stringify(src)},${JSON.stringify(parts)})</script>`; });
  if (main.length !== 1) throw new Error(`${page}: expected one main script, found ${main.length}`);
  writeFileSync(file, out);
  done++;
}
if (!done) throw new Error(`No prerendered pages with a stylesheet in ${DIST}`);
console.log(`First paint: ${done} of ${pages.length} pages, ${css.length} bytes of theme rules added to each.`);
