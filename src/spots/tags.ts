export const MAX_TAGS = 30;
export const MAX_TAG_LENGTH = 30;

/** Lowercase, trimmed, single-spaced, without a leading #. */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase().slice(0, MAX_TAG_LENGTH).trim();
}

/** Normalizes, drops empties and duplicates, and caps the count. Keeps the original order. */
export function normalizeTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const t of tags) {
    const tag = normalizeTag(t);
    if (tag && !out.includes(tag)) out.push(tag);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

/** Adds one or more comma-separated tags. */
export function addTags(existing: string[], raw: string): string[] {
  return normalizeTags([...existing, ...raw.split(',')]);
}
