/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F4F6FA',
        navy: {
          DEFAULT: '#25334A',
          deep: '#1B1A43',
          sidebar: '#1E1D46',
          muted: '#5D6B82',
        },
        brand: {
          DEFAULT: '#6554C0',
          hover: '#5343AD',
          light: '#F0EEFC',
          blue: '#3B82F6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(37, 51, 74, 0.06), 0 1px 2px rgba(37, 51, 74, 0.04)',
        elevated: '0 10px 25px -5px rgba(37, 51, 74, 0.08), 0 4px 10px -4px rgba(37, 51, 74, 0.04)',
      },
    },
  },
  plugins: [],
};
