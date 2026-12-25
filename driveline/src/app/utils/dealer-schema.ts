import type { BusinessInfo } from '../models/contact.model';
import { whatsAppDigits } from '../services/dealer-context.service';

/** Id of the home page's dealer JSON-LD script in <head>. */
export const DEALER_SCHEMA_ID = 'dealer-schema-jsonld';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export interface DealerSchemaContext {
  /** The full trading name. */
  name: string;
  alternateName?: string;
  /** The site's public address, ending in "/". */
  url: string;
  /** Prices of the cars for sale; the range comes from the lowest and the highest. */
  prices: number[];
  /** Pictures and a longer description, for DriveLine's own site only. */
  logo?: { url: string; width: number; height: number };
  images?: string[];
  description?: string;
}

const gbp = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`;

/** "£995 - £24,950", or '' with nothing for sale. */
export function priceRange(prices: number[]): string {
  const real = prices.filter((p) => p > 0);
  if (!real.length) return '';
  const low = gbp(Math.min(...real));
  const high = gbp(Math.max(...real));
  return low === high ? low : `${low} - ${high}`;
}

/** Days next to each other with the same hours become one entry. */
function openingHours(b: BusinessInfo): Record<string, unknown>[] {
  const groups: { days: string[]; opens: string; closes: string }[] = [];
  for (const h of b.openingHours) {
    if (!DAYS.includes(h.day) || !h.open || !h.close) continue;
    const last = groups[groups.length - 1];
    const next = last && DAYS.indexOf(h.day) === DAYS.indexOf(last.days[last.days.length - 1]) + 1;
    if (next && last.opens === h.open && last.closes === h.close) last.days.push(h.day);
    else groups.push({ days: [h.day], opens: h.open, closes: h.close });
  }
  return groups.map((g) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: g.days.length > 1 ? g.days : g.days[0],
    opens: g.opens,
    closes: g.closes,
  }));
}

/**
 * The home page's markup: schema.org AutoDealer and WebSite. Name, address, phones, hours and profiles
 * come from the same dealer details the footer and contact page show, so they cannot disagree. No
 * rating or reviews: Google does not allow a business to mark up reviews of itself on its own site.
 */
export function dealerSchema(b: BusinessInfo, c: DealerSchemaContext): Record<string, unknown> {
  const phone = whatsAppDigits(b.phone);
  const mobile = whatsAppDigits(b.mobile);
  const sameAs = Object.values(b.social ?? {}).filter((s): s is string => !!s && /^https?:\/\//.test(s));
  const range = priceRange(c.prices);
  const description = c.description || b.tagline;
  const names = { name: c.name, ...(c.alternateName ? { alternateName: c.alternateName } : {}) };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AutoDealer',
        '@id': `${c.url}#dealer`,
        ...names,
        url: c.url,
        ...(c.logo ? { logo: { '@type': 'ImageObject', ...c.logo } } : {}),
        ...(c.images?.length ? { image: c.images } : {}),
        ...(description ? { description } : {}),
        ...(phone ? { telephone: `+${phone}` } : {}),
        ...(b.email ? { email: b.email } : {}),
        ...(range ? { priceRange: range } : {}),
        address: {
          '@type': 'PostalAddress',
          streetAddress: [b.address.line1, b.address.line2].filter(Boolean).join(', '),
          addressLocality: b.address.town,
          ...(b.address.county ? { addressRegion: b.address.county } : {}),
          postalCode: b.address.postcode,
          addressCountry: 'GB',
        },
        ...(b.geo ? { geo: { '@type': 'GeoCoordinates', latitude: b.geo.latitude, longitude: b.geo.longitude } } : {}),
        ...(mobile && mobile !== phone
          ? {
              contactPoint: [
                {
                  '@type': 'ContactPoint',
                  contactType: 'sales',
                  name: 'Mobile and WhatsApp',
                  telephone: `+${mobile}`,
                  url: `https://wa.me/${mobile}`,
                  areaServed: 'GB',
                  availableLanguage: 'en',
                },
              ],
            }
          : {}),
        openingHoursSpecification: openingHours(b),
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${c.url}#website`,
        ...names,
        url: c.url,
        inLanguage: 'en-GB',
        publisher: { '@id': `${c.url}#dealer` },
      },
    ],
  };
}
