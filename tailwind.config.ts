import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        brandNavy: {
          "50": "#EEF2F9",
          "100": "#D9E2F0",
          "200": "#B3C4DF",
          "300": "#7E97BD",
          "400": "#41619A",
          "500": "#142F63",
          "600": "#1D407B",
          "700": "#12264F",
          DEFAULT: "#142F63",
        },
        brandGold: {
          "50": "#FBF4E0",
          "100": "#F5E7BC",
          "200": "#EDD38A",
          "300": "#E4BE5E",
          "400": "#D9AC48",
          "500": "#BD8F30",
          DEFAULT: "#D9AC48",
        },
        brandSurface: "#F4F6FA",
        brandBorder: "#E5EAF2",
        success: "#16865B",
        warning: "#E9A23B",
        danger: "#DC4C4C",
        ink: "#172B4D",
        mutedSlate: "#64748B",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-heading)", "Georgia", "Cambria", "serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        rk: "0 1px 2px rgba(23, 43, 77, 0.05)",
        "rk-md": "0 6px 20px -6px rgba(23, 43, 77, 0.14)",
        "rk-lg": "0 16px 40px -12px rgba(23, 43, 77, 0.22)",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
