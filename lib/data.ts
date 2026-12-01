// Everything a page of this template needs about one site, loaded once per
// request (React cache) and kept by Next for 60 s per tenant.
import { cache } from "react";

import defaults from "@/vibevn.content.json";
import type {
  ContactInfo,
  FormField,
  MenuItem,
  Shell,
} from "@/lib/vibevn/payload-client";
import {
  clientFor,
  resolveSite,
  siteRoutes,
  type Site,
} from "@/lib/vibevn/site";

// The template's own text: vibevn.content.json, stored per business on
// Payload (custom-data). Payload always returns this exact shape. Key names
// follow Payload's own blocks (hero slides, stats, features, testimonials…),
// so the same content can later move into page blocks as it is.
export interface Slide {
  badge: string;
  headline: string;
  highlight: string;
  headline2: string | null;
  description: string;
  image: string;
  specs: Array<{ text: string }>;
  ctaText: string;
  link: string;
  ctaText2: string;
  link2: string;
}

export interface ListBlock {
  tagline: string;
  title: string;
  description: string;
  limit: number;
  filterType?: string;
}

export interface Content {
  announcementText: string | null;
  hero: { slides: Slide[] };
  stats: {
    show: boolean;
    items: Array<{ icon: string; value: string; label: string }>;
  };
  about: {
    tagline: string;
    title: string;
    description: string;
    image: string;
    badgeText: string | null;
  };
  features: {
    tagline: string;
    title: string;
    description: string;
    items: Array<{ icon: string; title: string; desc: string }>;
  };
  serviceList: ListBlock;
  personSpotlight: {
    show: boolean;
    tagline: string;
    title: string;
    avatarImage: string | null;
    name: string | null;
    role: string;
    roleSub: string | null;
    quote: string | null;
    badges: Array<{ icon: string; title: string }>;
    commitmentsTitle: string;
    commitments: Array<{ title: string; desc: string }>;
    buttonText: string;
    buttonLink: string;
  };
  productList: ListBlock;
  process: {
    tagline: string;
    title: string;
    items: Array<{ title: string; desc: string }>;
  };
  audience: { tagline: string; title: string; items: Array<{ label: string }> };
  testimonials: {
    show: boolean;
    tagline: string;
    title: string;
    items: Array<{
      rating: number;
      content: string;
      authorName: string;
      authorRole: string;
      avatar: string | null;
    }>;
  };
  faq: {
    tagline: string;
    title: string;
    items: Array<{ question: string; answer: string }>;
  };
  newsList: ListBlock;
  // Only in templates that show videos or projects on the home page.
  videoList?: ListBlock;
  projectList?: ListBlock;
  cta: {
    tagline: string;
    headline: string;
    highlight: string;
    headline2: string | null;
    description: string;
    primaryLabel: string;
    primaryLink: string;
    secondaryLabel: string;
    secondaryLink: string;
  };
  contactSection: { title: string; description: string };
  searchKeywords: string[];
}

const base = defaults as unknown as Content;

// Payload merges onto the defaults already; this guards against a value of
// the wrong kind at any depth, so a section never breaks the page. Lists keep
// the template's length; null in the template means "may be left empty".
function mergeShape(value: unknown, fallback: unknown): unknown {
  if (fallback === null)
    return typeof value === "string" && value.trim() ? value : null;
  if (Array.isArray(fallback))
    return fallback.map((item, index) =>
      mergeShape(Array.isArray(value) ? value[index] : undefined, item),
    );
  if (fallback && typeof fallback === "object") {
    const given =
      value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
    return Object.fromEntries(
      Object.entries(fallback).map(([key, item]) => [
        key,
        mergeShape(given[key], item),
      ]),
    );
  }
  return typeof value === typeof fallback ? value : fallback;
}

export function withDefaults(data: unknown): Content {
  return mergeShape(data, base) as Content;
}

// Links in the content use Infocom's default module paths ("/lien-he",
// "/bao-gia"…); a tenant may have renamed a module, so they follow its routes.
const defaultPaths: Record<string, string> = {
  "lien-he": "contact",
  "bao-gia": "quote",
  "san-pham": "products",
  "dich-vu": "services",
  "tin-tuc": "news",
  video: "videos",
  "du-an": "projects",
  "cong-trinh": "projects",
};

export function resolveLink(
  link: string | null | undefined,
  routes: Record<string, string>,
): string | undefined {
  const value = (link ?? "").trim();
  if (!value) return undefined;
  if (/^(https?:|tel:|mailto:|#)/i.test(value)) return value;
  if (!value.startsWith("/")) return undefined;
  const [first = "", ...rest] = value.slice(1).split("/");
  const module = defaultPaths[first];
  if (!module) return value;
  // A link to a module the site does not have goes to the contact page.
  const target = routes[module] ?? routes.contact;
  return target ? `/${[target, ...rest].filter(Boolean).join("/")}` : undefined;
}

// The form the customer configures in Payload for a module (contact, quote):
// its fields, button text and, for quotes, the selected-products panel.
export const loadForm = cache(
  async (
    data: SiteData,
    module: "contact" | "quote",
  ): Promise<FormConfig | null> => {
    if (!data.routes[module]) return null;
    const page = await data.client
      .getModulePage(module, data.site.locale)
      .catch(() => null);
    const block = page?.layout?.find(
      (item) =>
        item.blockType === "contactForm" ||
        item.blockType === "quoteRequestForm",
    );
    return formFromBlock(block);
  },
);

// A form block (contactForm, quoteRequestForm) as this template draws it.
export function formFromBlock(
  block: Record<string, any> | undefined | null,
): FormConfig {
  const fields = ((block?.formFields ?? []) as FormField[])
    .filter((field) => /^[a-zA-Z][a-zA-Z0-9_]{0,40}$/.test(field.name ?? ""))
    .map((field) => ({
      name: field.name,
      label: field.label || field.name,
      type: field.type ?? "text",
      width: field.width === "half" ? ("half" as const) : ("full" as const),
      required: Boolean(field.required),
      options: (field.options ?? [])
        .map((option) =>
          typeof option === "string"
            ? { label: option, value: option }
            : {
                label: option.label || option.value || "",
                value: option.value || option.label || "",
              },
        )
        .filter((option) => option.value),
      placeholder:
        typeof field.placeholder === "string"
          ? field.placeholder.slice(0, 120)
          : "",
    }));
  const estimateItems = Array.isArray(block?.estimateItems)
    ? (
        block.estimateItems as Array<{
          title?: unknown;
          description?: unknown;
        }>
      )
        .map((item) => ({
          title: typeof item?.title === "string" ? item.title : "",
          description:
            typeof item?.description === "string" ? item.description : "",
        }))
        .filter((item) => item.title)
    : [];
  return {
    fields,
    submitText: typeof block?.submitText === "string" ? block.submitText : "",
    selectedTitle:
      typeof block?.selectedProductsTitle === "string"
        ? block.selectedProductsTitle
        : "",
    selectedEmpty:
      typeof block?.selectedProductsEmptyText === "string"
        ? block.selectedProductsEmptyText
        : "",
    // Quotes: what the price depends on, when the business turned it on.
    estimate:
      block?.showEstimateSection === true && estimateItems.length
        ? {
            title:
              typeof block.estimateTitle === "string"
                ? block.estimateTitle
                : "",
            description:
              typeof block.estimateDescription === "string"
                ? block.estimateDescription
                : "",
            items: estimateItems,
          }
        : null,
  };
}

export interface FormConfig {
  fields: Array<{
    name: string;
    label: string;
    type: string;
    width: "half" | "full";
    required: boolean;
    options: Array<{ label: string; value: string }>;
    placeholder: string;
  }>;
  submitText: string;
  selectedTitle: string;
  selectedEmpty: string;
  estimate: {
    title: string;
    description: string;
    items: Array<{ title: string; description: string }>;
  } | null;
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
export const moneyText = (value: number) => `${vnd.format(value)} ₫`;

// The shop (cart and orders), when the site has products and the business
// left "Kích hoạt tính năng Bán hàng" on in Payload.
export function shopOf(
  data: SiteData,
): { cartSlug: string; vatRate: number; shippingFee: number } | undefined {
  const config = data.shell.moduleConfigs?.products;
  if (!data.routes.products || config?.enableShop === false) return undefined;
  const slug = (config?.cartSlug ?? "").trim();
  const number = (value: unknown, fallback: number) =>
    typeof value === "number" && value >= 0 ? value : fallback;
  return {
    cartSlug: /^[a-z0-9-]{1,60}$/.test(slug) ? slug : "gio-hang",
    vatRate: number(config?.vatRate, 8),
    shippingFee: number(config?.shippingFee, 30_000),
  };
}

export function priceText(doc: {
  type?: string | null;
  pricing?: { price?: number | null } | null;
  variants?: Array<{ price?: number | null }> | null;
  displayPrice?: string | null;
}): string {
  // A product with options: its lowest price.
  if (doc.type === "variable") {
    const prices = (doc.variants ?? [])
      .map((variant) => variant?.price)
      .filter(
        (price): price is number => typeof price === "number" && price > 0,
      );
    if (prices.length) return `Từ ${moneyText(Math.min(...prices))}`;
  }
  const price = doc.pricing?.price;
  if (typeof price === "number" && price > 0) return moneyText(price);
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
