/**
 * Photos added in SNA Hub are kept in its Firebase Storage. The build copies them onto the website, in the
 * sizes its own photos have, so visitors (and Google) get them from this site, small and as WebP:
 *
 *   https://firebasestorage…/dealers%2Fdriveline%2Fvehicles%2F10543%2F179…-66mcd7.jpg?alt=media&token=…
 *     → public/stock/hub/10543-179…-66mcd7.jpg  and  …-480.webp, …-800.webp, …-1600.webp
 *
 * SNA Hub gives every upload a new name, so a copy never goes out of date. The copies are not committed
 * (.gitignore); the deploy keeps them between runs in GitHub's cache. A photo that cannot be copied keeps
 * its Storage address, and the page shows it from there as before.
 *
 * src/app/services/hub-stock.ts turns an address into the same path (hubPhotoPath) for open pages.
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const HUB_PHOTO = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/snatech-hub[\w.-]*\/o\/dealers%2Fdriveline%2Fvehicles%2F([\w-]+)%2F([\w-]+?)(-s)?\.(jpe?g|png)(?:\?|$)/i;
const SIZES = [[480, 76], [800, 78], [1600, 78]];
const AT_ONCE = 6;
const MAX_BYTES = 25_000_000;

/** Where the website keeps its copy of an SNA Hub photo, or null for any other address. "-s" is SNA Hub's small copy of the same photo. */
export function hubPhotoPath(url) {
  const m = typeof url === 'string' ? HUB_PHOTO.exec(url) : null;
  return m ? `stock/hub/${m[1]}-${m[2]}.${m[4].toLowerCase()}` : null;
}

/** Copies the photos of these SNA Hub records that the website does not have yet. Never throws. */
export async function copyHubPhotos(records, publicDir, { fetchImpl = fetch, say = console.log } = {}) {
  const want = new Map();
  for (const r of records) for (const u of Array.isArray(r.images) ? r.images : []) {
    const path = hubPhotoPath(u);
    if (path) want.set(path, u);
  }
  // The JPEG is written last: once it is there, all its sizes are
  const todo = [...want].filter(([path]) => !existsSync(join(publicDir, path)));
  if (!todo.length) return { photos: want.size, copied: 0, failed: 0 };
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { say('Photos from SNA Hub stay on Firebase Storage: sharp is not installed.'); return { photos: want.size, copied: 0, failed: todo.length }; }
  let copied = 0;
  let failed = 0;
  const one = async ([path, url]) => {
    try {
      const r = await fetchImpl(url, { signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = Buffer.from(await r.arrayBuffer());
      if (data.length > MAX_BYTES) throw new Error('too large');
      const file = join(publicDir, path);
      mkdirSync(dirname(file), { recursive: true });
      const photo = sharp(data).rotate();
      for (const [width, quality] of SIZES) {
        await photo.clone().resize({ width, withoutEnlargement: true }).webp({ quality, effort: 5 }).toFile(file.replace(/\.\w+$/, `-${width}.webp`));
      }
      writeFileSync(`${file}.part`, data);
      renameSync(`${file}.part`, file);
      copied++;
    } catch (e) {
      failed++;
      say(`photo stays on Firebase Storage: ${path} (${e.message})`);
    }
  };
  const queue = [...todo];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await one(queue.shift()); }));
  return { photos: want.size, copied, failed };
}
