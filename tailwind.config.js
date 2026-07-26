/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // PRD §15 Sistema de diseño — paleta dark mode
        'bg-primary': '#0F1115',
        'bg-secondary': '#1A1D24',
        'bg-tertiary': '#252932',
        'text-primary': '#F5F5F7',
        'text-secondary': '#A0A0A8',
        'text-tertiary': '#6B6B73',
        accent: '#0A84FF',
        'accent-hover': '#0066CC',
        success: '#30D158',
        warning: '#FFD60A',
        error: '#FF453A',
        border: '#2C2F38',
      },
      fontFamily: {
        // Inter se carga en _layout.tsx vía expo-font en v0.1+
        sans: ['Inter', 'System'],
      },
      fontSize: {
        // PRD §15 jerarquía
        display: 32,
        title: 24,
        heading: 20,
        body: 16,
        caption: 14,
        overline: 12,
      },
      borderRadius: {
        card: 12,
        button: 8,
        modal: 16,
      },
    },
  },
  plugins: [],
};