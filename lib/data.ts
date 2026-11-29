// Everything a page of this template needs about one site, loaded once per
// request (React cache) and kept by Next for 60 s per tenant.
import { cache } from "react";

import defaults from "@/vibevn.content.json";
import type { ContactInfo, MenuItem, Shell } from "@/lib/vibevn/payload-client";
import {
  clientFor,
  resolveSite,
  siteRoutes,
  type Site,
} from "@/lib/vibevn/site";

// The template's own text: vibevn.content.json, stored per business on
// Payload (custom-data). Payload always returns this exact shape.
export interface Content {
  noticeText: string | null;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroImage: string;
  aboutTitle: string;
  aboutBody: string;
  aboutImage: string;
  yearsExperience: number;
  showStats: boolean;
  stats: Array<{ value: string; label: string }>;
  uspTitle: string;
  usp: Array<{ title: string; description: string }>;
  servicesTitle: string;
  servicesIntro: string;
  productsTitle: string;
  newsTitle: string;
  ctaTitle: string;
  ctaBody: string;
}

const base = defaults as Content;

// Payload merges onto the defaults already; this only guards against a value
// of the wrong kind so a section never breaks the page.
export function withDefaults(data: unknown): Content {
  if (!data || typeof data !== "object" || Array.isArray(data)) return base;
  const given = data as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(base)) {
    const value = given[key];
    if (fallback === null)
      out[key] = typeof value === "string" && value.trim() ? value : null;
    else if (Array.isArray(fallback))
      out[key] =
        Array.isArray(value) && value.length === fallback.length
          ? value.map((item, index) =>
              item && typeof item === "object"
                ? { ...(fallback[index] as object), ...item }
                : fallback[index],
            )
          : fallback;
    else out[key] = typeof value === typeof fallback ? value : fallback;
  }
  return out as unknown as Content;
}

export interface SiteData {
  site: Site;
  shell: Shell;
  contact: ContactInfo;
  content: Content;
  routes: Record<string, string>;
  nav: MenuItem[];
  // Policy pages with text: { slug, title }.
  policies: Array<{ slug: string; title: string }>;
  client: ReturnType<typeof clientFor>;
}

// Modules this template draws pages for; links to others are left out.
export const shownModules = [
  "services",
  "products",
  "news",
  "contact",
  "quote",
] as const;

// Policy pages Payload can hold; shown in the footer when they have text.
export const policySlugs = [
  "chinh-sach-bao-mat",
  "dieu-khoan-dich-vu",
  "chinh-sach-mua-hang",
  "chinh-sach-doi-tra",
  "chinh-sach-van-chuyen",
];

// Header links this template can open: home, its modules, the about page.
export function navigation(
  menu: MenuItem[],
  routes: Record<string, string>,
): MenuItem[] {
  const modules = new Set(
    shownModules.map((name) => routes[name]).filter(Boolean),
  );
  const allowed = (url: string | undefined) => {
    if (!url) return false;
    if (/^https?:\/\//i.test(url)) return true;
    const first = url.replace(/^\/+/, "").split(/[/?#]/)[0] ?? "";
    return first === "" || first === "gioi-thieu" || modules.has(first);
  };
  const keep = (items: MenuItem[]): MenuItem[] =>
    items
      .filter((item) => allowed(item.url))
      .map((item) => ({ ...item, children: keep(item.children ?? []) }));
  const kept = keep(menu);
  if (kept.length > 1) return kept;
  // No usable menu on Payload: one from the modules.
  const labels: Record<string, string> = {
    services: "Dịch vụ",
    products: "Sản phẩm",
    news: "Tin tức",
    contact: "Liên hệ",
  };
  return [
    { title: "Trang chủ", url: "/" },
    { title: "Giới thiệu", url: "/gioi-thieu" },
    ...Object.entries(labels)
      .filter(([module]) => routes[module])
      .map(([module, title]) => ({ title, url: `/${routes[module]}` })),
  ];
}

export const loadSite = cache(
  async (host: string): Promise<SiteData | null> => {
    const site = await resolveSite(decodeURIComponent(host));
    if (!site) return null;
    const client = clientFor(site);
    const [shell, custom, routes, pages] = await Promise.all([
      client.getShell(site.locale),
      client.getCustomData(),
      siteRoutes(site),
      client
        .find("pages", {
          where: { slug: { in: policySlugs } },
          limit: policySlugs.length,
          locale: site.locale,
        })
        .catch(() => null),
    ]);
    if (!shell) return null;
    return {
      site,
      shell,
      contact: shell.dictionary?.contact ?? {},
      content: withDefaults(custom?.data),
      routes,
      nav: navigation(shell.menus?.header ?? [], routes),
      policies: (pages?.docs ?? [])
        .filter((page) => hasText(page.pageContent))
        .map((page) => ({ slug: page.slug, title: page.title }))
        .sort(
          (a, b) => policySlugs.indexOf(a.slug) - policySlugs.indexOf(b.slug),
        ),
      client,
    };
  },
);

export const imageUrl = (value: unknown): string | undefined => {
  if (typeof value === "string") return value || undefined;
  if (
    value &&
    typeof value === "object" &&
    "url" in value &&
    typeof value.url === "string"
  )
    return value.url || undefined;
  return undefined;
};

// Rich text with at least some words in it (an empty page has none).
export function hasText(value: unknown): boolean {
  const walk = (node: unknown): boolean => {
    if (!node || typeof node !== "object") return false;
    const item = node as { text?: unknown; children?: unknown; root?: unknown };
    if (typeof item.text === "string" && item.text.trim()) return true;
    if (Array.isArray(item.children) && item.children.some(walk)) return true;
    return walk(item.root);
  };
  return walk(value);
}

const vnd = new Intl.NumberFormat("vi-VN");

// "1.500.000 ₫", Payload's own display text, or "Liên hệ".
export function priceText(doc: {
  pricing?: { price?: number | null } | null;
  displayPrice?: string | null;
}): string {
  const price = doc.pricing?.price;
  if (typeof price === "number" && price > 0) return `${vnd.format(price)} ₫`;
  return doc.displayPrice?.trim() || "Liên hệ";
}

export function oldPriceText(doc: {
  pricing?: { price?: number | null; originalPrice?: number | null } | null;
}): string | undefined {
  const { price, originalPrice } = doc.pricing ?? {};
  return typeof originalPrice === "number" &&
    typeof price === "number" &&
    originalPrice > price
    ? `${vnd.format(originalPrice)} ₫`
    : undefined;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
