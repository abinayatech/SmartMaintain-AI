/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        concrete: "#E8EBEE",
        panel: "#F8F9FA",
        line: "#CBD2DA",
        ink: "#16233B",
        steel: "#5B6B82",
        low: "#1E8A6E",
        med: "#D9961A",
        high: "#C23B22",
      },
      fontFamily: {
        display: ['"Barlow Semi Condensed"', "system-ui", "sans-serif"],
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
      },
      borderRadius: { DEFAULT: "4px" },
    },
  },
  plugins: [],
};
