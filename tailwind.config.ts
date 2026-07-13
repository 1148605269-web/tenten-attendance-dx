import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "./types/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          leaf: "#2F855A",
          forest: "#064E3B",
          moss: "#0F766E",
          lime: "#A3E635",
          citrus: "#F59E0B",
          berry: "#E11D48",
          ink: "#172033"
        }
      },
      boxShadow: {
        soft: "0 12px 30px rgba(15, 23, 42, 0.08)",
        panel: "0 18px 45px rgba(15, 23, 42, 0.07)",
        nav: "0 18px 50px rgba(6, 78, 59, 0.24)"
      }
    }
  },
  plugins: []
};

export default config;
