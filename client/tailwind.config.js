/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Rubik', 'Nunito', 'system-ui', 'sans-serif'],
        sans: ['Nunito', 'system-ui', 'sans-serif']
      },
      animation: {
        'float-slow': 'floatSlow 6s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2.4s ease-in-out infinite',
        'cake-launch': 'cakeLaunch 1.15s cubic-bezier(0.22, 1.35, 0.36, 1) forwards',
        'cake-wobble': 'cakeWobble 2.6s ease-in-out infinite 1.15s',
        'banner-pop': 'bannerPop 0.75s cubic-bezier(0.18, 1.32, 0.38, 1) forwards',
        'shimmer': 'shimmer 2.8s linear infinite',
        'podium-rise': 'podiumRise 0.85s cubic-bezier(0.22, 1.15, 0.36, 1) forwards',
        'dessert-float': 'dessertFloat 5.5s ease-in-out infinite'
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) scale(1)' },
          '50%': { transform: 'translateY(-14px) scale(1.03)' }
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.65', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.08)' }
        },
        cakeLaunch: {
          '0%': { transform: 'translateY(280px) scale(0.25) rotate(-18deg)', opacity: '0' },
          '55%': { transform: 'translateY(-28px) scale(1.12) rotate(6deg)', opacity: '1' },
          '78%': { transform: 'translateY(10px) scale(0.95) rotate(-3deg)', opacity: '1' },
          '100%': { transform: 'translateY(0px) scale(1) rotate(0deg)', opacity: '1' }
        },
        cakeWobble: {
          '0%, 100%': { transform: 'translateY(0px) rotate(-1.5deg)' },
          '50%': { transform: 'translateY(-10px) rotate(1.5deg)' }
        },
        bannerPop: {
          '0%': { transform: 'scale(0.6) translateY(-30px)', opacity: '0' },
          '70%': { transform: 'scale(1.06) translateY(4px)', opacity: '1' },
          '100%': { transform: 'scale(1) translateY(0px)', opacity: '1' }
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' }
        },
        podiumRise: {
          '0%': { transform: 'translateY(80px) scaleY(0.5)', opacity: '0' },
          '100%': { transform: 'translateY(0) scaleY(1)', opacity: '1' }
        },
        dessertFloat: {
          '0%': { transform: 'translateY(100vh) rotate(0deg)', opacity: '0' },
          '12%': { opacity: '1' },
          '85%': { opacity: '1' },
          '100%': { transform: 'translateY(-20vh) rotate(360deg)', opacity: '0' }
        }
      }
    }
  },
  plugins: []
};
