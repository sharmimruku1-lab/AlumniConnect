import { useId } from 'react';

/**
 * Decorative illustration for the sign-in pages: a graduate's profile card at
 * the centre of a small network of classmates, with the things the app is for
 * floating around it — a graduation cap, a chat, a job and an event. Pure SVG
 * in the theme's soft blues and pastels (no photos, no external assets).
 */
export function AuthIllustration({ className }: { className?: string }) {
  // Unique ids per instance: the page can render two copies (desktop panel and
  // phone header), and duplicate SVG ids make one copy borrow the other's —
  // possibly hidden — gradients and filters.
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `ai-${name}-${uid}`;
  const ref = (name: string) => `url(#${id(name)})`;
  // SVG groups animate around their own centre; negative delays desync the floats.
  const anim = (delay: number) => ({ transformBox: 'fill-box' as const, transformOrigin: 'center', animationDelay: `${delay}s` });
  return (
    <svg viewBox="0 0 420 300" className={className} role="img" aria-label="Illustration of alumni staying connected" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7DB4FF" />
          <stop offset="1" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={id("mint")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8FE3D0" />
          <stop offset="1" stopColor="#22B39A" />
        </linearGradient>
        <linearGradient id={id("lav")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C4B5FD" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id={id("peach")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFC9A3" />
          <stop offset="1" stopColor="#F59E6B" />
        </linearGradient>
        <linearGradient id={id("rose")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FDA4C4" />
          <stop offset="1" stopColor="#EC6A9A" />
        </linearGradient>
        <linearGradient id={id("cover")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#BFDBFE" />
          <stop offset="1" stopColor="#DBEAFE" />
        </linearGradient>
        <filter id={id("soft")} x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#2563EB" floodOpacity="0.14" />
        </filter>
      </defs>

      {/* backdrop: soft halo and orbit rings */}
      <circle cx="210" cy="150" r="128" fill="#FFFFFF" opacity="0.38" />
      <circle cx="210" cy="150" r="104" fill="none" stroke="#FFFFFF" strokeOpacity="0.75" strokeDasharray="3 7" />
      <circle cx="210" cy="150" r="146" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" />

      {/* network lines from the card to classmates */}
      <g className="animate-dash" stroke="#3B82F6" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 5" fill="none">
        <path d="M150 112 C 112 96, 92 86, 70 78" />
        <path d="M272 120 C 312 108, 332 104, 352 100" />
        <path d="M160 214 C 122 232, 100 238, 82 236" />
        <path d="M262 214 C 300 236, 320 244, 340 240" />
      </g>

      {/* classmates */}
      <g filter={ref("soft")}>
        <circle cx="62" cy="74" r="17" fill={ref("mint")} stroke="#FFFFFF" strokeWidth="3" />
        <circle cx="360" cy="98" r="15" fill={ref("rose")} stroke="#FFFFFF" strokeWidth="3" />
        <circle cx="74" cy="238" r="15" fill={ref("lav")} stroke="#FFFFFF" strokeWidth="3" />
        <circle cx="350" cy="240" r="17" fill={ref("peach")} stroke="#FFFFFF" strokeWidth="3" />
      </g>
      {/* tiny faces: just a head-and-shoulders hint */}
      <g fill="#FFFFFF" opacity="0.9">
        <circle cx="62" cy="70" r="5" /><path d="M53 84 a9 7 0 0 1 18 0 z" />
        <circle cx="360" cy="94" r="4.5" /><path d="M352 107 a8 6.5 0 0 1 16 0 z" />
        <circle cx="74" cy="234" r="4.5" /><path d="M66 247 a8 6.5 0 0 1 16 0 z" />
        <circle cx="350" cy="236" r="5" /><path d="M341 250 a9 7 0 0 1 18 0 z" />
      </g>

      {/* the central profile card */}
      <g filter={ref("soft")}>
        <rect x="140" y="84" width="140" height="150" rx="20" fill="#FFFFFF" />
        <path d="M140 104 a20 20 0 0 1 20 -20 h100 a20 20 0 0 1 20 20 v14 h-140 z" fill={ref("cover")} />
        <circle cx="210" cy="124" r="24" fill={ref("sky")} stroke="#FFFFFF" strokeWidth="4" />
        <circle cx="210" cy="118" r="8" fill="#FFFFFF" opacity="0.95" />
        <path d="M196 140 a14 10 0 0 1 28 0 z" fill="#FFFFFF" opacity="0.95" />
        <rect x="170" y="158" width="80" height="9" rx="4.5" fill="#0F1E3D" opacity="0.85" />
        <rect x="182" y="173" width="56" height="7" rx="3.5" fill="#94A3B8" opacity="0.7" />
        <rect x="160" y="188" width="44" height="12" rx="6" fill="#E3EEFF" />
        <rect x="210" y="188" width="50" height="12" rx="6" fill="#EEF0FF" />
        <rect x="166" y="208" width="88" height="16" rx="8" fill="#3B82F6" />
        <rect x="192" y="214" width="36" height="4" rx="2" fill="#FFFFFF" />
      </g>

      {/* graduation cap, top left */}
      <g className="animate-float-slow" style={anim(-1)}>
      <g transform="translate(108 22) rotate(-12)">
        <path d="M0 22 L34 8 L68 22 L34 36 Z" fill="#1E3A8A" />
        <path d="M14 28 v12 c0 6 40 6 40 0 v-12 l-20 8 z" fill="#2F5FD0" />
        <path d="M34 22 L58 30 v16" stroke="#F5B860" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <circle cx="58" cy="48" r="3.5" fill="#F5B860" />
      </g>
      </g>

      {/* chat bubble, top right */}
      <g className="animate-float" style={anim(-1.2)} filter={ref("soft")}>
        <rect x="282" y="34" width="72" height="44" rx="16" fill="#FFFFFF" />
        <path d="M296 76 l-4 12 l14 -10 z" fill="#FFFFFF" />
        <circle cx="304" cy="56" r="4.5" fill="#3B82F6" />
        <circle cx="318" cy="56" r="4.5" fill="#6AA3FA" />
        <circle cx="332" cy="56" r="4.5" fill="#C9DDFF" />
      </g>

      {/* job card, bottom left */}
      <g className="animate-float" style={anim(-2.6)} filter={ref("soft")}>
        <rect x="40" y="150" width="78" height="54" rx="14" fill="#FFFFFF" />
        <rect x="52" y="164" width="24" height="18" rx="4" fill={ref("sky")} />
        <path d="M58 164 v-4 a3 3 0 0 1 3 -3 h6 a3 3 0 0 1 3 3 v4" stroke="#3B82F6" strokeWidth="2" fill="none" />
        <rect x="82" y="166" width="26" height="6" rx="3" fill="#0F1E3D" opacity="0.75" />
        <rect x="82" y="177" width="18" height="5" rx="2.5" fill="#94A3B8" opacity="0.6" />
        <rect x="52" y="190" width="56" height="6" rx="3" fill="#E3EEFF" />
      </g>

      {/* event card, bottom right */}
      <g className="animate-float" style={anim(-3.8)} filter={ref("soft")}>
        <rect x="302" y="148" width="72" height="62" rx="14" fill="#FFFFFF" />
        <rect x="302" y="148" width="72" height="18" rx="14" fill="#6AA3FA" />
        <rect x="302" y="158" width="72" height="8" fill="#6AA3FA" />
        <rect x="318" y="174" width="40" height="14" rx="5" fill="#E3EEFF" />
        <rect x="324" y="179" width="28" height="4" rx="2" fill="#3B82F6" />
        <rect x="318" y="194" width="40" height="5" rx="2.5" fill="#94A3B8" opacity="0.55" />
      </g>

      {/* sparkles */}
      <g fill="#FFFFFF">
        <path className="animate-twinkle" style={anim(0)} d="M250 40 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z" />
        <path className="animate-twinkle" style={anim(-0.9)} d="M30 120 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" opacity="0.85" />
        <path className="animate-twinkle" style={anim(-1.8)} d="M392 170 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z" opacity="0.85" />
      </g>
      <g fill="#F5B860">
        <circle cx="270" cy="262" r="3" />
        <circle cx="150" cy="58" r="2.5" />
      </g>
    </svg>
  );
}
