import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#2563EB",
          700: "#1D4ED8"
        },
        accent: {
          DEFAULT: "#059669",
          700: "#047857"
        },
        site: "#F8FAFC"
      },
      boxShadow: {
        soft: "0 18px 45px -24px rgba(37, 99, 235, 0.38)",
        card: "0 24px 70px -38px rgba(15, 23, 42, 0.22)"
      }
    }
  },
  plugins: []
};

export default config;
