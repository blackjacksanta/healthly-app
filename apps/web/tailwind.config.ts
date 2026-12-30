import type { Config } from 'tailwindcss';

const nordicSageScale = {
  50: '#F6F8F6',
  100: '#EEF2EF',
  200: '#DFE6E1',
  300: '#B5CCC0',
  400: '#6B9B84',
  500: '#467B64',
  600: '#356651',
  700: '#2D5A47',
  800: '#234738',
  900: '#1B362B',
  950: '#13261E',
};

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        sage: nordicSageScale,
        teal: nordicSageScale,
        emerald: nordicSageScale,
      },
    },
  },
  plugins: [],
};

export default config;
