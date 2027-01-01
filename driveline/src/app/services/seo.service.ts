import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Inject, Injectable, PLATFORM_ID, effect, inject, untracked } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { DealerContextService } from './dealer-context.service';
import { BUSINESS_NAME } from '../constants/business-name';
import { SITE_ORIGIN, isFirebaseCopy, withTrailingSlash } from '../constants/site-origin';

interface SeoRouteData {
  title?: string;
  description?: string;
  titleKey?: string;
  descriptionKey?: string;
  /** The page sets its own title, meta tags, canonical and robots (e.g. vehicle detail). */
  managed?: boolean;
  /** Robots rule for the page, e.g. "noindex,follow" (none: search engines may list it). */
  robots?: string;
  /** Robots rule only while the address carries this query parameter (e.g. /mot-check/?reg=…). */
  robotsWhenParam?: { param: string; robots: string };
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly dealerContext = inject(DealerContextService);

  constructor(@Inject(DOCUMENT) private readonly document: Document) {
    // The dealer's own titles arrive after the page: write them once they are here.
    effect(() => {
      if (this.dealerContext.ownRead() && untracked(() => this.router.navigated)) untracked(() => this.applyForRoute(this.router.routerState.snapshot.root));
    });
  }

  /** The full trading name for search engines (the site's other texts use the shorter dealer name). */
  businessName(): string {
    return this.dealerContext.isTenant ? this.dealerName() : BUSINESS_NAME;
  }

  init(): void {
    if (!this.dealerContext.isTenant) this.meta.updateTag({ property: 'og:site_name', content: BUSINESS_NAME });
    // Before the first navigation ends there is no page yet: the prerendered tags stay as they are
    if (this.router.navigated) this.applyForRoute(this.router.routerState.snapshot.root);
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.applyForRoute(this.router.routerState.snapshot.root));
  }

  private dealerName(): string {
    return this.dealerContext.dealerName();
  }

  private location(): string {
    return this.dealerContext.locationLabel();
  }

  private resolveFromKey(key: string | undefined, kind: 'title' | 'description'): string {
    const name = this.dealerName();
    const loc = this.location();
    const town = loc.split(',')[0].trim();
    const inTown = town ? ` in ${town}` : '';
    const commaTown = town ? `, ${town}` : '';
    const map: Record<string, { title: string; description: string }> = {
      home: {
        title: `Used Cars & Vans in ${loc} | ${name}`,
        description: `Browse quality used cars and vans at ${name}. Finance, part exchange, warranties, and nationwide delivery.`,
      },
      cars: {
        title: `Used Cars for Sale in ${loc} | ${name}`,
        description: `View inspected used cars for sale at ${name}. Competitive prices, finance options, and warranty included.`,
      },
      vans: {
        title: `Used Vans for Sale in ${loc} | ${name}`,
        description: `Explore quality used vans from ${name}. Business-ready stock with finance and warranty options.`,
      },
      vehicle: {
        title: `Used Vehicle Details | ${name}`,
        description: `View full used vehicle specifications, images, finance examples, and enquiry options at ${name}.`,
      },
      finance: {
        title: `Used Car Finance${inTown} | ${name}`,
        description: `Apply for used car and van finance with ${name}. Flexible finance packages and quick decisions.`,
      },
      warranty: {
        title: `Used Car Warranty${inTown} | ${name}`,
        description: `Learn about warranty cover for used cars and vans from ${name}.`,
      },
      sell: {
        title: `Sell Your Car${inTown} | ${name}`,
        description: `Get a competitive valuation to sell or part-exchange your car with ${name}.`,
      },
      reviews: {
        title: `Customer Reviews of ${name}${commaTown}`,
        description: `Read customer reviews for ${name} and see why buyers recommend us.`,
      },
      contact: {
        title: `Contact ${name}${commaTown}`,
        description: `Contact ${name} for used car and van enquiries, finance help, and test drives.`,
      },
      legal: {
        title: `Legal Information | ${name}`,
        description: `Legal pages including privacy policy, cookies, disclaimer, and site information.`,
      },
    };
    const entry = key ? map[key] : undefined;
    if (entry) return kind === 'title' ? entry.title : entry.description;
    return kind === 'title' ? name : `${name} — used cars and vans.`;
  }

  private applyForRoute(root: ActivatedRouteSnapshot): void {
    const seo = this.getSeoData(root);
    if (seo?.managed) return;
    const path = this.router.url.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    const own = (kind: 'title' | 'description', built: string) => this.dealerContext.ownText(`search.${path === '/' ? 'home' : path.slice(1)}.${kind}`, built);
    const title = own('title',
      seo?.title ||
      this.resolveFromKey(seo?.titleKey, 'title') ||
      this.dealerName());
    const description = own('description',
      seo?.description ||
      this.resolveFromKey(seo?.descriptionKey, 'description') ||
      `${this.dealerName()} — used cars and vans in ${this.location()}.`);

    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });

    this.setCanonical(this.router.url);
    const params = this.router.parseUrl(this.router.url).queryParams;
    const when = seo?.robotsWhenParam;
    this.setRobots(this.dealerContext.previewing() || this.dealerContext.hiddenPages().has(path) ? 'noindex' : seo?.robots ?? (when && params[when.param] ? when.robots : null));
  }

  /** A page that writes its own title and description (the dealer's own pages); `listed` false keeps it out of search engines. */
  setPage(title: string, description: string, path: string, listed: boolean): void {
    this.title.setTitle(title);
    for (const name of ['description', 'twitter:description']) this.meta.updateTag({ name, content: description });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.setCanonical(path);
    this.setRobots(listed && !this.dealerContext.previewing() ? null : 'noindex');
  }

  /** The public address pages are listed under (no trailing slash). Other dealers' sites use their own domain. */
  origin(): string {
    if (!this.dealerContext.isTenant) return SITE_ORIGIN;
    const domain = this.dealerContext.dealer()?.customDomains?.[0];
    if (domain) return `https://${domain}`;
    return isPlatformBrowser(this.platformId) ? window.location.origin : '';
  }

  /** The full public address of a page path: "/cars?make=Audi" gives "https://…/cars/". */
  publicUrl(path: string): string {
    const origin = this.origin();
    return origin ? `${origin}${withTrailingSlash(path)}` : '';
  }

  /** Sets the page's one canonical link and og:url. */
  setCanonical(path: string): void {
    const url = this.publicUrl(path);
    if (!url) return;
    this.updateCanonical(url);
    this.meta.updateTag({ property: 'og:url', content: url });
  }

  /**
   * Sets or clears the robots rule. Firebase's own copies of the site (*.web.app, *.firebaseapp.com)
   * always say noindex; that can only happen on those host names, never on the public domain.
   */
  setRobots(rule: string | null): void {
    const copy = isPlatformBrowser(this.platformId) && isFirebaseCopy(window.location.hostname);
    const content = copy ? 'noindex' : rule;
    if (content) this.meta.updateTag({ name: 'robots', content });
    else this.meta.removeTag('name="robots"');
  }

  private getSeoData(route: ActivatedRouteSnapshot): SeoRouteData | null {
    let current: ActivatedRouteSnapshot | null = route;
    let found: SeoRouteData | null = null;
    while (current) {
      const candidate = (current.data?.['seo'] as SeoRouteData | undefined) || null;
      if (candidate) found = candidate;
      current = current.firstChild ?? null;
    }
    return found;
  }

  private updateCanonical(url: string): void {
    let link = this.document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}
