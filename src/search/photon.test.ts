import { describe, expect, it } from 'vitest';
import { formatAddress, guessSpotType, parsePhoton } from './photon';

describe('parsePhoton', () => {
  it('maps features to results with OSM ids and lat/lng', () => {
    const results = parsePhoton({
      features: [
        {
          geometry: { coordinates: [-83.0, 39.96] },
          properties: {
            osm_type: 'N',
            osm_id: 42,
            osm_key: 'shop',
            osm_value: 'antiques',
            name: 'Eclectiques Antique Mall',
            housenumber: '3265',
            street: 'North High Street',
            city: 'Columbus',
            state: 'Ohio',
            postcode: '43202',
          },
        },
        { geometry: { coordinates: [0, 0] }, properties: { name: 'No OSM id' } },
      ],
    });
    expect(results).toEqual([
      {
        provider: 'osm',
        id: 'N42',
        name: 'Eclectiques Antique Mall',
        address: '3265 North High Street, Columbus, Ohio 43202',
        position: { lat: 39.96, lng: -83.0 },
        suggestedType: 'antique-mall',
      },
    ]);
  });

  it('uses the address as the name for address results', () => {
    const [r] = parsePhoton({
      features: [
        {
          geometry: { coordinates: [1, 2] },
          properties: { osm_type: 'W', osm_id: 7, housenumber: '12', street: 'Elm St', town: 'Granville' },
        },
      ],
    });
    expect(r.name).toBe('12 Elm St, Granville');
  });

  it('handles empty or malformed responses', () => {
    expect(parsePhoton({})).toEqual([]);
    expect(parsePhoton(null)).toEqual([]);
  });
});

describe('formatAddress', () => {
  it('skips missing parts', () => {
    expect(formatAddress({ city: 'Columbus', state: 'Ohio' })).toBe('Columbus, Ohio');
  });
});

describe('guessSpotType', () => {
  it.each([
    [{ osm_key: 'shop', osm_value: 'antiques', name: 'Old Things' }, 'antique-shop'],
    [{ osm_key: 'shop', osm_value: 'antiques', name: 'Heritage Square Antique Mall' }, 'antique-mall'],
    [{ osm_key: 'shop', osm_value: 'second_hand' }, 'thrift'],
    [{ osm_key: 'shop', osm_value: 'charity' }, 'thrift'],
    [{ osm_key: 'amenity', osm_value: 'marketplace' }, 'flea-market'],
    [{ osm_key: 'shop', osm_value: 'bakery', name: 'Bread' }, undefined],
  ])('%o -> %s', (props, expected) => {
    expect(guessSpotType(props)).toBe(expected);
  });
});
