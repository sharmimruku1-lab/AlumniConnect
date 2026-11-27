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
        button: '0 6px 16px -6px rgba(37,99,235,0.55), inset 0 1px 0 rgba(255,255,255,0.35)',
      },
      maxWidth: {
        shell: '1400px',
        auth: '960px',
      },
    },
  },
  plugins: [],
} satisfies Config;
