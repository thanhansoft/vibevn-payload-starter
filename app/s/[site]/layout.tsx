import { Be_Vietnam_Pro, Open_Sans } from "next/font/google";
import type { ReactNode } from "react";

import "../../globals.css";
import "../../vibevn-richtext.css";
import { loadSite } from "@/lib/data";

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

export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ site: string }>;
}) {
  // The language being viewed ("/ko/…" is Korean); loadSite also sets
  // it for the rest of the request.
  const data = await loadSite((await params).site);
  return (
    <html lang={data?.site.locale ?? "vi"} className={`${body.variable} ${heading.variable}`}>
      <body>{children}</body>
    </html>
  );
}

export const revalidate = 60;
export const dynamicParams = true;
