/**
 * Responsive WebP versions of stock photos (made by scripts/optimize-stock-images.mjs):
 * X.jpg → X-480.webp, X-800.webp and, for a car's main photo, X-1600.webp.
 * Templates use these in a <picture><source type="image/webp" …> with the JPG as fallback.
 */
/** Photos added in SNA Hub, copied onto this site by the build (scripts/hub-photos.mjs): every one has a 1600px version. */
const HUB_PHOTO = /^\/?stock\/hub\//;

/** An empty picture, for the <source> of a gallery that is hidden at this screen size. */
export const BLANK_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

export function webpSrcset(path: string | null | undefined, hiRes = false): string | null {
  if (!path || !/^\/?stock\/.+\.(jpe?g|png)$/i.test(path)) return null;
  const base = path.replace(/\.(jpe?g|png)$/i, '');
  return [`${base}-480.webp 480w`, `${base}-800.webp 800w`, ...(hiRes || HUB_PHOTO.test(path) ? [`${base}-1600.webp 1600w`] : [])].join(', ');
}

/** Best single WebP for a fixed-size use (e.g. thumbnails). */
export function webpAt(path: string | null | undefined, width: 480 | 800 | 1600): string | null {
  if (!path || !/^\/?stock\/.+\.(jpe?g|png)$/i.test(path)) return null;
  return `${path.replace(/\.(jpe?g|png)$/i, '')}-${width}.webp`;
}

/** `sizes` hints for the common layouts. */
export const IMG_SIZES = {
  // Phones: a card is about 90vw wide. 66vw makes phones with an ordinary screen (up to 1.75 dots per pixel, often the
  // slower ones) take the 480px photo; sharp screens still take the 800px one, where 480px would look soft.
  card: '(min-width: 2800px) 760px, (min-width: 1600px) 600px, (min-width: 1280px) 400px, (min-width: 1024px) 31vw, (min-width: 640px) 48vw, 66vw',
  galleryMain: '(min-width: 2800px) 1500px, (min-width: 1600px) 1150px, (min-width: 1280px) 820px, (min-width: 768px) 64vw, 100vw',
  galleryTile: '(min-width: 1600px) 400px, (min-width: 1280px) 300px, (min-width: 768px) 22vw, 50vw',
  full: '100vw',
  thumb: '160px',
};

/** "2020 Vauxhall Insignia in silver", with ", photo 1 of 24" for a car's own photos. No colour given: left out. */
export function carPhotoAlt(v: { year: number; make: string; model: string; colour?: string }, photo?: number, of?: number): string {
  const colour = (v.colour ?? '').trim().toLowerCase();
  const known = colour && !/^(unknown|not known|n\/a|tbc|none|-+)$/.test(colour);
  return `${v.year} ${v.make} ${v.model}${known ? ` in ${colour}` : ''}${photo ? `, photo ${photo} of ${of}` : ''}`;
}
