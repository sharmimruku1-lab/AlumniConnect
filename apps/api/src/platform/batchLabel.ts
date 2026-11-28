/** 1 → "1st", 2 → "2nd", 11 → "11th", 51 → "51st", 63 → "63rd". */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

/** How a batch is shown everywhere: "51st batch". Mirrored in apps/web/src/lib/batch.ts. */
export function batchLabel(number: number): string {
  return `${ordinal(number)} batch`;
}
