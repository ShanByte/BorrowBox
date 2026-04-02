import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#0F2A47",
          700: "#0B2138"
        },
        accent: {
          DEFAULT: "#00C897",
          700: "#00A87D"
        },
        gold: {
          DEFAULT: "#F5A623",
          700: "#D68D17"
        },
        surface: "#F7F9FC",
        site: "#F7F9FC",
        ink: "#0D1B2A",
        muted: "#6B7A90",
        danger: "#E53E3E",
        success: "#38A169"
      },
      boxShadow: {
        soft: "0 18px 45px -24px rgba(15, 42, 71, 0.28)",
        card: "0 4px 24px rgba(0, 0, 0, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04)",
        "card-hover": "0 12px 40px rgba(0, 0, 0, 0.14)",
        "nav-glass": "0 12px 32px rgba(15, 42, 71, 0.10)"
      },
      borderRadius: {
        card: "20px"
      },
      transitionTimingFunction: {
        product: "cubic-bezier(0.4, 0, 0.2, 1)"
      }
    }
  },
  plugins: []
};

export default config;
