/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        civic: {
          blue: '#164e78',
          'blue-dark': '#103b5b',
          teal: '#087f8c',
          'teal-dark': '#06636d',
          canvas: '#f7f8f6',
          surface: '#ffffff',
          ink: '#172b3a',
          muted: '#526575',
          line: '#d8e0e5'
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        xl: '0.75rem'
      },
      spacing: {
        18: '4.5rem'
      }
    }
  },
  plugins: []
};
