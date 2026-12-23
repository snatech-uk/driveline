/**
 * Tells the browser about a page's largest photo in <head>, so its download starts with the page instead of
 * after the browser has read down to the photo. Only of use in the prerendered HTML, so call it on the server.
 * `srcset` and `sizes` must be exactly those of the photo's <source> or <img>, or it is downloaded twice.
 */
export function preloadImage(doc: Document, photo: { src: string; srcset?: string | null; sizes?: string; media?: string }): void {
  const link = doc.createElement('link');
  link.setAttribute('rel', 'preload');
  link.setAttribute('as', 'image');
  link.setAttribute('href', photo.src);
  if (photo.srcset) {
    link.setAttribute('imagesrcset', photo.srcset);
    link.setAttribute('imagesizes', photo.sizes ?? '100vw');
    if (/\.webp\b/.test(photo.srcset)) link.setAttribute('type', 'image/webp');
  }
  if (photo.media) link.setAttribute('media', photo.media);
  link.setAttribute('fetchpriority', 'high');
  // Near the top of <head>: after it come the fonts and ~100 KB of first-paint styles
  const after = doc.head.querySelector('meta[name="viewport"]');
  if (after) after.after(link);
  else doc.head.prepend(link);
}
