// Everything a page of this template needs about one site, loaded once per
// request (React cache) and kept by Next for 60 s per tenant.
import { cache } from "react";

import defaults from "@/vibevn.content.json";
import type {
  ContactInfo,
  Doc,
  FormField,
  MenuItem,
  Shell,
} from "@/lib/vibevn/payload-client";
import {
  clientFor,
  resolveSite,
  routesFor,
  siteLookup,
  type Site,
} from "@/lib/vibevn/site";
import { cleanMenu, menuPolicies, policyPaths } from "@/lib/vibevn/fit-menu";
import { withIcons } from "@/lib/vibevn/menu-icons";
import {
  localizeHref,
  moduleFinder,
  pickLanguage,
  splitSiteParam,
  withPrefix,
} from "@/lib/vibevn/locale";
import { configHours, localHours } from "@/lib/vibevn/contact-facts";
import { requestHelpBox, setRequestLanguage, t } from "@/lib/vibevn/request-language";
import { wordsFor, type Words } from "@/lib/vibevn/words";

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
  helpBox: { title: string | null; text: string | null };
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
    // A gallery (up to 5) and short points shown with a tick.
    images?: string[];
    points?: string[];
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
  // Product lists by category ("count" blocks, one category each) and the
  // category grid; see components/category-blocks.tsx.
  categoryProducts?: {
    tagline?: string;
    description?: string;
    count?: number;
    limit?: number;
  };
  categoryList?: {
    tagline?: string;
    title?: string;
    titleHighlight?: string;
    description?: string;
    limit?: number;
  };
  process: {
    tagline: string;
    title: string;
    items: Array<{ title: string; desc: string }>;
  };
  audience: { tagline: string; title: string; items: Array<{ label: string }> };
  // The home page's block order (content keys); see lib/blocks.ts.
  layoutOrder?: string[];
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
// Also how a path names a module when Payload does not send routesByLocale.
export const defaultPaths: Record<string, string> = {
  "lien-he": "contact",
  "bao-gia": "quote",
  "san-pham": "products",
  "dich-vu": "services",
  "tin-tuc": "news",
  video: "videos",
  "du-an": "projects",
  "cong-trinh": "projects",
  "gioi-thieu": "about",
  about: "about",
};

// The about page's path: Payload names it "about" on English sites and
// "gioi-thieu" on Vietnamese ones (its menu links there too).
export function aboutSlug(locale: string | null | undefined): string {
  return locale === "en" ? "about" : "gioi-thieu";
}

// `routes` are link roots (a language's prefix included, see SiteData);
// `moduleOf` tells which module a first segment names in any language, and
// `prefix` goes before a link that names no module.
export function resolveLink(
  link: string | null | undefined,
  routes: Record<string, string>,
  moduleOf: (segment: string) => string | undefined = (segment) =>
    defaultPaths[segment],
  prefix = "",
): string | undefined {
  const value = (link ?? "").trim();
  if (!value) return undefined;
  if (/^(https?:|tel:|mailto:|#)/i.test(value)) return value;
  if (!value.startsWith("/")) return undefined;
  const [first = "", ...rest] = value.slice(1).split("/");
  const module = moduleOf(first);
  if (!module) return withPrefix(prefix, value);
  if (module === "about")
    return `/${[routes.about ?? "gioi-thieu", ...rest].filter(Boolean).join("/")}`;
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
  // Module -> its link root in the language being viewed, without the first
  // "/": "san-pham", or "ko/products" in Korean. Build links with it
  // (`/${routes.products}/${slug}`), never match a path against it.
  routes: Record<string, string>;
  // Module -> its path segment in the language being viewed ("products"),
  // for matching a path. about included.
  segments: Record<string, string>;
  // The same for every language of the site (the language menu, hreflang).
  segmentsByLocale: Record<string, Record<string, string>>;
  // Which module a path segment names, in any of the site's languages.
  moduleOf: (segment: string) => string | undefined;
  // A path segment the middleware took for a language the site does not
  // have ("/tv/…"): it belongs in front of the page's path.
  extra?: string;
  // The template's own text in the language being viewed.
  text: Words;
  // A site link (Payload menus, blocks, "/") for the language being viewed.
  link: (href: string) => string;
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
  "videos",
  "projects",
  "pricing",
  "contact",
  "quote",
] as const;

// Policy pages Payload can hold; shown in the footer when they have text.
export const policySlugs = policyPaths;

// Payload's header menu as it is (the backend decides it), groups and empty
// items cleaned; a tenant with no menu gets one from its modules.
export function navigation(
  menu: MenuItem[],
  routes: Record<string, string>,
  text: Words = wordsFor("vi"),
): MenuItem[] {
  const kept = cleanMenu(menu);
  if (kept.length > 1) return kept;
  // No usable menu on Payload: one from the modules.
  const labels: Record<string, string> = {
    services: text.services,
    products: text.products,
    news: text.news,
    contact: text.contact,
  };
  return [
    { title: text.home, url: "/" },
    { title: text.about, url: `/${routes.about ?? "gioi-thieu"}` },
    ...Object.entries(labels)
      .filter(([module]) => routes[module])
      .map(([module, title]) => ({ title, url: `/${routes[module]}` })),
  ];
}

// Every site link of a menu (Payload keeps the default language's paths) in
// the language being viewed.
function localizeMenu(items: MenuItem[], link: (href: string) => string): MenuItem[] {
  return items.map((item) => ({
    ...item,
    ...(item.url ? { url: link(item.url) } : {}),
    ...(item.children ? { children: localizeMenu(item.children, link) } : {}),
  }));
}

type Client = ReturnType<typeof clientFor>;

// A document's slug in another language: found by its slug in `from`, read
// again by id in `to` (Payload gives the default language's slug when the
// other one is empty).
export async function slugIn(
  client: Client,
  collection: string,
  slug: string,
  from: string,
  to: string,
): Promise<Doc | null> {
  const found = await client
    .find(collection, { where: { slug: { equals: slug } }, limit: 1, locale: from })
    .catch(() => null);
  const doc = found?.docs[0];
  if (!doc || from === to) return doc ?? null;
  return docIn(client, collection, doc.id, to);
}

export async function docIn(
  client: Client,
  collection: string,
  id: string,
  locale: string,
): Promise<Doc | null> {
  const found = await client
    .find(collection, { where: { id: { equals: id } }, limit: 1, locale })
    .catch(() => null);
  return found?.docs[0] ?? null;
}

// The site's policy pages with text, in the language being viewed. Found by
// their default-language slugs (the list), then read in this language.
async function policyPages(client: Client, site: Site) {
  const found = await client
    .find("pages", {
      where: { slug: { in: policySlugs } },
      limit: policySlugs.length,
      locale: site.defaultLocale,
    })
    .catch(() => null);
  const pages = (found?.docs ?? []).sort(
    (a, b) => policySlugs.indexOf(a.slug) - policySlugs.indexOf(b.slug),
  );
  if (site.locale === site.defaultLocale || !pages.length) return pages;
  const local = await client
    .find("pages", {
      where: { id: { in: pages.map((page) => page.id) } },
      limit: pages.length,
      locale: site.locale,
    })
    .catch(() => null);
  const byId = new Map((local?.docs ?? []).map((page) => [page.id, page]));
  return pages.map((page) => byId.get(page.id) ?? page);
}

// `param` is the site segment: "<host>" or "<host>~<lang>" (the middleware
// puts a language-looking first path segment there).
export const loadSite = cache(
  async (param: string): Promise<SiteData | null> => {
    const { host, lang } = splitSiteParam(decodeURIComponent(param));
    const found = await resolveSite(host);
    if (!found) return null;
    const lookup = await siteLookup(found);
    const language = pickLanguage(
      lang,
      lookup?.defaultLocale || found.defaultLocale,
      lookup?.supportedLocales,
    );
    const site: Site = {
      ...found,
      locale: language.locale,
      defaultLocale: language.defaultLocale,
      locales: language.locales,
      prefix: language.prefix,
    };
    setRequestLanguage(site.locale, site.prefix);
    const client = clientFor(site);
    const many = site.locales.length > 1;
    const isDefault = site.locale === site.defaultLocale;
    const [shell, custom, pages, aboutByLocale, hours] = await Promise.all([
      client.getShell(site.locale),
      client.getCustomData(site.locale),
      policyPages(client, site),
      // The about page's slug in each language (it may be translated).
      Promise.all(
        site.locales.map(async (locale) => {
          const base = aboutSlug(site.defaultLocale);
          if (!many || locale === site.defaultLocale) return [locale, base];
          const doc = await slugIn(client, "pages", base, site.defaultLocale, locale);
          return [locale, doc?.slug || base];
        }),
      ).then((entries) => Object.fromEntries(entries) as Record<string, string>),
      // Another language's working hours: the contact page's own, which
      // Payload translates (the shared dictionary's are not).
      isDefault
        ? undefined
        : client
            .getModulePage("contact", site.locale)
            .then((page) => configHours(page?.layout))
            .catch(() => undefined),
    ]);
    if (!shell) return null;
    const contact = shell.dictionary?.contact ?? {};
    const workingHours = localHours(isDefault, hours, contact.workingHours);
    const segmentsByLocale = Object.fromEntries(
      site.locales.map((locale) => [
        locale,
        { ...routesFor(lookup, locale), about: aboutByLocale[locale]! },
      ]),
    );
    const segments = segmentsByLocale[site.locale]!;
    const routes = Object.fromEntries(
      Object.entries(segments).map(([module, segment]) => [
        module,
        site.prefix ? `${site.prefix.slice(1)}/${segment}` : segment,
      ]),
    );
    const moduleOf = moduleFinder(segmentsByLocale, defaultPaths);
    const link = (href: string) =>
      localizeHref(href, {
        prefix: site.prefix,
        locales: site.locales,
        routes: segments,
        moduleOf,
      });
    const content = withDefaults(custom?.data);
    Object.assign(requestHelpBox(), content.helpBox);
    const text = wordsFor(site.locale);
    return {
      site,
      shell,
      contact: workingHours ? { ...contact, workingHours } : contact,
      content,
      routes,
      segments,
      segmentsByLocale,
      moduleOf,
      ...(language.extra ? { extra: language.extra } : {}),
      text,
      link,
      nav: await withIcons(
        localizeMenu(navigation(shell.menus?.header ?? [], routes, text), link),
      ),
      policies: menuPolicies(
        shell.menus?.footer,
        pages
          .filter((page) => hasText(page.pageContent))
          .map((page) => ({ slug: page.slug, title: page.title })),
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
    if (prices.length) return t().fromPrice(moneyText(Math.min(...prices)));
  }
  const price = doc.pricing?.price;
  if (typeof price === "number" && price > 0) return moneyText(price);
  return doc.displayPrice?.trim() || t().contactPrice;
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
