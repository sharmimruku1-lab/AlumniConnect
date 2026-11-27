import type { ReactNode } from 'react';
import { usePublicMeta } from '@/lib/publicApi';

/**
 * Split card shared by login / register / verify: brand panel on the left,
 * form on the right. Collapses to form-only below the `app` breakpoint.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { data: meta } = usePublicMeta();
  const universityName = meta?.universityName ?? '';
  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="glass-strong flex min-h-[560px] w-full max-w-auth overflow-hidden rounded-[28px] p-2 shadow-auth">
        <aside className="relative hidden flex-1 flex-col justify-between overflow-hidden rounded-[22px] bg-[linear-gradient(150deg,#DCEBFF_0%,#BFD7FF_45%,#9CC2FF_100%)] px-10 py-12 text-ink app:flex">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/50 blur-2xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-72 w-72 rounded-full bg-[#7DB4FF]/40 blur-3xl" aria-hidden />
          <div>
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-[40px] w-[40px] items-center justify-center rounded-[13px] bg-gradient-to-br from-[#7DB4FF] to-[#2F74EE] font-display text-lg font-extrabold text-white shadow-button">
                {universityName.charAt(0)}
              </div>
              <p className="relative font-display text-[17px] font-extrabold text-ink">{universityName}</p>
            </div>

            <h1 className="relative mt-14 font-display text-[34px] font-extrabold leading-[1.2] tracking-[-0.02em] text-ink">
              Stay connected,
              <br />
              long after graduation.
            </h1>

            <p className="relative mt-4 max-w-[340px] font-sans text-[15px] leading-relaxed text-ink/75">
              Find classmates, share career wins, join your batch community, and give back — all in
              one place.
            </p>
          </div>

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
              {meta.alumniCount.toLocaleString()} {meta.alumniCount === 1 ? 'alumnus' : 'alumni'} already connected
            </p>
          </div>
          )}
        </aside>

        <div className="flex flex-[1.15] flex-col px-6 py-10 sm:p-12">{children}</div>
      </div>
    </div>
  );
}
