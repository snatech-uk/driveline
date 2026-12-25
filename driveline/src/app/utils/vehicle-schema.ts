import type { Vehicle } from '../models/vehicle.model';

/** Where the vehicle's markup points and who sells it (full public addresses, ending in "/"). */
export interface VehicleSchemaContext {
  url: string;
  /** The page's meta description. */
  description: string;
  /** The vehicle's own photos as full addresses. */
  images: string[];
  seller: { name: string; url: string };
}

/**
 * schema.org Product + Car (vans: Product + Vehicle) with its offer. Product is what makes the page
 * eligible to show price and availability; no reviews, ratings, shipping or returns are made up.
 */
export function vehicleSchema(v: Vehicle, c: VehicleSchemaContext): Record<string, unknown> {
  return {
    '@type': ['Product', v.category === 'van' ? 'Vehicle' : 'Car'],
    '@id': `${c.url}#vehicle`,
    name: `${v.year} ${v.make} ${v.model} ${v.derivative}`.trim(),
    description: c.description,
    sku: v.id,
    brand: { '@type': 'Brand', name: v.make },
    model: v.model,
    ...(v.derivative ? { vehicleConfiguration: v.derivative } : {}),
    vehicleModelDate: String(v.year),
    bodyType: v.bodyType,
    vehicleTransmission: v.transmission,
    fuelType: v.fuelType,
    color: v.colour,
    numberOfDoors: v.doors,
    mileageFromOdometer: { '@type': 'QuantitativeValue', value: v.mileage, unitCode: 'SMI' },
    // No photos yet: the field is left out, never a placeholder picture
    ...(c.images.length && !v.photosPending ? { image: c.images } : {}),
    url: c.url,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'GBP',
      price: v.price,
      availability: v.status === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/UsedCondition',
      url: c.url,
      seller: { '@type': 'AutoDealer', '@id': `${c.seller.url}#dealer`, name: c.seller.name, url: c.seller.url },
    },
  };
}
