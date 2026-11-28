import { forwardRef, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import type { Icon as TablerIcon } from '@tabler/icons-react';
import { cn } from '@/lib/cn';
import { AnimatedNumber } from '@/components/AnimatedNumber';

/*
 * The shared UI kit for the "white, glass and soft blue" theme
 * (docs/design/redesign-glass.html). Component APIs are unchanged from the
 * original kit, so every screen picks up the new look without edits.
 */

/* ------------------------------------------------------------------ Card */

/**
 * Translucent white card. `strong` is the more opaque, lifted variant for
 * detail panes and dialogs; `interactive` adds a gentle hover lift.
 */
export function Card({ className, children, strong = false, interactive = false }: { className?: string; children: ReactNode; strong?: boolean; interactive?: boolean }) {
  return <div className={cn('rounded-[18px]', strong ? 'glass-strong' : 'glass-card', interactive && 'lift', className)}>{children}</div>;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-[15px] font-extrabold tracking-[-0.01em] text-ink">{children}</h2>;
}

/* ---------------------------------------------------------------- Button */

type ButtonVariant = 'primary' | 'secondary' | 'tint' | 'success' | 'danger' | 'ghost';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'btn-primary border-none',
  secondary: 'border border-sky bg-white text-primary-deep hover:border-primary-light hover:bg-primary-tint/50',
  tint: 'border-none bg-primary-tint text-primary-deep hover:bg-sky/60',
  success: 'btn-success border-none',
  danger: 'border border-[#FECDD8] bg-white text-danger hover:bg-danger-tint',
  ghost: 'border-none bg-transparent text-muted hover:bg-white/70 hover:text-ink',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({ variant = 'primary', className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2 font-display text-[13px] font-bold',
        'transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97]',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        buttonVariants[variant],
        className,
      )}
    />
  );
}

/** Full-width primary action used on the auth screens. */
export function SubmitButton({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        'btn-primary cursor-pointer rounded-[14px] border-none px-4 py-[13px]',
        'font-display text-[15px] font-bold transition-[background-color,transform] duration-150 ease-out active:scale-[0.99]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    />
  );
}

/* ----------------------------------------------------------------- Input */

const fieldBase =
  'rounded-[14px] border border-line bg-white/80 px-[14px] py-3 font-sans text-sm font-medium text-ink transition placeholder:text-faint ' +
  'hover:border-sky focus:border-primary-light focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary/10';

/** Fields are full width unless the caller gives a width (w-auto, w-48…) — `cn` doesn't merge classes, so pick one. */
const fieldWidth = (className?: string) => (className && /(^|\s)(w-|flex-1)/.test(className) ? '' : 'w-full');

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} {...props} className={cn(fieldBase, fieldWidth(className), className)} />;
});

/** Password field with a Show/Hide toggle so people can check what they typed. */
export function PasswordInput({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={cn(fieldBase, fieldWidth(className), 'pr-[68px]', className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg border-none bg-transparent px-2 py-1 font-display text-xs font-bold text-primary-dark hover:bg-primary-tint"
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(fieldBase, fieldWidth(className), 'cursor-pointer', className)} />;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} {...props} className={cn(fieldBase, fieldWidth(className), 'resize-none', className)} />;
});

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-sans text-xs font-semibold text-muted">{label}</span>
      {children}
    </label>
  );
}

/* ---------------------------------------------------------------- Avatar */

export function Avatar({
  src,
  alt,
  size = 40,
  className,
}: {
  src: string;
  /** Empty string marks the image as decorative beside an adjacent name. */
  alt: string;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      style={{ width: size, height: size }}
      className={cn('shrink-0 rounded-full object-cover ring-2 ring-white', className)}
    />
  );
}

/* ----------------------------------------------------------------- Chips */

type ChipTone = 'blue' | 'violet' | 'green' | 'amber' | 'red' | 'gray';

const chipTones: Record<ChipTone, string> = {
  blue: 'bg-primary-tint text-primary-deep',
  violet: 'bg-[#EEF0FF] text-[#4F46E5]',
  green: 'bg-success-tint text-[#047857]',
  amber: 'bg-warn-tint text-warn',
  red: 'bg-danger-tint text-danger',
  gray: 'bg-[#EEF2F8] text-muted',
};

export function Chip({ tone = 'blue', icon: Icon, children, className }: { tone?: ChipTone; icon?: TablerIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-[3px] font-sans text-[11.5px] font-semibold', chipTones[tone], className)}>
      {Icon && <Icon size={13} stroke={2} aria-hidden />}
      {children}
    </span>
  );
}

/* --------------------------------------------------------------- Tab bar */

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: TablerIcon;
  /** Small count shown after the label. */
  count?: number;
}

/**
 * Segmented control used by the feed, profile, network and admin screens.
 * Rendered as a real tablist so screen readers announce it properly.
 */
export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
  variant = 'card',
  label,
}: {
  tabs: TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
  /** 'card' is the boxed glass control with a sliding pill; 'plain' is the bare row. */
  variant?: 'card' | 'plain';
  label: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  // Measure the active tab so a single white pill can glide between tabs.
  useLayoutEffect(() => {
    if (variant !== 'card') return;
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const el = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [active, variant, tabs.length]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      className={cn('relative flex gap-1 overflow-x-auto', variant === 'card' && 'rounded-2xl border border-white/80 bg-white/55 p-1')}
    >
      {variant === 'card' && pill && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-1 top-1 rounded-xl bg-white shadow-[0_4px_12px_-6px_rgba(37,99,235,0.35)] transition-[left,width] duration-300 ease-out"
          style={{ left: pill.left, width: pill.width }}
        />
      )}
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative z-[1] inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-none bg-transparent font-display text-[13px] font-bold transition-colors duration-200',
              variant === 'card' ? 'flex-1 px-4 py-2' : 'px-4 py-2',
              isActive ? 'text-primary-deep' : 'text-muted hover:text-ink',
              // Before the first measurement, show the active tab as a pill directly.
              variant === 'card' && isActive && !pill && 'bg-white',
            )}
          >
            {Icon && <Icon size={16} stroke={1.8} aria-hidden />}
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn('rounded-full px-1.5 text-[11px] transition-colors', isActive ? 'bg-primary-tint text-primary-deep' : 'bg-[#EEF2F8] text-muted')}>
                <AnimatedNumber value={tab.count} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ Empty state */

export function EmptyState({ children, icon: Icon }: { children: ReactNode; icon?: TablerIcon }) {
  return (
    <div className="flex animate-fade-in flex-col items-center gap-3 px-6 py-10 text-center">
      {Icon && (
        <span className="sky-tile flex h-12 w-12 animate-float items-center justify-center rounded-2xl">
          <Icon size={24} stroke={1.6} aria-hidden />
        </span>
      )}
      <p className="font-sans text-[13.5px] font-medium text-muted">{children}</p>
    </div>
  );
}

/* --------------------------------------------------------- Page heading */

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-[24px] font-extrabold tracking-[-0.02em] text-ink">{title}</h1>
        {subtitle && <p className="mt-0.5 font-sans text-[13.5px] font-medium text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

/* ------------------------------------------------------------- Skeletons */

/** Shimmering placeholders shown while a list loads, shaped like what's coming. */
export function SkeletonList({ variant = 'row', count = 3 }: { variant?: 'post' | 'card' | 'row'; count?: number }) {
  const items = Array.from({ length: count });
  if (variant === 'card') {
    return (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5" aria-busy="true" aria-label="Loading">
        {items.map((_, i) => (
          <div key={i} className="glass-card flex flex-col items-center gap-2.5 rounded-[18px] p-[18px]">
            <div className="skeleton h-16 w-16 rounded-full" />
            <div className="skeleton h-3.5 w-32" />
            <div className="skeleton h-3 w-40" />
            <div className="skeleton mt-2 h-9 w-full rounded-xl" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3.5" aria-busy="true" aria-label="Loading">
      {items.map((_, i) => (
        <div key={i} className="glass-card rounded-[18px] p-[18px]">
          <div className="flex items-center gap-3">
            <div className="skeleton h-11 w-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="skeleton h-3.5 w-40" />
              <div className="skeleton h-3 w-24" />
            </div>
          </div>
          {variant === 'post' && (
            <div className="mt-4 flex flex-col gap-2">
              <div className="skeleton h-3.5 w-full" />
              <div className="skeleton h-3.5 w-11/12" />
              <div className="skeleton h-3.5 w-2/3" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
