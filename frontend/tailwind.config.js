/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        wa: {
          green: '#00a884',
          greenDark: '#008069',
          greenLight: '#d9fdd3',
          teal: '#025144',
          panel: '#f0f2f5',
          chatBg: '#efeae2',
          border: '#e9edef',
          text: '#111b21',
          muted: '#667781',
          blue: '#53bdeb',
          danger: '#ea0038',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
