// The home page's title, description and H1, from Payload on each request
// (rules in lib/home-seo.ts). The page file only calls these two.
import type { Metadata } from "next";

import { usableLayout } from "@/lib/blocks";
import type { SiteData } from "@/lib/data";
import {
  type Brand,
  areaOf,
  homeDescription,
  homeText,
  homeTitle,
  isPlaceholderTitle,
} from "@/lib/home-seo";
import { pageMeta, siteName } from "@/lib/seo";

type HomePage =
  | {
      meta?: Parameters<typeof pageMeta>[0];
      layout?: unknown;
    }
  | null
  | undefined;

// The customer's SEO tab wins; Payload's own "Trang chủ" title and an empty
// description count as not filled in, and are made from the name, the
// search keywords (custom-data) and the about text.
export function homeMeta(data: SiteData, page: HomePage, name: string): Metadata {
  const meta = page?.meta ?? undefined;
  const { site, content } = data;
  const secondary = site.locale !== site.defaultLocale;
  const keywords = content.searchKeywords ?? [];
  const own = pageMeta(
    { ...(meta ?? {}), title: isPlaceholderTitle(meta?.title) ? "" : meta?.title ?? "" },
    name,
  );
  return {
    title: {
      absolute: homeTitle(
        name,
        keywords,
        secondary ? "" : data.shell.branding.shortName?.replace(/\|/g, " ") ?? "",
      ),
    },
    description: homeDescription({
      name,
      text: homeText(usableLayout(page?.layout), [
        content.about?.description ?? "",
        content.hero?.slides?.[0]?.description ?? "",
      ]),
      keywords,
      area: areaOf(data.contact.address),
      locale: site.locale,
    }),
    ...own,
  };
}

// The H1: the business name as Payload has it now (the short name in a
// second language); every spelling of it is taken out of the old block
// title shown under it.
export function homeBrand(data: SiteData): Brand {
  const name = siteName(data.shell, data.site.locale !== data.site.defaultLocale);
  const { fullName, shortName } = data.shell.branding;
  return {
    name,
    names: [name, fullName ?? "", (shortName ?? "").replace(/\|/g, " ")],
  };
}
