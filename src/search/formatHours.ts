const DAY_ABBR: Record<string, string> = {
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
  Sunday: 'Sun',
};

/**
 * Compacts Google's weekday descriptions ("Monday: 10:00AM – 5:00PM", ...) into one line,
 * grouping consecutive days with the same hours: "Mon–Sat 10:00AM – 5:00PM; Sun Closed".
 */
export function formatHours(weekdayDescriptions: string[] | undefined, maxLength = 300): string {
  if (!weekdayDescriptions?.length) return '';
  const days = weekdayDescriptions
    .map((line) => {
      const i = line.indexOf(':');
      if (i < 0) return null;
      const day = line.slice(0, i).trim();
      return { day: DAY_ABBR[day] ?? day, hours: line.slice(i + 1).trim().replace(/\s+/g, ' ') };
    })
    .filter((d): d is { day: string; hours: string } => d !== null && d.hours !== '');

  const groups: { first: string; last: string; hours: string }[] = [];
  for (const d of days) {
    const prev = groups[groups.length - 1];
    if (prev && prev.hours === d.hours) prev.last = d.day;
    else groups.push({ first: d.day, last: d.day, hours: d.hours });
  }
  const text = groups
    .map((g) => `${g.first === g.last ? g.first : `${g.first}–${g.last}`} ${g.hours}`)
    .join('; ');
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}
