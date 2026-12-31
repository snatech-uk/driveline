import { RenderMode, ServerRoute } from '@angular/ssr';
import { environment } from '../environments/environment';
import { VEHICLES } from './data/vehicles.data';
import { makeSlug } from './utils/make-slug';
import { listingPagesAfterFirst } from './utils/listing-pages';

/**
 * Page 2 onwards of a stock list. With only one page there is nothing to prerender, and the route must then
 * not be a Prerender one: a parameter route that returns no pages makes Angular (21.2) skip the NEXT parameter
 * route without an error, which silently dropped every /vehicle/ page from the build.
 */
function listingPages(list: 'cars' | 'vans', category: 'car' | 'van'): ServerRoute {
  const onSale = VEHICLES.filter((v) => v.status !== 'sold' && v.category === category).length;
  const pages = listingPagesAfterFirst(onSale);
  const path = `${list}/page/:page`;
  if (!pages.length) return { path, renderMode: RenderMode.Client };
  return { path, renderMode: RenderMode.Prerender, getPrerenderParams: async () => pages.map((page) => ({ page })) };
}

export const serverRoutes: ServerRoute[] = [
  // Static (GitHub Pages) builds bake stock into the app, so every vehicle gets a real,
  // crawlable page. Platform builds load stock from the API at runtime instead.
  environment.useStaticData
    ? {
        path: 'vehicle/:id',
        renderMode: RenderMode.Prerender,
        getPrerenderParams: async () => VEHICLES.map((v) => ({ id: v.id })),
      }
    : {
        path: 'vehicle/:id',
        renderMode: RenderMode.Client,
      },
  {
    path: 'used-cars/:make',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () =>
      [...new Set(VEHICLES.filter((v) => v.status !== 'sold').map((v) => makeSlug(v.make)))].map((make) => ({ make })),
  },
  listingPages('cars', 'car'),
  listingPages('vans', 'van'),
  {
    path: 'legal/:page',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => [
      { page: 'privacy-policy' },
      { page: 'cookie-policy' },
      { page: 'disclaimer' },
      { page: 'sitemap' },
    ],
  },
  // The dealer's own pages come from SNA Hub in the browser (scripts/own-pages.mjs gives each its own file).
  { path: 'page/:slug', renderMode: RenderMode.Client },
  // Staff area: rendered in the browser only (sign-in state, live data).
  { path: 'hub', renderMode: RenderMode.Client },
  { path: 'hub/**', renderMode: RenderMode.Client },
  {
    path: '**',
    renderMode: RenderMode.Prerender,
  },
];
