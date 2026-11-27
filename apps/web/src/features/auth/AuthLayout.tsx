import { AnimatedNumber } from '@/components/AnimatedNumber';
import type { ReactNode } from 'react';
import { usePublicMeta } from '@/lib/publicApi';
import { AuthIllustration } from './AuthIllustration';

/**
 * Split card shared by login / register / verify: brand panel on the left,
 * form on the right. Collapses to form-only below the `app` breakpoint.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { data: meta } = usePublicMeta();
  const universityName = meta?.universityName ?? '';
  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="glass-strong flex min-h-[560px] w-full max-w-auth animate-fade-up overflow-hidden rounded-[28px] p-2 shadow-auth">
        <aside className="relative hidden flex-1 flex-col justify-between overflow-hidden rounded-[22px] bg-[linear-gradient(150deg,#DCEBFF_0%,#BFD7FF_45%,#9CC2FF_100%)] px-10 py-12 text-ink app:flex">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/50 blur-2xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-72 w-72 rounded-full bg-[#7DB4FF]/40 blur-3xl" aria-hidden />
          <div>
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-[40px] w-[40px] items-center justify-center rounded-[13px] bg-primary font-display text-lg font-extrabold text-white">
                {universityName.charAt(0)}
              </div>
              <p className="relative font-display text-[17px] font-extrabold text-ink">{universityName}</p>
            </div>

            <h1 className="relative mt-10 font-display text-[32px] font-extrabold leading-[1.2] tracking-[-0.02em] text-ink">
              Stay connected,
              <br />
              long after graduation.
            </h1>

            <p className="relative mt-4 max-w-[340px] font-sans text-[15px] leading-relaxed text-ink/75">
              Find classmates, share career wins, join your batch community, and give back — all in
              one place.
            </p>
          </div>

          <AuthIllustration className="relative -mx-4 my-4 w-[calc(100%+2rem)]" />

          {meta && meta.alumniCount > 0 && (
          <div className="relative flex items-center gap-3 rounded-2xl border border-white/80 bg-white/55 px-3.5 py-2.5 backdrop-blur">
            <div className="flex">
              {meta.faces.map((src) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  width={36}
                  height={36}
                  className="-mr-2.5 h-9 w-9 rounded-full border-2 border-white object-cover"
                />
              ))}
            </div>
            <p className="font-sans text-[13px] font-semibold text-ink/80">
              <AnimatedNumber value={meta.alumniCount} /> {meta.alumniCount === 1 ? 'alumnus' : 'alumni'} already connected
            </p>
          </div>
          )}
        </aside>

        <div className="flex flex-[1.15] animate-fade-in flex-col px-6 py-8 [animation-delay:120ms] sm:p-12">
          {/* Phones: the brand panel is hidden, so show a smaller illustration above the form. */}
          <div className="-mx-2 mb-2 rounded-[22px] bg-[linear-gradient(150deg,#DCEBFF_0%,#C9DDFF_60%,#AFCDFF_100%)] px-2 pt-2 app:hidden">
            <AuthIllustration className="mx-auto w-full max-w-[340px]" />
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
