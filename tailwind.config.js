/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7f2',
          100: '#d7ecdf',
          200: '#b0d9c3',
          300: '#7fbea0',
          400: '#4d9d7b',
          500: '#2c8060',
          600: '#1d674c',
          700: '#18523e',
          800: '#144233',
          900: '#0f362b',
        },
        ink: '#1c2b27',
        paper: '#f7f8f6',
      },
      fontFamily: {
        sans: ['"Source Sans 3"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
