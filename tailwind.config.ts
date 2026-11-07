import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: "#183B56",
          secondary: "#DCEEF2",
          background: "#F5F8FA",
          accent: "#E6A23C",
          ink: "#172B3A",
          muted: "#607483",
          line: "#DCE5E9",
          surface: "#FFFFFF",
          surfaceSoft: "#F0F5F7",
          success: "#237A5A",
          danger: "#B34B4B",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
