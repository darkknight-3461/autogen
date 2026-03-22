/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'k-bg':       '#000000',
        'k-card':     '#0a0a0a',
        'k-card2':    '#111111',
        'k-border':   '#222222',
        'k-border2':  '#333333',
        'k-text':     '#ffffff',
        'k-muted':    '#888888',
        'k-red':      '#DB0011',
        'k-red-dim':  '#99000c',
        'k-red-glow': 'rgba(219, 0, 17, 0.15)',
        'k-white':    '#ffffff',
        'k-success':  '#00ff88',
        'k-warning':  '#ffaa00',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'fade-in': 'fadeIn 0.4s ease-out forwards',
        'slide-up': 'slideUp 0.4s ease-out forwards',
        'blink': 'blink 1s step-end infinite',
        'spin-slow': 'spin 8s linear infinite',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(219,0,17,0.2), 0 0 10px rgba(219,0,17,0.1)' },
          '100%': { boxShadow: '0 0 15px rgba(219,0,17,0.5), 0 0 30px rgba(219,0,17,0.2)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        blink: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
      },
      backgroundImage: {
        'radial-glow': 'radial-gradient(ellipse 60% 40% at 50% 50%, rgba(219,0,17,0.07) 0%, transparent 70%)',
        'hero-grid': 'linear-gradient(rgba(219,0,17,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(219,0,17,0.03) 1px, transparent 1px)',
      },
      backgroundSize: {
        'grid': '60px 60px',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}
