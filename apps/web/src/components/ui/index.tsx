import { useState, type ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ Card */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('rounded-[14px] border border-line bg-surface', className)}>{children}</div>
  );
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="font-display text-[15px] font-bold text-ink">{children}</h2>;
}

/* ---------------------------------------------------------------- Button */

type ButtonVariant = 'primary' | 'secondary' | 'tint' | 'success' | 'danger';

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white border-none hover:bg-primary-dark',
  secondary: 'bg-surface text-ink border-[1.5px] border-line hover:bg-canvas',
  tint: 'bg-primary-tint text-primary border-none hover:brightness-95',
  success: 'bg-success text-white border-none hover:brightness-95',
  danger: 'bg-danger text-white border-none hover:brightness-95',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({ variant = 'primary', className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        'cursor-pointer rounded-lg px-4 py-2 font-display text-[12.5px] font-bold transition',
        'disabled:cursor-not-allowed disabled:opacity-50',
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
        'cursor-pointer rounded-[10px] border-none bg-primary px-4 py-[13px]',
        'font-display text-[15px] font-bold text-white transition hover:bg-primary-dark',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    />
  );
}

/* ----------------------------------------------------------------- Input */

const fieldBase =
  'w-full rounded-[10px] border-[1.5px] border-line bg-surface px-[14px] py-3 font-sans text-sm font-medium text-ink placeholder:text-faint';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(fieldBase, className)} />;
}

/** Password field with a Show/Hide toggle so people can check what they typed. */
export function PasswordInput({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={cn(fieldBase, 'pr-[68px]', className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md border-none bg-transparent px-2 py-1 font-display text-xs font-bold text-primary hover:bg-canvas"
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(fieldBase, className)} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(fieldBase, 'resize-none', className)} />;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-sans text-xs font-semibold text-ink">{label}</span>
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
      className={cn('shrink-0 rounded-full object-cover', className)}
    />
  );
}

/* --------------------------------------------------------------- Tab bar */

export interface TabItem<T extends string> {
  id: T;
  label: string;
}

/**
 * Segmented control used by the feed, profile, and network screens.
 * Rendered as a real tablist so arrow-key navigation and screen readers work.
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
  /** 'card' is the boxed control; 'plain' is the bare row used on the profile. */
  variant?: 'card' | 'plain';
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        'flex gap-1',
        variant === 'card' && 'rounded-[14px] border border-line bg-surface p-1.5',
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'cursor-pointer rounded-[10px] border-none font-display text-[13px] font-bold transition',
              variant === 'card' ? 'flex-1 px-4 py-2.5 text-center' : 'px-4 py-2.5',
              isActive ? 'bg-primary-tint text-primary' : 'bg-transparent text-muted hover:bg-canvas',
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------ Empty state */

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="p-10 text-center font-sans text-[13px] font-semibold text-faint">{children}</p>
  );
}
