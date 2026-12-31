/**
 * The dealer's own colours (SNA Hub, Website page) for the Prestige design. The stylesheets write each gold and
 * charcoal as `rgb(var(--g-<colour>, <as built>))`; this answers what to put in those places.
 *
 * Every shade keeps the lightness its place needs, so words stay as readable as they were with the first colours:
 * only the tint is the dealer's. Buttons get the dealer's colour itself, with dark or white words on it.
 */
const GOLDS = ['7a5c30', '8a6a3a', '6f5430', '9a7642', '785a28', '2a1b0e', '2a2012', '48301b', '483720', '5c3d21', '5c4628', '724c29', '6f5530', '705630', '7a5d34', '8e6034', '8a6a3c', '8e6c3e', '94703d', 'aa7642', 'a8834e', 'c4925c', 'c09e6c', 'c3a06c', 'c6a674', 'c9a66b', 'd4aa63', 'd2b27c', 'dbb180', 'd6ba8c', 'ead0af', 'e6d5b6', 'f6e3ba', 'f5e8d6', 'f3eadb', 'fbf5ee', 'faf6ef'];
const CHARCOALS = ['0e0e11', '101013', '16161a', '19191d', '1b1a1f', '1c1c21', '242429', '262528', '2b2318', '2b2620', '363539'];
const FILL = 'b8925a';

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
export function luminance([r, g, b]: Rgb): number {
  const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
/** The same tint at another lightness: mixed with black or with white until it has it. */
function shade(c: Rgb, want: number): Rgb {
  const to = luminance(c) > want ? 0 : 255;
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) {
    const m = (low + high) / 2;
    const l = luminance(c.map((v) => v + (to - v) * m) as Rgb);
    if (to === 0 ? l > want : l < want) low = m; else high = m;
  }
  return c.map((v) => Math.round(v + (to - v) * high)) as Rgb;
}
const between = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));

/** The CSS variables for these colours ('' keeps the built one). */
export function brandColours(main: string, dark: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const put = (name: string, c: Rgb) => { vars[`--g-${name}`] = c.join(' '); };
  if (/^#[0-9a-f]{6}$/i.test(main)) {
    const own = rgb(main.slice(1));
    // Dark enough for white words or light enough for dark ones (4.5 to 1), and never lost on a dark band.
    let l = between(luminance(own), 0.11, 0.55);
    if (l > 0.18 && l < 0.215) l = 0.18;
    const fill = Math.abs(l - luminance(own)) < 0.002 ? own : shade(own, l);
    put(FILL, fill);
    put('hover', shade(own, l <= 0.18 ? l * 0.75 : Math.min(0.7, l * 1.25)));
    put('on', l <= 0.18 ? [255, 255, 255] : [22, 22, 26]);
    for (const g of GOLDS) {
      const was = luminance(rgb(g));
      put(g, shade(own, was > 0.55 ? was : was > 0.3 ? between(l, 0.34, 0.6) : Math.min(l, was)));
    }
  }
  if (/^#[0-9a-f]{6}$/i.test(dark)) for (const c of CHARCOALS) put(c, shade(rgb(dark.slice(1)), luminance(rgb(c))));
  return vars;
}
