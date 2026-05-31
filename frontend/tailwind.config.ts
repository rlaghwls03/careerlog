import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#17201a",
        paper: "#f7f8f6",
        line: "#dfe6df",
      },
    },
  },
  plugins: [],
};

export default config;

