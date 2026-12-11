import { describe, expect, it } from 'vitest';
import { parseAutocomplete, parseDetails, parseLocation } from './google';
import { guessSpotType } from './guessType';

describe('parseAutocomplete', () => {
  it('maps place predictions and skips other suggestions', () => {
    const results = parseAutocomplete({
      suggestions: [
        {
          placePrediction: {
            placeId: 'ChIJabc',
            structuredFormat: { mainText: { text: 'The Olde Marketplace' }, secondaryText: { text: 'U.S. 280, Sylacauga, AL, USA' } },
          },
        },
        { queryPrediction: { text: { text: 'antiques near me' } } },
        { placePrediction: { placeId: 'ChIJxyz', text: { text: 'Heritage Square Antique Mall' } } },
      ],
    });
    expect(results).toEqual([
      {
        provider: 'google',
        id: 'ChIJabc',
        primary: 'The Olde Marketplace',
        secondary: 'U.S. 280, Sylacauga, AL, USA',
        suggestedType: 'antique-shop',
      },
      { provider: 'google', id: 'ChIJxyz', primary: 'Heritage Square Antique Mall', secondary: '', suggestedType: 'antique-mall' },
    ]);
  });

  it('handles empty responses', () => {
    expect(parseAutocomplete({})).toEqual([]);
    expect(parseAutocomplete(null)).toEqual([]);
  });
});

describe('parseDetails', () => {
  it('maps the fields used to fill in a spot', () => {
    // Trimmed from a real response for The Olde Marketplace.
    const d = parseDetails({
      displayName: { text: 'The Olde Marketplace', languageCode: 'en' },
      formattedAddress: '42490 US-280, Sylacauga, AL 35150, USA',
      location: { latitude: 33.1597606, longitude: -86.2739838 },
      regularOpeningHours: {
        weekdayDescriptions: [
          'Monday: 10:00AM – 5:00PM',
          'Tuesday: 10:00AM – 5:00PM',
          'Wednesday: 10:00AM – 5:00PM',
          'Thursday: 10:00AM – 5:00PM',
          'Friday: 10:00AM – 5:00PM',
          'Saturday: 10:00AM – 5:00PM',
          'Sunday: Closed',
        ],
      },
      businessStatus: 'OPERATIONAL',
    });
    expect(d).toEqual({
      name: 'The Olde Marketplace',
      address: '42490 US-280, Sylacauga, AL 35150, USA',
      position: { lat: 33.1597606, lng: -86.2739838 },
      hours: 'Mon–Sat 10:00AM – 5:00PM; Sun Closed',
      status: 'OPERATIONAL',
    });
  });

  it('omits hours and status when Google has none', () => {
    const d = parseDetails({ displayName: { text: 'X' }, location: { latitude: 1, longitude: 2 } });
    expect(d).toEqual({ name: 'X', address: '', position: { lat: 1, lng: 2 } });
  });
});

describe('parseLocation', () => {
  it('reads latitude and longitude', () => {
    expect(parseLocation({ location: { latitude: 33.17, longitude: -86.25 } })).toEqual({ lat: 33.17, lng: -86.25 });
  });
  it('throws when the location is missing', () => {
    expect(() => parseLocation({})).toThrow();
  });
});

describe('guessSpotType', () => {
  it.each([
    ['Heritage Square Antique Mall', 'antique-mall'],
    ['Rusty Barn Antiques', 'antique-shop'],
    ['The Olde Marketplace', 'antique-shop'],
    ['Lakewood Flea Market', 'flea-market'],
    ['Goodwill', 'thrift'],
    ['Joe’s Pizza', undefined],
  ])('%s -> %s', (name, expected) => {
    expect(guessSpotType(name)).toBe(expected);
  });
});
