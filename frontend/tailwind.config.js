/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Dynamic semantic tokens backed by CSS RGB variables (light = WhatsApp Web, dark = blue/lavender)
        theme: {
          canvas: 'rgb(var(--c-canvas) / <alpha-value>)',
          surface: 'rgb(var(--c-surface) / <alpha-value>)',
          header: 'rgb(var(--c-header) / <alpha-value>)',
          input: 'rgb(var(--c-input) / <alpha-value>)',
          hover: 'rgb(var(--c-hover) / <alpha-value>)',
          border: 'rgb(var(--c-border) / <alpha-value>)',
          borderStrong: 'rgb(var(--c-border-strong) / <alpha-value>)',
          text: 'rgb(var(--c-text) / <alpha-value>)',
          muted: 'rgb(var(--c-muted) / <alpha-value>)',
          primary: 'rgb(var(--c-primary) / <alpha-value>)',
          primaryHover: 'rgb(var(--c-primary-hover) / <alpha-value>)',
          accent: 'rgb(var(--c-accent) / <alpha-value>)',
          secondary: 'rgb(var(--c-secondary) / <alpha-value>)',
          bubbleOut: 'rgb(var(--c-bubble-out) / <alpha-value>)',
          bubbleOutText: 'rgb(var(--c-bubble-out-text) / <alpha-value>)',
          bubbleOutMeta: 'rgb(var(--c-bubble-out-meta) / <alpha-value>)',
          bubbleIn: 'rgb(var(--c-bubble-in) / <alpha-value>)',
          tickRead: 'rgb(var(--c-tick-read) / <alpha-value>)',
          danger: 'rgb(var(--c-danger) / <alpha-value>)',
        },
        wa: {
          green: 'rgb(var(--c-primary) / <alpha-value>)',
          greenDark: 'rgb(var(--c-primary-hover) / <alpha-value>)',
          greenLight: 'rgb(var(--c-bubble-out) / <alpha-value>)',
          panel: 'rgb(var(--c-header) / <alpha-value>)',
          chatBg: 'rgb(var(--c-canvas) / <alpha-value>)',
          border: 'rgb(var(--c-border) / <alpha-value>)',
          text: 'rgb(var(--c-text) / <alpha-value>)',
          muted: 'rgb(var(--c-muted) / <alpha-value>)',
          blue: 'rgb(var(--c-tick-read) / <alpha-value>)',
          danger: 'rgb(var(--c-danger) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
