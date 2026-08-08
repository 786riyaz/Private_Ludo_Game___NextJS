/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Baloo 2'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        panel: "0 12px 30px rgba(0,0,0,0.35)",
      },
      colors: {
        ink: "#0b1220",
      },
      keyframes: {
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-4px)" } },
        popin: { "0%": { transform: "scale(0.6)", opacity: 0 }, "100%": { transform: "scale(1)", opacity: 1 } },
      },
      animation: {
        floaty: "floaty 2.4s ease-in-out infinite",
        popin: "popin 0.25s cubic-bezier(.2,.9,.3,1.3)",
      },
    },
  },
  plugins: [],
};
