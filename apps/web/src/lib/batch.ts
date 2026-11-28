/** 1 → "1st", 2 → "2nd", 11 → "11th", 51 → "51st". Mirrors apps/api/src/platform/batchLabel.ts. */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/** "51st batch" */
export function batchLabel(n: number): string {
  return `${ordinal(n)} batch`;
}
