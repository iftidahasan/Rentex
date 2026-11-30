/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/client/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        /* Brand — deep evergreen, finance-grade */
        brand: {
          50: '#EEF8F3',
          100: '#D7EFE3',
          200: '#AFDFC9',
          300: '#7CC8A9',
          400: '#48AC87',
          500: '#26916E',
          600: '#16785A',
          700: '#126149',
          800: '#11503D',
          900: '#0F4233',
          950: '#07251C',
        },
        /* Primary maps to brand so legacy primary-* classes stay coherent */
        primary: {
          50: '#EEF8F3',
          100: '#D7EFE3',
          200: '#AFDFC9',
          300: '#7CC8A9',
          400: '#48AC87',
          500: '#26916E',
          600: '#16785A',
          700: '#126149',
          800: '#11503D',
          900: '#0F4233',
          950: '#07251C',
        },
        /* Neutral ramp — cool, low-chroma ink */
        ink: {
          50: '#F7F8FA',
          100: '#F1F3F5',
          200: '#E6E9ED',
          300: '#D2D7DE',
          400: '#9AA3AF',
          500: '#6C7684',
          600: '#4D5765',
          700: '#39424E',
          800: '#222A34',
          900: '#141A21',
          950: '#0B1015',
        },
        /* Override gray so every legacy gray-* utility inherits the refined ramp */
        gray: {
          50: '#F7F8FA',
          100: '#F1F3F5',
          200: '#E6E9ED',
          300: '#D2D7DE',
          400: '#9AA3AF',
          500: '#6C7684',
          600: '#4D5765',
          700: '#39424E',
          800: '#222A34',
          900: '#141A21',
          950: '#0B1015',
        },
        bdt: {
          green: '#126149',
          gold: '#B98A2E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      letterSpacing: {
        tightest: '-0.03em',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem',
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(16, 24, 40, 0.04)',
        card: '0 1px 2px rgba(16, 24, 40, 0.04), 0 1px 3px rgba(16, 24, 40, 0.06)',
        pop: '0 16px 40px -12px rgba(16, 24, 40, 0.24), 0 4px 12px -4px rgba(16, 24, 40, 0.08)',
        sidebar: 'inset -1px 0 0 0 rgba(255, 255, 255, 0.04)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'translateY(6px) scale(0.985)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.18s ease-out',
        'scale-in': 'scale-in 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
