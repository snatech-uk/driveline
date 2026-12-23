/**
 * The website's one public address. Every canonical link, og:url, sitemap address and address in the
 * page markup is built from it, never from window.location: the same build also answers on
 * driveline-car-sales.web.app and .firebaseapp.com, and those copies must name this site as the real one.
 * scripts/generate-sitemap.mjs reads this line too.
 */
export const SITE_ORIGIN = 'https://drivelinecarsales.co.uk';

/** Firebase's own addresses for a site (live copies and preview channels). Never the public domain. */
export function isFirebaseCopy(hostname: string): boolean {
  return /\.(?:web\.app|firebaseapp\.com)$/i.test(hostname);
}

/** A page path as the host serves it: no query or fragment, always ending in "/". */
export function withTrailingSlash(path: string): string {
  const p = path.split(/[?#]/)[0] || '/';
  return p.endsWith('/') ? p : `${p}/`;
}
