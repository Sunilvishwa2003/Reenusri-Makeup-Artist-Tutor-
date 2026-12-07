import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { siteName } from "@/lib/site";
import "./globals.css";

const playfair = localFont({
  src: [
    { path: "./fonts/playfair-display-latin.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/playfair-display-latin-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-playfair",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  preload: false,
});

const poppins = localFont({
  src: [
    { path: "./fonts/poppins-latin-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins-latin-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins-latin-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins-latin-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-poppins",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: siteName,
    template: "%s | Reenusri",
  },
  description: "Makeup artistry and training by Reenusri.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html className={`${playfair.variable} ${poppins.variable}`} lang="en">
      {/* Grammarly can add attributes to the body before React hydrates. */}
      <body suppressHydrationWarning={process.env.NODE_ENV === "development"}>
        {children}
      </body>
    </html>
  );
}
