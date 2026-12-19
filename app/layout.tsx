import { Be_Vietnam_Pro, Open_Sans } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";
import "./vibevn-richtext.css";

const body = Open_Sans({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  variable: "--font-body",
});

const heading = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["700"],
  display: "swap",
  variable: "--font-heading",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={`${body.variable} ${heading.variable}`}>
      <body>{children}</body>
    </html>
  );
}
