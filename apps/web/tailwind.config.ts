import type { Config } from 'tailwindcss';

/**
 * Design tokens for the "white, glass and soft blue" theme
 * (docs/design/redesign-glass.html). Token NAMES are unchanged from the
 * original prototype so every screen picks up the new palette; only values
 * moved. Glass surfaces themselves are component classes in index.css.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // surfaces
        canvas: '#F4F8FF', // page mist (the backdrop adds soft blue glows on top)
        surface: '#FFFFFF',
        subtle: '#F7FAFF',
        line: '#E2EAF6',
        scroll: '#C9D8EE',
        // text
        ink: '#0F1E3D', // navy ink for headings and body
        muted: '#5B6B86',
        faint: '#94A3B8',
        // brand: soothing blue
        primary: '#3B82F6',
        'primary-dark': '#2563EB',
        'primary-deep': '#1D4ED8',
        'primary-light': '#6AA3FA',
        'primary-tint': '#E8F1FF',
        sky: '#C9DDFF',
        // timeline dots
        'timeline-1': '#6AA3FA',
        'timeline-2': '#C9DDFF',
        // accent (kept as a soft blue-violet so the palette stays white + blue)
        accent: '#6366F1',
        'accent-tint': '#FFE8EE', // used only as the "danger" chip tint
        // status
        success: '#10B981',
        'success-tint': '#E7F8F1',
        'success-line': '#BDEBD8',
        danger: '#E11D48',
        'danger-tint': '#FFE8EE',
        warn: '#B45309',
        'warn-tint': '#FFF4E0',
      },
      fontFamily: {
        // Manrope carries every bold/UI string in the prototype.
        display: ['Manrope', 'sans-serif'],
        // Figtree carries body copy and form controls.
        sans: ['Figtree', 'sans-serif'],
      },
      screens: {
        // Prototype breakpoints, taken from renderVals():
        //   searchBoxDisplay  ww < 680  -> hide search
        //   isNarrow          ww < 860  -> sidebar becomes a horizontal strip
        //   showRightRail     ww >= 1200
        nav: '680px',
        app: '860px',
        rail: '1200px',
      },
      boxShadow: {
        auth: '0 30px 80px -30px rgba(37,99,235,0.35), 0 2px 8px rgba(15,30,61,0.05)',
        glass: '0 10px 30px -12px rgba(37,99,235,0.18), 0 2px 6px rgba(15,30,61,0.04)',
        lift: '0 16px 40px -16px rgba(37,99,235,0.28), 0 2px 8px rgba(15,30,61,0.05)',
      },
      maxWidth: {
        shell: '1400px',
        auth: '960px',
      },
      /*
       * Motion: short (160–420ms), gentle, ease-out. Every animation is switched
       * off for people who ask their device to reduce motion (index.css).
       * End states use `transform: none` so nothing keeps a transform (which
       * would trap position:fixed/sticky descendants).
       */
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-up': { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'none' } },
        'fade-down': { from: { opacity: '0', transform: 'translateY(-8px)' }, to: { opacity: '1', transform: 'none' } },
        'slide-in-right': { from: { opacity: '0', transform: 'translateX(24px)' }, to: { opacity: '1', transform: 'none' } },
        'slide-up': { from: { opacity: '0', transform: 'translateY(100%)' }, to: { opacity: '1', transform: 'none' } },
        'scale-in': { from: { opacity: '0', transform: 'scale(0.96) translateY(-4px)' }, to: { opacity: '1', transform: 'none' } },
        'grow-x': { from: { transform: 'scaleX(0)' }, to: { transform: 'none' } },
        pop: { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.28)' }, '100%': { transform: 'none' } },
        float: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        'float-slow': { '0%, 100%': { transform: 'translateY(0) rotate(0deg)' }, '50%': { transform: 'translateY(-4px) rotate(-2deg)' } },
        shimmer: { from: { backgroundPosition: '-400px 0' }, to: { backgroundPosition: '400px 0' } },
        twinkle: { '0%, 100%': { opacity: '1', transform: 'scale(1)' }, '50%': { opacity: '0.35', transform: 'scale(0.7)' } },
        dash: { to: { strokeDashoffset: '-18' } },
      },
      animation: {
        'fade-in': 'fade-in 220ms ease-out both',
        'fade-up': 'fade-up 380ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-down': 'fade-down 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-right': 'slide-in-right 320ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-up': 'slide-up 420ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'scale-in': 'scale-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'grow-x': 'grow-x 600ms cubic-bezier(0.22, 1, 0.36, 1) both',
        pop: 'pop 360ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        float: 'float 5s ease-in-out infinite',
        'float-slow': 'float-slow 7s ease-in-out infinite',
        shimmer: 'shimmer 1.4s linear infinite',
        twinkle: 'twinkle 2.8s ease-in-out infinite',
        dash: 'dash 1.6s linear infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
