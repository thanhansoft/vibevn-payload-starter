import type { Metadata } from "next";

import type { SiteData } from "@/lib/data";

// Canonical and hreflang links of a page: its own address in the language
// being viewed, every language's address, and x-default (the default
// language's). A site with one language gets the canonical only.
export function languageAlternates(
  data: SiteData,
  canonical: string,
  paths: Record<string, string> | undefined,
): NonNullable<Metadata["alternates"]> {
  if (!paths || data.site.locales.length < 2) return { canonical };
  const fallback = paths[data.site.defaultLocale];
  return {
    canonical,
    languages: {
      ...paths,
      ...(fallback ? { "x-default": fallback } : {}),
    },
  };
}
