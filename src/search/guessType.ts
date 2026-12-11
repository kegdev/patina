import type { SpotType } from '../services/spotService';

/** Guesses a spot type from a place name. Returns undefined when unsure. */
export function guessSpotType(name: string): SpotType | undefined {
  if (/\bantique (mall|market|center|centre)s?\b/i.test(name)) return 'antique-mall';
  if (/\bflea market\b/i.test(name)) return 'flea-market';
  if (/\b(thrift|goodwill|salvation army|second ?hand|consignment)\b/i.test(name)) return 'thrift';
  if (/\bestate sale\b/i.test(name)) return 'estate-sale';
  if (/\b(antique|antiques|olde?|vintage)\b/i.test(name)) return 'antique-shop';
  return undefined;
}
