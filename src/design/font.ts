import localFont from "next/font/local";

/**
 * Hanken Grotesk, variable weight, Latin subset (covers ä ö ü ß € ×). SIL Open Font License,
 * see ./fonts/OFL.txt. Self-hosted: no request to a font service, allowed by font-src 'self'.
 */
export const sans = localFont({
  src: "./fonts/HankenGrotesk-Variable-latin.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-hanken",
  fallback: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});
