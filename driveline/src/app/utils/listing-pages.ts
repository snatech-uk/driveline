/** Cars per page on /cars/ and /vans/. The build makes one /cars/page/N/ per page from this too. */
export const LISTING_PAGE_SIZE = 9;

/** The pages after the first, as the build prerenders them: 25 cars give ["2", "3"]. */
export function listingPagesAfterFirst(count: number): string[] {
  const pages = Math.ceil(count / LISTING_PAGE_SIZE);
  return Array.from({ length: Math.max(0, pages - 1) }, (_, i) => String(i + 2));
}
