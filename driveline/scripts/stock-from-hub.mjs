#!/usr/bin/env node
/**
 * The website's cars from SNA Hub: writes src/app/data/vehicles.data.ts from the cars SNA Hub holds
 * for DriveLine (`dealers/driveline/vehicles`, the public part of each car), so SNA Hub is the one
 * place stock is managed. The build then prerenders every car page from that file as before.
 *
 * It reads only what any visitor may read (cars on sale, reserved, or sold in the last 30 days), over
 * Firestore's REST address, with no key and no login. It never writes to the database.
 *
 * The switch is `STOCK_FROM_HUB` in src/app/data/stock-source.ts. While it is false the website
 * keeps its built-in list, and `--if-on` does nothing (the deploy runs it on every build).
 *
 *   node scripts/stock-from-hub.mjs              write the file from SNA Hub (and public/stock-version.json,
 *                                                which also lists the details customer alerts compare,
 *                                                each car's SNA Hub save time `u` and the cars left out,
 *                                                so SNA Hub can show "changes not on your website yet")
 *   node scripts/stock-from-hub.mjs --check      say what would change, write nothing
 *   node scripts/stock-from-hub.mjs --if-on      write only while the switch is on (the deploy uses this)
 *   node scripts/stock-from-hub.mjs --changed-since <url of stock-version.json>
 *                                                the 7 pm "only if anything changed" publish: is SNA Hub's
 *                                                stock different from the deployed site's? Prints
 *                                                changed=true|false (also to $GITHUB_OUTPUT). Always
 *                                                false while the switch is off.
 * FIRESTORE_EMULATOR_HOST=127.0.0.1:8380 points it at a local test database instead, and
 * --out <file> --version-out <file> write somewhere other than the real files (tests).
 *
 * Safety: a car missing a required detail is left out and named; an answer with no cars at all is
 * refused (the site keeps its list), because an empty website is never what a dealer means.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyHubPhotos, hubPhotoPath } from './hub-photos.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'src/app/data/vehicles.data.ts');
const SWITCH = join(ROOT, 'src/app/data/stock-source.ts');
const MODEL = join(ROOT, 'src/app/models/vehicle.model.ts');
const VERSION = join(ROOT, 'public/stock-version.json');
/**
 * Where SNA Hub keeps DriveLine's records: the project and database in the website's own build
 * settings (src/environments/environment.github-pages.ts, `firebase.projectId` and `databaseId`),
 * so the build and the open pages always read the same place.
 */
const SETTINGS = join(ROOT, 'src/environments/environment.github-pages.ts');
export function hubPlace(text = readFileSync(SETTINGS, 'utf8')) {
  const project = /projectId:\s*'([a-z0-9-]+)'/.exec(text)?.[1];
  const database = /databaseId:\s*'([^']+)'/.exec(text)?.[1] || '(default)';
  if (!project) throw new Error(`No firebase.projectId in ${SETTINGS}`);
  return { project, database };
}
const { project: PROJECT, database: DATABASE } = hubPlace();
const DEALER = 'driveline';
/** Sold cars keep their page for 30 days (as in hub-stock.ts and SNA Hub's Publish screen), then it is a 404. */
const SOLD_DAYS = 30;
/** A read that loses this share of the cars for sale (and at least DROP_MIN of them) is taken as a fault. */
const DROP_SHARE = 0.4;
const DROP_MIN = 8;
/** The website's own addresses: a photo there that the repo holds is used in the website's own form. */
const OWN_PHOTO = /^https?:\/\/(?:www\.)?(?:drivelinecarsales\.co\.uk|driveline-car-sales\.web\.app)\/(stock\/[^?#]+?)(?:-(?:480|800|1600)\.webp|\.(?:jpe?g|png))$/i;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

/** STOCK_SWITCH_FILE lets the tests try the "on" path without touching the real switch. */
export const switchedOn = () => /export const STOCK_FROM_HUB\s*=\s*true\b/.test(readFileSync(process.env.STOCK_SWITCH_FILE || SWITCH, 'utf8'));

/** The current file's cars. */
export function currentCars(text = readFileSync(DATA, 'utf8')) {
  return JSON.parse(text.slice(text.indexOf('= [') + 2, text.indexOf('];\n\n/** Derived') + 1));
}

/** The fields of the website's Vehicle, read from the model so the two never drift apart. */
function modelFields() {
  const m = readFileSync(MODEL, 'utf8');
  const start = m.indexOf('export interface Vehicle {');
  const body = m.slice(start, m.indexOf('\n}\n', start));
  const fields = [...body.matchAll(/^ {2}(\w+)(\??):/gm)].map((x) => ({ name: x[1], required: x[2] !== '?' }));
  if (fields.length < 20) throw new Error('Could not read the Vehicle fields from vehicle.model.ts');
  return fields;
}

// ---------------------------------------------------------------- reading SNA Hub

/** A Firestore REST value as plain JSON. Timestamps become ISO strings. */
export function plain(v) {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(plain);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, plain(x)]));
  return undefined;
}

export async function hubCars({ emulator = process.env.FIRESTORE_EMULATOR_HOST, fetchImpl = fetch, project = PROJECT, database = DATABASE } = {}) {
  const base = emulator ? `http://${emulator}/v1` : 'https://firestore.googleapis.com/v1';
  const url = `${base}/projects/${project}/databases/${database}/documents/dealers/${DEALER}:runQuery`;
  const body = {
    structuredQuery: {
      from: [{ collectionId: 'vehicles' }],
      where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'IN', value: { arrayValue: { values: ['live', 'reserved', 'sold'].map((s) => ({ stringValue: s })) } } } },
    },
  };
  // A short fault should not stop a publish: three tries (a refusal, 4xx, is not tried again).
  let r, text;
  for (let i = 0; ; i++) {
    try {
      r = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
      text = await r.text();
      if (r.ok || r.status < 500 || i >= 2) break;
    } catch (e) {
      if (i >= 2) throw new Error(`SNA Hub's cars could not be read (${e.message})`);
    }
    await new Promise((ok) => setTimeout(ok, Number(process.env.STOCK_RETRY_MS ?? 5000) * (i + 1)));
  }
  if (!r.ok) throw new Error(`SNA Hub's cars could not be read (HTTP ${r.status}): ${text.slice(0, 200)}`);
  const rows = JSON.parse(text);
  return rows.filter((x) => x.document).map((x) => ({ ...plain({ mapValue: { fields: x.document.fields ?? {} } }), id: x.document.name.split('/').pop() }));
}

// ---------------------------------------------------------------- SNA Hub's car → the website's car

/** A photo address SNA Hub holds, in the website's own form when the repo has that photo. */
export function photoFor(url, has = (p) => existsSync(join(ROOT, 'public', p))) {
  if (typeof url !== 'string' || !url) return url;
  const copy = hubPhotoPath(url);
  if (copy) return has(copy) ? copy : url;
  const m = OWN_PHOTO.exec(url);
  if (!m) return url;
  for (const ext of ['jpg', 'jpeg', 'png']) if (has(`${m[1]}.${ext}`)) return `${m[1]}.${ext}`;
  return url;
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string';
const oneOf = (...list) => (v) => list.includes(v);
// The fixed choices are those of vehicle.model.ts: any other word would stop the whole build, so that car is left out and named.
const CHECKS = {
  id: isStr, make: (v) => isStr(v) && !!v.trim(), model: (v) => isStr(v) && !!v.trim(), derivative: isStr, year: isNum, price: (v) => isNum(v) && v > 0,
  mileage: (v) => isNum(v) && v >= 0, transmission: oneOf('Manual', 'Automatic'), fuelType: oneOf('Petrol', 'Diesel', 'Hybrid', 'Electric', 'Plug-in Hybrid'), engineSize: isNum, doors: isNum, colour: isStr, bodyType: isStr, category: oneOf('car', 'van', '4x4'),
  description: isStr, features: Array.isArray, images: (v) => Array.isArray(v) && v.every(isStr), thumbnailImage: isStr, previousOwners: isNum,
  motExpiry: isStr, serviceHistory: oneOf('Full', 'Part', 'None', ''), dateAdded: (v) => isStr(v) && !Number.isNaN(Date.parse(v)),
};

/**
 * The website's car for one SNA Hub record, or a reason it is left out. Only the website's own
 * fields are kept (SNA Hub's record also holds `photos`, `photoTags` and who saved it).
 */
export function websiteCar(rec, { fields = modelFields(), has, today = new Date().toISOString().slice(0, 10) } = {}) {
  const car = {};
  for (const { name } of fields) if (rec[name] !== undefined && rec[name] !== null) car[name] = rec[name];
  car.id = rec.id;
  for (const { name, required } of fields) {
    if (!required) continue;
    if (car[name] === undefined) return { reason: `no ${name}` };
    if (CHECKS[name] && !CHECKS[name](car[name])) return { reason: `${name} is not usable` };
  }
  if (car.status === 'sold') {
    const cutoff = new Date(Date.parse(today) - SOLD_DAYS * 86_400_000).toISOString().slice(0, 10);
    if (!(car.soldAt >= cutoff)) return { gone: true };
  }
  if (car.status === 'live') delete car.status;
  car.images = car.images.map((u) => photoFor(u, has));
  car.thumbnailImage = photoFor(car.thumbnailImage, has);
  return { car };
}

/** Lays `value` out like `template` (same key order, nested too); keys the template lacks go last. */
export function orderLike(value, template) {
  if (Array.isArray(value)) return value.map((x, i) => orderLike(x, Array.isArray(template) ? template[i] ?? template[0] : undefined));
  if (!value || typeof value !== 'object') return value;
  const t = template && typeof template === 'object' && !Array.isArray(template) ? template : {};
  const keys = [...Object.keys(t).filter((k) => k in value), ...Object.keys(value).filter((k) => !(k in t))];
  return Object.fromEntries(keys.map((k) => [k, orderLike(value[k], t[k])]));
}

/** One template from many cars: every key in the order the cars use it (for cars new to the file). */
export function mergedTemplate(objs) {
  const out = {};
  for (const o of objs) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    const keys = Object.keys(o);
    const order = Object.keys(out);
    keys.forEach((k, i) => {
      if (k in out) return;
      // Just before the next field this car shares with the others (or last)
      const next = keys.slice(i + 1).find((x) => x in out);
      order.splice(next ? order.indexOf(next) : order.length, 0, k);
      out[k] = undefined;
    });
    const rebuilt = Object.fromEntries(order.map((k) => [k, out[k]]));
    Object.keys(out).forEach((k) => delete out[k]);
    Object.assign(out, rebuilt);
    for (const k of keys) if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) out[k] = mergedTemplate([out[k] ?? {}, o[k]]);
  }
  return out;
}

/**
 * The website's list: newest first (by the date added), cars added the same day in the order the
 * current file has them (cars new to the file first), each laid out like the current file.
 */
export function websiteList(records, { current = [], fields = modelFields(), has, today } = {}) {
  const left = [];
  const skipped = [];
  const cars = [];
  for (const rec of records) {
    const r = websiteCar(rec, { fields, has, today });
    if (r.car) cars.push(r.car);
    else if (r.reason) {
      left.push(`${rec.id} (${[rec.make, rec.model].filter(Boolean).join(' ') || 'no name'}): ${r.reason}`);
      skipped.push({ id: String(rec.id), why: r.reason });
    }
  }
  const pos = new Map(current.map((c, i) => [c.id, i]));
  cars.sort((a, b) => b.dateAdded.localeCompare(a.dateAdded) || (pos.get(a.id) ?? -1) - (pos.get(b.id) ?? -1) || b.id.localeCompare(a.id));
  const byId = new Map(current.map((c) => [c.id, c]));
  const template = mergedTemplate(current);
  // An optional yes/no that is "no" means the same as leaving it out. SNA Hub stores it
  // (photosPending: false); the website writes it only where it already does (isFeatured).
  const optional = new Set(fields.filter((f) => !f.required).map((f) => f.name));
  const common = (k) => current.filter((c) => k in c).length * 2 > current.length;
  for (const c of cars) {
    const before = byId.get(c.id);
    for (const k of Object.keys(c)) if (c[k] === false && optional.has(k) && !(before ? k in before : common(k))) delete c[k];
  }
  return { cars: cars.map((c) => orderLike(c, byId.get(c.id) ?? template)), left, skipped };
}

const onSale = (cars) => cars.filter((c) => c.status !== 'sold');

/**
 * Why these cars must not replace the ones the live site shows, or ''. `deployed` is the live site's
 * stock-version.json `stock`. Cars marked sold in SNA Hub are not lost: they count as accounted for.
 */
export function stockFault(cars, deployed) {
  if (!onSale(cars).length) return 'SNA Hub answered with no cars for sale';
  if (!Array.isArray(deployed)) return '';
  const now = new Set(cars.map((c) => String(c.id)));
  const before = onSale(deployed);
  const lost = before.filter((c) => !now.has(String(c.id))).length;
  return lost >= DROP_MIN && lost >= before.length * DROP_SHARE ? `${lost} of the ${before.length} cars for sale on the live site are missing from SNA Hub's answer` : '';
}

export const stockHash = (cars) => createHash('sha256').update(JSON.stringify(cars)).digest('hex').slice(0, 16);

const canonical = (v) =>
  Array.isArray(v) ? v.map(canonical)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== false && v[k] != null).map((k) => [k, canonical(v[k])]))
  : v;

/**
 * A fingerprint of what SNA Hub shows today (the cars, as SNA Hub holds them), written into the
 * deployed stock-version.json. It does not depend on this checkout's photo files or on the current
 * car file, so the 7 pm check needs only a few small files to compare it with the site's.
 */
export function sourceHash(records, { fields = modelFields(), today } = {}) {
  const cars = records
    .map((r) => websiteCar(r, { fields, has: () => false, today }).car)
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
  return stockHash(cars.map(canonical));
}

export function fileText(cars) {
  return `import { Vehicle } from '../models/vehicle.model';

/**
 * Live stock, from SNA Hub (dealers/driveline/vehicles), written by scripts/stock-from-hub.mjs at each
 * build while STOCK_FROM_HUB is on (src/app/data/stock-source.ts). Change cars in SNA Hub, not here.
 */
export const VEHICLES: Vehicle[] = ${JSON.stringify(cars, null, 2)};

/** Derived filter options from the cars for sale (not the sold ones) */
const ON_SALE = VEHICLES.filter((v) => v.status !== 'sold');
export const MAKES = [...new Set(ON_SALE.map((v) => v.make))].sort((a, b) =>
  a.localeCompare(b)
);
export const FUEL_TYPES = [...new Set(ON_SALE.map((v) => v.fuelType))].sort((a, b) =>
  a.localeCompare(b)
);
export const TRANSMISSIONS = [...new Set(ON_SALE.map((v) => v.transmission))].sort((a, b) =>
  a.localeCompare(b)
);
export const DOOR_OPTIONS = [...new Set(ON_SALE.map((v) => v.doors))].sort((a, b) => a - b);
`;
}

/**
 * The few details customer alerts compare (scripts/send-stock-alerts.mjs), kept in the deployed
 * stock-version.json so the next deploy knows what the live site showed before it.
 * `u` is when SNA Hub last saved that car (its record's updatedAt), as the build read it: SNA Hub's
 * Publish screen compares it with its own record to list the cars changed since this build.
 */
export function alertStock(cars, savedAt = new Map()) {
  return cars.map((c) => ({
    id: String(c.id), year: c.year, make: c.make, model: c.model, price: c.price,
    ...(c.status && c.status !== 'live' ? { status: c.status } : {}),
    bodyType: c.bodyType, fuelType: c.fuelType, transmission: c.transmission, category: c.category === 'van' ? 'van' : 'car',
    ...(typeof savedAt.get(String(c.id)) === 'string' ? { u: savedAt.get(String(c.id)) } : {}),
  }));
}

/** What changes between two lists, in words. */
export function changes(before, after) {
  const was = new Map(before.map((c) => [c.id, c]));
  const now = new Map(after.map((c) => [c.id, c]));
  const name = (c) => `${c.id} ${c.make} ${c.model}`;
  const lines = [];
  for (const c of after) if (!was.has(c.id)) lines.push(`new: ${name(c)}`);
  for (const c of before) if (!now.has(c.id)) lines.push(`gone: ${name(c)}`);
  for (const c of after) {
    const b = was.get(c.id);
    if (!b) continue;
    const keys = [...new Set([...Object.keys(b), ...Object.keys(c)])].filter((k) => JSON.stringify(b[k]) !== JSON.stringify(c[k]));
    if (keys.length) lines.push(`changed: ${name(c)}: ${keys.map((k) => (['price', 'mileage', 'status'].includes(k) ? `${k} ${JSON.stringify(b[k])} → ${JSON.stringify(c[k])}` : k)).join(', ')}`);
  }
  return lines;
}

const say = (line) => console.log(line);
const output = (k, v) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };

async function main() {
  const on = switchedOn();
  if ((flag('--if-on') || flag('--changed-since')) && !on) {
    say(`STOCK_FROM_HUB is off: the website keeps its built-in list.${flag('--changed-since') ? ' changed=false' : ''}`);
    output('changed', 'false');
    return;
  }
  const records = await hubCars();
  // Photos added in SNA Hub: copied onto the website first, so the list below can use the copies.
  // Only for the real file: --check, --changed-since and the tests' --out write nothing here.
  if (!flag('--check') && !flag('--changed-since') && !option('--out')) {
    const p = await copyHubPhotos(records, join(ROOT, 'public'), { say });
    if (p.photos) say(`SNA Hub's own photos: ${p.photos}, ${p.copied} copied now${p.failed ? `, ${p.failed} could not be copied` : ''}.`);
  }
  const current = currentCars();
  const { cars, left, skipped } = websiteList(records, { current });
  for (const l of left) say(`left out: ${l}`);
  // The build passes --live (the live site's stock-version.json); the evening check has the same file.
  const liveUrl = option('--live') ?? option('--changed-since');
  let live = null;
  if (liveUrl) {
    try { live = await (await fetch(`${liveUrl}?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(20_000) })).json(); }
    catch { say('::warning::The live site\'s car list could not be read, so this list was not compared with it.'); }
  }
  const fault = stockFault(cars, live?.stock);
  if (fault && !(flag('--allow-drop') && onSale(cars).length)) {
    throw new Error(`${fault}. Nothing was published: the website keeps the cars it shows now.`);
  }
  const hash = sourceHash(records);

  if (flag('--changed-since')) {
    const deployed = live?.hash ?? null;
    const changed = deployed !== hash;
    say(`SNA Hub ${hash}, deployed ${deployed ?? 'unknown'}: changed=${changed}`);
    output('changed', String(changed));
    return;
  }
  const lines = changes(current, cars);
  say(`SNA Hub: ${cars.length} cars on show (${left.length} left out). ${lines.length ? `${lines.length} change(s) from the current list:` : 'Same cars as the current list.'}`);
  for (const l of lines.slice(0, 80)) say(`  ${l}`);
  if (flag('--check')) return;
  // Tests write elsewhere (--out, --version-out) and never touch the real file.
  const out = option('--out') ?? DATA;
  const versionOut = option('--version-out') ?? VERSION;
  writeFileSync(out, fileText(cars), 'utf8');
  // `left`: cars SNA Hub has on show that the website could not take (SNA Hub's Publish screen names them).
  // In milliseconds, as SNA Hub reads its own records (Firestore gives up to nine decimals of a second).
  const toMs = (t) => { const d = typeof t === 'string' ? new Date(t) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined; };
  const savedAt = new Map(records.map((r) => [String(r.id), toMs(r.updatedAt)]));
  writeFileSync(versionOut, `${JSON.stringify({ hash, cars: cars.length, source: 'SNA Hub', at: new Date().toISOString(), stock: alertStock(cars, savedAt), left: skipped })}\n`, 'utf8');
  output('wrote', 'true');
  say(`Wrote ${out} and ${versionOut} (${hash}).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(`${process.env.GITHUB_ACTIONS ? '::error title=Website not updated::' : ''}${e.message}`); process.exit(1); });
}
