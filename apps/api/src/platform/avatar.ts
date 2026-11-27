/** Soft pastel gradients (light → deeper) matching the white-and-soft-blue theme. */
const PALETTE: [string, string][] = [
  ['#7DB4FF', '#3B82F6'], // sky blue
  ['#8FE3D0', '#22B39A'], // mint
  ['#C4B5FD', '#8B5CF6'], // lavender
  ['#FFC9A3', '#F59E6B'], // peach
  ['#FDA4C4', '#EC6A9A'], // rose
  ['#93E1F5', '#22A6C7'], // aqua
  ['#A5B4FC', '#6366F1'], // periwinkle
  ['#B9E59A', '#5DB35E'], // leaf
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]![0]!;
  const last = parts.length > 1 ? parts[parts.length - 1]![0]! : '';
  return (first + last).toUpperCase();
}

/**
 * Placeholder avatar for users who haven't uploaded a picture: a coloured
 * circle with their initials, generated locally as an SVG data URI — no
 * third-party service and never a photo of a real person. The colour is
 * derived from the user id so it stays stable.
 */
export function avatarFor(userId: string, name: string | null | undefined, uploadedUrl?: string | null): string {
  if (uploadedUrl) return uploadedUrl;
  let hash = 0;
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const [from, to] = PALETTE[hash % PALETTE.length]!;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>` +
    `<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="Manrope,Arial,Helvetica,sans-serif" font-size="38" font-weight="700" fill="#fff">${initials(name ?? '').replace(/[<>&]/g, '')}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
