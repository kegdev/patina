import { describe, expect, it } from 'vitest';
import { encodeUnder, fitWithin } from './compress';

describe('fitWithin', () => {
  it('scales the long edge down and keeps the aspect ratio', () => {
    expect(fitWithin(4032, 3024, 1280)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3024, 4032, 1280)).toEqual({ width: 960, height: 1280 });
  });

  it('never enlarges a small photo', () => {
    expect(fitWithin(800, 600, 1280)).toEqual({ width: 800, height: 600 });
  });
});

describe('encodeUnder', () => {
  // A fake encoder whose output size depends on pixels and quality.
  const fake = (w: number, h: number, q: number) => 'x'.repeat(Math.round(w * h * q * 0.5));

  it('stops at the first quality that fits, at full size', () => {
    const calls: number[] = [];
    // 1000 x 500 x 0.82 x 0.5 = 205,000 chars (too big); at 0.72 it is 180,000 (fits).
    const r = encodeUnder(1000, 500, (w, h, q) => (calls.push(q), fake(w, h, q)), 200_000);
    expect(r.width).toBe(1000);
    expect(r.dataUrl.length).toBeLessThanOrEqual(200_000);
    expect(calls).toEqual([0.82, 0.72]);
  });

  it('shrinks the image when quality alone is not enough', () => {
    const r = encodeUnder(1280, 960, fake, 150_000);
    expect(r.width).toBeLessThan(1280);
    expect(r.width / r.height).toBeCloseTo(1280 / 960, 1);
    expect(r.dataUrl.length).toBeLessThanOrEqual(150_000);
  });

  it('gives up with a clear error', () => {
    expect(() => encodeUnder(1280, 960, () => 'x'.repeat(1_000_000), 1000)).toThrow(/small enough/);
  });
});
