import type { Config } from 'tailwindcss';

const oliveCreamScale = {
  50: '#f5f5d5',
  100: '#eaebd0',
  200: '#c7b793',
  300: '#a3b68a',
  400: '#7f946a',
  500: '#5c724a',
  600: '#495e3c',
  700: '#354a2f',
  800: '#2b3d26',
  900: '#212f1d',
  950: '#172114',
};

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        olive: oliveCreamScale,
        teal: oliveCreamScale,
        emerald: oliveCreamScale,
      },
    },
  },
  plugins: [],
};

export default config;
