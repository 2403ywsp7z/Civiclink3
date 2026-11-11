/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Semantic design tokens (see src/index.css)
        page: 'rgb(var(--c-page) / <alpha-value>)',
        sidebar: 'rgb(var(--c-sidebar) / <alpha-value>)',
        header: 'rgb(var(--c-header) / <alpha-value>)',
        card: {
          DEFAULT: 'rgb(var(--c-card) / <alpha-value>)',
          muted: 'rgb(var(--c-card-muted) / <alpha-value>)',
        },
        field: 'rgb(var(--c-field) / <alpha-value>)',
        line: {
          DEFAULT: 'rgb(var(--c-line) / <alpha-value>)',
          strong: 'rgb(var(--c-line-strong) / <alpha-value>)',
        },
        fg: {
          DEFAULT: 'rgb(var(--c-fg) / <alpha-value>)',
          secondary: 'rgb(var(--c-fg-secondary) / <alpha-value>)',
          muted: 'rgb(var(--c-fg-muted) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'rgb(var(--c-primary) / <alpha-value>)',
          hover: 'rgb(var(--c-primary-hover) / <alpha-value>)',
          fg: 'rgb(var(--c-primary-fg) / <alpha-value>)',
        },
        link: 'rgb(var(--c-link) / <alpha-value>)',
        focus: 'rgb(var(--c-focus) / <alpha-value>)',
        success: 'rgb(var(--c-success) / <alpha-value>)',
        warning: 'rgb(var(--c-warning) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
        info: 'rgb(var(--c-info) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float-slow': 'float 6s ease-in-out infinite',
        'fade-in': 'fade-in 150ms ease-out',
        'slide-in-left': 'slide-in-left 200ms ease-out',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(0)' } },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        }
      },
      boxShadow: {
        // Theme-aware glows (token colours, so they adapt to light/dark).
        'glow-cyan': '0 0 25px -5px rgb(var(--c-primary) / 0.3)',
        'glow-blue': '0 0 25px -5px rgb(var(--c-info) / 0.3)',
        'glow-emerald': '0 0 25px -5px rgb(var(--c-success) / 0.3)',
      }
    },
  },
  plugins: [],
}
