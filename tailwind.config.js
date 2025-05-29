/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        'segment16c': ['Segment16C', 'sans-serif'], // Added new font utility
        // 'digital-display': ['Digital-Display', 'sans-serif'], // Commented out or remove old one
      },
      colors: {
        // ... existing code ...
      },
    },
  },
  plugins: [],
}

