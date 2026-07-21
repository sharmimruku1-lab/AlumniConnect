import type { Config } from 'tailwindcss';

/**
 * Design tokens lifted verbatim from AlumniConnect Prototype.dc.html.
 * Every value here appears as a literal in the prototype markup — do not
 * "improve" them without a corresponding design change.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // surfaces
        canvas: '#F0F2F5',
        surface: '#FFFFFF',
        subtle: '#F7F8FA',
        line: '#E4E6EB',
        scroll: '#D4D7DC',
        // text
        ink: '#1C1E21',
        muted: '#65676B',
        faint: '#8A8D91',
        // brand
        primary: '#2563EB',
        'primary-dark': '#1D4ED8',
        'primary-deep': '#1E40AF',
        'primary-light': '#3B82F6',
        'primary-tint': '#EAF1FF',
        // timeline dots
        'timeline-1': '#93B4F0',
        'timeline-2': '#C7D6EF',
        // accent
        accent: '#F97316',
        'accent-tint': '#FFF1E8',
        // status
        success: '#16A34A',
        'success-tint': '#EAF7EE',
        'success-line': '#BEE8CC',
        danger: '#DC2626',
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
        auth: '0 24px 60px rgba(20,30,60,0.28)',
      },
      maxWidth: {
        shell: '1400px',
        auth: '960px',
      },
    },
  },
  plugins: [],
} satisfies Config;
