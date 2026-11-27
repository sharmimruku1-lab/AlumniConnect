import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Odometer-style number: each digit is a vertical strip of 0–9 that rolls to
 * its value. On first appearance every digit rolls up from 0; when the value
 * changes (12 → 13 likes) only the digits that changed roll. Separators and
 * suffixes ("1,204", "64%") stay still.
 *
 * Screen readers get the plain value from a visually hidden copy; the moving strips are
 * hidden from them. Under "reduce motion" the global CSS makes the roll
 * instant (index.css), so the right number simply appears.
 */
export function AnimatedNumber({
  value,
  format = (n) => n.toLocaleString(),
  suffix = '',
  className,
}: {
  value: number;
  /** How to print the number, e.g. thousands separators (default) or none. */
  format?: (n: number) => string;
  /** Static text after the number, e.g. "%". */
  suffix?: string;
  className?: string;
}) {
  const text = format(Math.round(value)) + suffix;
  // Start every digit at 0, then flip to the real value on the next frame so the strips roll.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const chars = text.split('');
  const digitCount = chars.filter((c) => c >= '0' && c <= '9').length;
  let digitIndexFromRight = digitCount;

  return (
    <span className={cn('inline-flex items-baseline tabular-nums', className)}>
      <span className="sr-only">{text}</span>
      {chars.map((ch, i) => {
        // Key columns from the right so 9 → 10 adds a new leading digit instead of re-rolling all of them.
        const key = `${chars.length - i}`;
        if (ch < '0' || ch > '9') {
          return (
            <span key={key + ch} aria-hidden>
              {ch}
            </span>
          );
        }
        digitIndexFromRight -= 1;
        const d = ready ? Number(ch) : 0;
        return (
          <span key={key} aria-hidden className="relative inline-block h-[1.15em] overflow-hidden align-[-0.2em] leading-[1.15em]">
            {/* invisible copy keeps the column exactly one digit wide */}
            <span className="invisible">0</span>
            <span
              className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-700 ease-out"
              style={{
                transform: `translateY(-${d * 1.15}em)`,
                // Ripple: the ones column moves first, higher columns follow slightly after.
                transitionDelay: `${digitIndexFromRight * 45}ms`,
              }}
            >
              {DIGITS.map((n) => (
                <span key={n} className="block h-[1.15em] text-center">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** "3 people" / "1 person" with the number ticking. */
export function CountLabel({ value, one, many, className }: { value: number; one: string; many: string; className?: string }) {
  return (
    <span className={className}>
      <AnimatedNumber value={value} /> {value === 1 ? one : many}
    </span>
  );
}
