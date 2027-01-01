import type { Vehicle } from '../models/vehicle.model';
import { BUSINESS_INFO } from '../data/reviews.data';
import { dealerSchema, priceRange } from './dealer-schema';
import { vehicleSchema } from './vehicle-schema';

type Rec = Record<string, any>;
const home = 'https://drivelinecarsales.co.uk/';

describe('search engine markup', () => {
  const graph = dealerSchema(BUSINESS_INFO, { name: 'DriveLine Car Sales', url: home, prices: [24950, 995, 8950] })['@graph'] as Rec[];
  const car = {
    id: '1', make: 'Vauxhall', model: 'Insignia', derivative: '2.0 Turbo D', year: 2020, price: 8950, mileage: 77000,
    category: 'car', images: ['a.jpg'],
  } as unknown as Vehicle;
  const markup = (v: Vehicle) =>
    vehicleSchema(v, { url: `${home}vehicle/1/`, description: 'd', images: [`${home}a.jpg`], seller: { name: 'DriveLine Car Sales', url: home } }) as Rec;

  it('home: dealer and website, price range from stock, same hours in one entry, no rating', () => {
    expect(graph.map((x) => x['@type'])).toEqual(['AutoDealer', 'WebSite']);
    expect(graph[0]['priceRange']).toBe('£995 - £24,950');
    expect(graph[0]['openingHoursSpecification'].map((h: Rec) => [h['dayOfWeek'].length, h['opens'], h['closes']])).toEqual([[6, '09:00', '18:00'], ['Sunday'.length, '10:00', '16:00']]);
    expect(JSON.stringify(graph)).not.toMatch(/rating|review/i);
    expect(priceRange([])).toBe('');
  });
  it('car: model and variant apart, tied to the home page dealer', () => {
    const m = markup(car);
    expect([m['@type'], m['model'], m['vehicleConfiguration']]).toEqual([['Product', 'Car'], 'Insignia', '2.0 Turbo D']);
    expect(m['offers']['seller']['@id']).toBe(graph[0]['@id']);
    expect(m['offers']['availability']).toContain('InStock');
  });
  it('van, sold and no photos', () => {
    expect(markup({ ...car, category: 'van' })['@type']).toEqual(['Product', 'Vehicle']);
    expect(markup({ ...car, status: 'sold' })['offers']['availability']).toContain('SoldOut');
    expect('image' in markup({ ...car, photosPending: true })).toBe(false);
  });
});
