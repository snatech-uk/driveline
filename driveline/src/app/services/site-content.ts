import type { BusinessInfo, OpeningHour } from '../models/contact.model';
import type { Review } from '../models/review.model';

/**
 * What the dealer put on their website in SNA Hub (its Website page): banners, events, home page
 * sections, contact details and hours, and whether their Facebook posts show. Loaded in the browser
 * after the page; when it cannot be read, the website stays as it was built.
 *
 * Only what any visitor may read, no key, no login. SNA Hub checks all of it before saving, and every
 * link, picture and date is checked again here: nothing in the record is trusted.
 */
export type SiteKind = 'banner' | 'event' | 'section';
export interface SiteItem {
  id: string; kind: SiteKind; title: string; text: string; image: string; alt: string;
  button: string; link: string; from: string; until: string; day: string; time: string; place: string;
}
export interface OwnDetails {
  phone: string; whatsapp: string; email: string; headline: string; intro: string; hoursNote: string;
  hours: OpeningHour[];
  social: { facebook: string; instagram: string; x: string; tiktok: string };
}
export interface OwnFaqGroup { title: string; items: { q: string; a: string }[] }
export interface OwnPartner { id: string; name: string; url: string; logoSrc: string }
/** A page the dealer made themselves, from ready-made blocks: /page/<slug>/. */
export interface OwnBlock { kind: 'text' | 'picture' | 'button' | 'questions'; title: string; text: string; image: string; alt: string; button: string; link: string; items: { q: string; a: string }[] }
export interface OwnPage { slug: string; title: string; lead: string; label: string; place: 'menu' | 'footer' | 'none'; description: string; blocks: OwnBlock[] }
/** The dealer's own logo (and one for dark grounds), whether it has the name in it, and their two colours. */
export interface OwnBrand { logo: string; logoDark: string; named: boolean; main: string; dark: string }
export interface SiteContent {
  items: SiteItem[]; details: OwnDetails; facebookPosts: boolean;
  /** Words and pictures by place (the `own` pipe); a list left as built is null. */
  texts: Record<string, string>; hidden: string[]; faqs: OwnFaqGroup[] | null; reviews: Review[] | null; partners: OwnPartner[] | null;
  address: BusinessInfo['address'] | null;
  pages: OwnPage[]; brand: OwnBrand;
}
export interface FacebookPost { id: string; date: string; title: string; video: boolean; link: string; image: string }

type Rec = Record<string, unknown>;
const CACHE_MS = 60_000;
const DAY = /^\d{4}-\d\d-\d\d$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const rec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {});
const str = (v: unknown, most: number): string => (typeof v === 'string' ? v.trim().slice(0, most) : '');
const web = (v: unknown): string => (/^https:\/\/[^\s/]+\.[^\s]+$/i.test(str(v, 300)) ? str(v, 300) : '');

export function safeLink(v: unknown): string {
  const s = str(v, 300);
  return web(s) || (/^tel:\+?[\d ]{6,20}$/.test(s) || /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || /^\/(?!\/)[\w\-./?=&%#]*$/.test(s) ? s : '');
}

function plain(v: unknown): unknown {
  const x = rec(v);
  if ('stringValue' in x) return x['stringValue'];
  if ('booleanValue' in x) return x['booleanValue'];
  if ('arrayValue' in x) return ((rec(x['arrayValue'])['values'] as unknown[]) ?? []).map(plain);
  if ('mapValue' in x) return Object.fromEntries(Object.entries(rec(rec(x['mapValue'])['fields'])).map(([k, f]) => [k, plain(f)]));
  return undefined;
}

/** Today in the UK, wherever the visitor is. */
export const ukToday = (now = new Date()): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** The record as the website may show it on this day. */
export function siteContentFrom(raw: unknown, today: string, pictures: RegExp): SiteContent {
  const x = rec(raw);
  const d = rec(x['details']);
  const items = (Array.isArray(x['items']) ? x['items'] : []).slice(0, 30).map(rec).flatMap((i): SiteItem[] => {
    const kind = i['kind'] as SiteKind;
    const day = (k: string) => (DAY.test(str(i[k], 10)) ? str(i[k], 10) : '');
    const link = safeLink(i['link']);
    const image = pictures.test(str(i['image'], 600)) ? str(i['image'], 600) : '';
    const item: SiteItem = {
      id: str(i['id'], 40), kind, title: str(i['title'], 90), text: str(i['text'], 1500), image, alt: str(i['alt'], 160),
      button: link ? str(i['button'], 30) : '', link, from: day('from'), until: day('until'), day: day('day'), time: str(i['time'], 60), place: str(i['place'], 120),
    };
    const shown = ['banner', 'event', 'section'].includes(kind) && item.id && item.title && (!item.from || item.from <= today) && (!item.until || item.until >= today)
      && (kind !== 'event' || (item.day && item.day >= today));
    return shown ? [item] : [];
  });
  const given = (Array.isArray(d['hours']) ? d['hours'] : []).map(rec).filter((h) => TIME.test(str(h['open'], 5)) && TIME.test(str(h['close'], 5)));
  const hours = WEEK.flatMap((day) => given.filter((h) => h['day'] === day).slice(0, 1).map((h) => ({ day, open: str(h['open'], 5), close: str(h['close'], 5) })));
  const number = (k: string) => (/^\+?[\d ()]{9,20}$/.test(str(d[k], 20)) ? str(d[k], 20) : '');
  const pic = (v: unknown) => (pictures.test(str(v, 600)) ? str(v, 600) : '');
  const list = (k: string, most: number) => (Array.isArray(x[k]) ? (x[k] as unknown[]).slice(0, most).map(rec) : null);
  // Finance and legal wording counts only from `fixed`, which only SNA Tech can write.
  const texts = Object.fromEntries([...(list('texts', 600) ?? []).filter((t) => !/^(finance|legal)\.|^search\.(finance|legal)/.test(str(t['key'], 120))), ...(list('fixed', 600) ?? [])].flatMap((t) => {
    const key = str(t['key'], 120); const value = key.endsWith('.photo') ? pic(t['value']) : str(t['value'], 3000);
    return key && value ? [[key, value]] : [];
  }));
  const colour = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(str(v, 7)) ? str(v, 7).toLowerCase() : '');
  const br = rec(x['brand']);
  const questions = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 30).map(rec).map((i) => ({ q: str(i['q'], 200), a: str(i['a'], 1500) })).filter((i) => i.q && i.a);
  const pages = (list('pages', 20) ?? []).flatMap((p): OwnPage[] => {
    const slug = str(p['slug'], 60); const title = str(p['title'], 90);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || !title) return [];
    const blocks = (Array.isArray(p['blocks']) ? p['blocks'] : []).slice(0, 30).map(rec).flatMap((b): OwnBlock[] => {
      const link = safeLink(b['link']);
      const block: OwnBlock = { kind: b['kind'] as OwnBlock['kind'], title: str(b['title'], 90), text: str(b['text'], 3000), image: pic(b['image']), alt: str(b['alt'], 160), button: link ? str(b['button'], 30) : '', link, items: questions(b['items']) };
      const full = { text: block.title || block.text, picture: block.image, button: block.button, questions: block.items.length }[block.kind];
      return full ? [block] : [];
    });
    const place = p['place'] === 'menu' || p['place'] === 'footer' ? p['place'] : 'none';
    return [{ slug, title, lead: str(p['lead'], 300), label: str(p['label'], 24) || title, place, description: str(p['description'], 200), blocks }];
  });
  const a = rec(x['address']);
  const address = { line1: str(a['line1'], 80), line2: str(a['line2'], 80), town: str(a['town'], 60), county: str(a['county'], 60), postcode: str(a['postcode'], 10) };
  return {
    pages, brand: { logo: pic(br['logo']), logoDark: pic(br['logoDark']), named: br['named'] === true, main: colour(br['main']), dark: colour(br['dark']) },
    texts,
    hidden: (Array.isArray(x['hidden']) ? x['hidden'] : []).slice(0, 30).map((p) => str(p, 60)).filter((p) => /^\/[a-z-]+$/.test(p)),
    faqs: list('faqs', 12)?.map((g) => ({ title: str(g['title'], 80), items: (Array.isArray(g['items']) ? g['items'] : []).slice(0, 30).map(rec).map((i) => ({ q: str(i['q'], 200), a: str(i['a'], 1500) })).filter((i) => i.q && i.a) })).filter((g) => g.items.length) ?? null,
    reviews: list('reviews', 60)?.map((r, i): Review => ({ id: 'own-' + i, author: str(r['author'], 60), date: DAY.test(str(r['date'], 10)) ? str(r['date'], 10) : '', rating: Math.min(5, Math.max(1, Math.round(Number(r['rating']) || 5))), title: str(r['title'], 100), body: str(r['body'], 1500), source: str(r['source'], 20) as Review['source'], verified: false })).filter((r) => r.author && r.body && r.date) ?? null,
    partners: list('partners', 20)?.map((p, i) => ({ id: 'own-' + i, name: str(p['name'], 60), url: web(p['url']), logoSrc: pic(p['logo']) || (/^partners\/[a-z0-9-]+\.(svg|png|webp)$/.test(str(p['logo'], 80)) ? str(p['logo'], 80) : '') })).filter((p) => p.name && p.url && p.logoSrc) ?? null,
    address: address.line1 && address.town && address.postcode ? address : null,
    items, facebookPosts: x['facebookPosts'] === true,
    details: {
      phone: number('phone'), whatsapp: number('whatsapp'), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(d['email'], 200)) ? str(d['email'], 200) : '',
      headline: str(d['headline'], 90), intro: str(d['intro'], 400), hoursNote: str(d['hoursNote'], 200), hours,
      social: { facebook: web(d['facebook']), instagram: web(d['instagram']), x: web(d['x']), tiktok: web(d['tiktok']) },
    },
  };
}

/** The feed's posts (the feed reads the dealer's Facebook page every 15 minutes and keeps the pictures itself). */
export function postsFrom(raw: unknown, feed: string): FacebookPost[] {
  const list = rec(raw)['items'];
  return (Array.isArray(list) ? list : []).map(rec).flatMap((p): FacebookPost[] => {
    const link = str(p['link'], 300);
    const post = { id: str(p['id'], 40), date: DAY.test(str(p['date'], 10)) ? str(p['date'], 10) : '', title: str(p['title'], 160), video: p['video'] === true, link, image: str(p['image'], 300).startsWith(new URL(feed).origin + '/') ? str(p['image'], 300) : '' };
    return post.id && post.title && /^https:\/\/www\.facebook\.com\//.test(link) ? [post] : [];
  }).slice(0, 4);
}

async function read(url: string): Promise<unknown> {
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(late);
  }
}

/** One answer serves every page opened in the next minute. */
async function cached(url: string): Promise<unknown> {
  const key = 'driveline:site:' + url;
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) ?? 'null') as { at: number; body: unknown } | null;
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;
  } catch { /* no storage: read */ }
  const body = await read(url);
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), body })); } catch { /* full or blocked: fine */ }
  return body;
}

export async function readSiteContent(place: { project: string; database: string; bucket: string; dealer: string }, emulator: string | null, preview = ''): Promise<SiteContent> {
  const base = emulator ? `http://${emulator}/v1` : 'https://firestore.googleapis.com/v1';
  // A draft is read fresh each time.
  const doc = rec(await (preview ? read : cached)(`${base}/projects/${place.project}/databases/${place.database}/documents/dealers/${place.dealer}/siteContent/${preview ? 'preview-' + preview : 'live'}`));
  // Only pictures in this dealer's own folder (on this computer: the local test storage).
  const host = emulator ? String.raw`http:\/\/(?:127\.0\.0\.1|localhost):\d+` : String.raw`https:\/\/firebasestorage\.googleapis\.com`;
  const bucket = emulator ? '[^/]+' : place.bucket.replace(/\./g, '\\.');
  const pictures = new RegExp(`^${host}/v0/b/${bucket}/o/dealers%2F${place.dealer}%2Fsite%2F[\\w-]+\\.(?:jpg|png)\\?`);
  return siteContentFrom(plain({ mapValue: { fields: rec(doc['fields']) } }), ukToday(), pictures);
}
/** `feeds`: one address, or several with a space between; the first that answers is used. */
export async function readPosts(feeds: string): Promise<FacebookPost[]> {
  for (const feed of feeds.split(' ')) {
    try { return postsFrom(await cached(feed), feed); } catch { /* blocked or down: the next one */ }
  }
  return [];
}
