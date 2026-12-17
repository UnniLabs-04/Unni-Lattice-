/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Semantic tokens driven by CSS variables so dark/light share classes.
        canvas: 'rgb(var(--l-canvas) / <alpha-value>)',
        surface: 'rgb(var(--l-surface) / <alpha-value>)',
        raised: 'rgb(var(--l-raised) / <alpha-value>)',
        overlay: 'rgb(var(--l-overlay) / <alpha-value>)',
        line: 'rgb(var(--l-line) / <alpha-value>)',
        'line-strong': 'rgb(var(--l-line-strong) / <alpha-value>)',
        ink: 'rgb(var(--l-ink) / <alpha-value>)',
        muted: 'rgb(var(--l-muted) / <alpha-value>)',
        faint: 'rgb(var(--l-faint) / <alpha-value>)',
        accent: 'rgb(var(--l-accent) / <alpha-value>)',
        'accent-soft': 'rgb(var(--l-accent-soft) / <alpha-value>)',
        info: 'rgb(var(--l-info) / <alpha-value>)',
        danger: 'rgb(var(--l-danger) / <alpha-value>)',
        success: 'rgb(var(--l-success) / <alpha-value>)',
        warn: 'rgb(var(--l-warn) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.04em' }],
      },
      boxShadow: {
        panel: '0 1px 0 rgb(var(--l-line) / 1)',
        float: '0 18px 48px -12px rgb(0 0 0 / 0.45), 0 2px 8px -2px rgb(0 0 0 / 0.3)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'pop-in': {
          from: { opacity: '0', transform: 'translateY(-4px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        shimmer: {
          from: { backgroundPosition: '200% 0' },
          to: { backgroundPosition: '-200% 0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 140ms ease-out',
        'rise-in': 'rise-in 180ms ease-out',
        'pop-in': 'pop-in 120ms ease-out',
      },
      transitionDuration: {
        250: '250ms',
      },
    },
  },
  plugins: [],
};
