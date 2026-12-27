/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // User palette:
        // #0e6ddd (electric blue), #e4acfb (lavender), #04111e (midnight navy),
        // #8c648c (plum mauve), #c1a4d1 (lilac), #3a3f50 (slate charcoal)
        brand: {
          blue: '#0e6ddd',
          blueHover: '#0b5cbd',
          lavender: '#e4acfb',
          navy: '#04111e',
          surface: '#0b1929',
          surfaceAlt: '#112236',
          mauve: '#8c648c',
          lilac: '#c1a4d1',
          slate: '#3a3f50',
        },
        wa: {
          green: '#0e6ddd',
          greenDark: '#0b5cbd',
          greenLight: '#0e6ddd',
          teal: '#04111e',
          panel: '#091522',
          chatBg: '#04111e',
          border: '#252d3e',
          text: '#f1f5f9',
          muted: '#c1a4d1',
          blue: '#e4acfb',
          danger: '#f43f5e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
