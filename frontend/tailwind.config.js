/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          500: '#14B8A6',
          600: '#0D9488',
          DEFAULT: '#0F766E', // Primary deep forest teal
          hover: '#115E59',   // Darker teal for button hovers
          dark: '#083344',
        },
        sidebar: {
          DEFAULT: '#092C28', // Dark navigation sidebar canvas
          active: '#0F766E',
          hover: '#0D3833',
          text: '#94A3B8',
          'text-active': '#FFFFFF',
        },
        workspace: {
          DEFAULT: '#F8FAFC', // Main app background canvas
          card: '#FFFFFF',
          border: '#E2E8F0',
        },
        status: {
          ready: {
            bg: '#DCFCE7',
            text: '#15803D',
            border: '#86EFAC',
          },
          processing: {
            bg: '#FEF3C7',
            text: '#B45309',
            border: '#FDE68A',
          },
          failed: {
            bg: '#FEE2E2',
            text: '#B91C1C',
            border: '#FCA5A5',
          },
          deactivated: {
            bg: '#F1F5F9',
            text: '#475569',
            border: '#CBD5E1',
          },
          nosource: {
            bg: '#FFEDD5',
            text: '#C2410C',
            border: '#FDBA74',
          },
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

