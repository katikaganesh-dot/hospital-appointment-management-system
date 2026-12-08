/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
      },
      colors: {
        med: {
          primary: "#0d6efd",
          dark: "#0a4eb5",
          light: "#e9f3ff",
          soft: "#f5f9ff",
          navy: "#0f2942",
          muted: "#5a6b82",
          border: "#dce8f7",
        },
      },
    },
  },
  plugins: [],
};
