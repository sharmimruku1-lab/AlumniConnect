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
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(135deg,#2563EB_0%,#1D4ED8_55%,#F97316_140%)] p-6">
      <div className="flex min-h-[560px] w-full max-w-auth overflow-hidden rounded-[20px] bg-surface shadow-auth">
        <aside className="hidden flex-1 flex-col justify-between bg-[radial-gradient(circle_at_30%_20%,#3B82F6,#1E40AF_70%)] px-10 py-12 text-white app:flex">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-[38px] w-[38px] items-center justify-center rounded-[10px] bg-white font-display text-lg font-extrabold text-primary-dark">
                {universityName.charAt(0)}
              </div>
              <p className="font-display text-[17px] font-bold">{universityName}</p>
            </div>

            <h1 className="mt-14 font-display text-[34px] font-extrabold leading-[1.25]">
              Stay connected,
              <br />
              long after graduation.
            </h1>

            <p className="mt-4 max-w-[340px] font-sans text-[15px] leading-relaxed text-white/85">
              Find classmates, share career wins, join your batch community, and give back — all in
              one place.
            </p>
          </div>

          {meta && meta.alumniCount > 0 && (
          <div className="flex items-center gap-3">
            <div className="flex">
              {meta.faces.map((src) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  width={36}
                  height={36}
                  className="-mr-2.5 h-9 w-9 rounded-full border-2 border-white/70 object-cover"
                />
              ))}
            </div>
            <p className="font-sans text-[13px] font-semibold text-white/90">
              {meta.alumniCount.toLocaleString()} {meta.alumniCount === 1 ? 'alumnus' : 'alumni'} already connected
            </p>
          </div>
          )}
        </aside>

        <div className="flex flex-[1.15] flex-col p-12">{children}</div>
      </div>
    </div>
  );
}
