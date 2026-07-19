import {
  Oswald,
  Barlow_Condensed,
  Inter,
  Saira_Semi_Condensed,
  Rajdhani,
} from "next/font/google";

// Condensed display — scores / hero / titles (variable axis 200–700)
export const oswald = Oswald({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-oswald",
});

// Team names, labels, ticker
export const barlow = Barlow_Condensed({
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700"],
  variable: "--font-barlow",
});

// UI / body workhorse
export const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

// Scores / clock / stat numerals (true tabular)
export const saira = Saira_Semi_Condensed({
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600", "700"],
  variable: "--font-saira",
});

// HUD accent — xG, win-prob (used sparingly)
export const rajdhani = Rajdhani({
  subsets: ["latin"],
  display: "swap",
  weight: ["600", "700"],
  variable: "--font-rajdhani",
});

export const fontVariables = [
  oswald.variable,
  barlow.variable,
  inter.variable,
  saira.variable,
  rajdhani.variable,
].join(" ");
