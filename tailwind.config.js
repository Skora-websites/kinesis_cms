/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F2F2F4',
        ink: '#14141A',
        muted: '#6E6E73',
        line: 'rgba(15,15,20,0.06)',
      },
      fontFamily: {
        sans: ['Inter', 'Geist', 'system-ui', 'sans-serif'],
        dot: ['Doto', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,16,20,0.04), 0 18px 44px -24px rgba(16,16,20,0.18)',
        rail: '0 1px 2px rgba(16,16,20,0.10), 0 8px 20px -10px rgba(16,16,20,0.28)',
      },
      maxWidth: {
        content: '1360px',
      },
    },
  },
  plugins: [],
}
