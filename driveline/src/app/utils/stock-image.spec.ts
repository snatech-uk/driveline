import { carPhotoAlt } from './stock-image';

describe('carPhotoAlt', () => {
  const v = { year: 2020, make: 'Vauxhall', model: 'Insignia', colour: 'SILVER' };
  it('names the car, its colour and the photo', () => {
    expect(carPhotoAlt(v, 1, 24)).toBe('2020 Vauxhall Insignia in silver, photo 1 of 24');
    expect(carPhotoAlt(v)).toBe('2020 Vauxhall Insignia in silver');
  });
  it('leaves an unknown colour out', () => {
    expect(carPhotoAlt({ ...v, colour: '' })).toBe('2020 Vauxhall Insignia');
    expect(carPhotoAlt({ ...v, colour: 'Unknown' }, 2, 3)).toBe('2020 Vauxhall Insignia, photo 2 of 3');
  });
});
