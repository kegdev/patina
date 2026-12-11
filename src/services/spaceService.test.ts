import { describe, expect, it } from 'vitest';
import {
  MAX_MEMBERS,
  addMember,
  isValidEmail,
  normalizeEmail,
  removeMember,
  validateSpaceName,
} from './spaceService';

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  Sam@Example.COM ')).toBe('sam@example.com');
  });
});

describe('isValidEmail', () => {
  it.each(['a@b.co', 'kevin@keg.dev'])('accepts %s', (e) => expect(isValidEmail(e)).toBe(true));
  it.each(['', 'nope', 'a@b', 'a b@c.com'])('rejects %s', (e) => expect(isValidEmail(e)).toBe(false));
});

describe('validateSpaceName', () => {
  it('trims a valid name', () => {
    expect(validateSpaceName('  Our finds ')).toEqual({ ok: true, value: 'Our finds' });
  });
  it('rejects empty and over-long names', () => {
    expect(validateSpaceName('   ').ok).toBe(false);
    expect(validateSpaceName('x'.repeat(81)).ok).toBe(false);
  });
});

describe('addMember', () => {
  it('adds a normalized email', () => {
    expect(addMember(['kevin@keg.dev'], ' Sam@Example.com')).toEqual({
      ok: true,
      value: ['kevin@keg.dev', 'sam@example.com'],
    });
  });
  it('rejects duplicates regardless of case', () => {
    expect(addMember(['sam@example.com'], 'SAM@example.com').ok).toBe(false);
  });
  it('rejects invalid emails', () => {
    expect(addMember([], 'sam').ok).toBe(false);
  });
  it('enforces the member cap', () => {
    const full = Array.from({ length: MAX_MEMBERS }, (_, i) => `u${i}@x.com`);
    expect(addMember(full, 'new@x.com').ok).toBe(false);
  });
});

describe('removeMember', () => {
  it('removes a member', () => {
    expect(removeMember(['kevin@keg.dev', 'sam@x.com'], 'Sam@x.com', 'kevin@keg.dev')).toEqual({
      ok: true,
      value: ['kevin@keg.dev'],
    });
  });
  it('refuses to remove the owner', () => {
    expect(removeMember(['kevin@keg.dev'], 'kevin@keg.dev', 'Kevin@keg.dev').ok).toBe(false);
  });
});
