// A site in several languages (Payload's supportedLocales). The default
// language has no prefix (/san-pham/x); every other one has its code in front
// (/ko/products/x, /ko is the Korean home page). Language codes come from the
// tenant, none is hard-coded here. A site with one language works as before.
// Shared by every VibeVN template: kept free of React and Next so the
// middleware and the tests can use it.

const codePattern = /^[a-z]{2}(?:-(?:[a-z]{2}|[a-z]{4}|\d{3}))?$/i;

// "ko", "en", "zh-CN": what may stand first in a path as a language.
export const isLocaleCode = (value: unknown): value is string =>
  typeof value === "string" && codePattern.test(value);

// The middleware puts a first path segment that looks like a language into
// the site segment: /ko/products on minh-phat.vn -> /s/minh-phat.vn~ko/products.
// Whether it is one of the site's languages is decided later (pickLanguage).
export const siteSeparator = "~";

export function splitSiteParam(param: string): { host: string; lang?: string } {
  const at = param.indexOf(siteSeparator);
  if (at < 0) return { host: param };
  const lang = param.slice(at + 1);
  return isLocaleCode(lang)
    ? { host: param.slice(0, at), lang }
    : { host: param.slice(0, at) };
}

export interface Languages {
  // The language of this request.
  locale: string;
  defaultLocale: string;
  // Every language of the site, the default first.
  locales: string[];
  // "" for the default language, "/ko" for Korean.
  prefix: string;
}

export const prefixOf = (locale: string, defaultLocale: string) =>
  locale === defaultLocale ? "" : `/${locale}`;

// The site's languages, the default first, each once.
export function siteLocales(
  defaultLocale: string,
  supported: readonly unknown[] | null | undefined,
): string[] {
  const all = [defaultLocale, ...(supported ?? [])].filter(isLocaleCode);
  return all.filter(
    (code, index) =>
      all.findIndex((other) => other.toLowerCase() === code.toLowerCase()) ===
      index,
  );
}

// The language of a request. `lang` is the path's first segment when it
// looked like a language code. Only a supported language other than the
// default counts; anything else ("/vi/…", "/fr/…" on a Vietnamese-only site,
// a page called "/tv") is a plain path: `extra` gives the segment back.
export function pickLanguage(
  lang: string | undefined,
  defaultLocale: string,
  supported: readonly unknown[] | null | undefined,
): Languages & { extra?: string } {
  const locales = siteLocales(defaultLocale, supported);
  const base = { defaultLocale, locales };
  if (!lang) return { ...base, locale: defaultLocale, prefix: "" };
  const match = locales.find(
    (code) => code.toLowerCase() === lang.toLowerCase(),
  );
  if (match && match !== defaultLocale && locales.length > 1)
    return { ...base, locale: match, prefix: `/${match}` };
  return { ...base, locale: defaultLocale, prefix: "", extra: lang };
}

// The search page's address in a language, before the prefix: Vietnamese
// keeps /tim-kiem, every other language has /search (/ko/search; /search on
// a site whose default is English).
export const searchPath = (locale: string) =>
  locale.toLowerCase() === "vi" ? "/tim-kiem" : "/search";

const internal = (href: string) => href.startsWith("/") && !href.startsWith("//");

// A link of the site's own for the language being viewed: "/" -> "/ko",
// "/products/x?a=1" -> "/ko/products/x?a=1". Outside links, tel:, mailto:,
// #anchors and links that already carry the prefix stay as they are.
export function withPrefix(prefix: string, href: string): string {
  if (!prefix || !internal(href)) return href;
  if (
    href === prefix ||
    href.startsWith(`${prefix}/`) ||
    href.startsWith(`${prefix}?`) ||
    href.startsWith(`${prefix}#`)
  )
    return href;
  if (href === "/") return prefix;
  if (href.startsWith("/?") || href.startsWith("/#"))
    return `${prefix}${href.slice(1)}`;
  return `${prefix}${href}`;
}

export interface LinkContext {
  prefix: string;
  // Every language of the site (a link that starts with one is left alone).
  locales: string[];
  // Module -> its path segment in the language being viewed (about included).
  routes: Record<string, string | undefined>;
  // Which module a first path segment names, in any of the site's languages.
  moduleOf: (segment: string) => string | undefined;
}

// A site link written for any language (Payload's menus keep the default
// language's paths, "/san-pham/may-a") made right for the language being
// viewed: the module's own root, then the prefix ("/ko/products/may-a").
// The item's own slug is left: the page finds it in either language.
export function localizeHref(href: string, context: LinkContext): string {
  if (!internal(href)) return href;
  const [, path = "", tail = ""] = href.match(/^([^?#]*)(.*)$/) ?? [];
  const parts = path.split("/");
  const first = parts[1] ?? "";
  if (
    first &&
    context.locales.some(
      (code, index) => index > 0 && code.toLowerCase() === first.toLowerCase(),
    )
  )
    return href;
  const module = first ? context.moduleOf(first) : undefined;
  const root = module ? context.routes[module] : undefined;
  const moved =
    root && root !== first
      ? `${["", root, ...parts.slice(2)].join("/")}${tail}`
      : href;
  return withPrefix(context.prefix, moved);
}

// Which module a path segment names: the tenant's own roots in every
// language first (Payload's routesByLocale), then `fallback` (Infocom's
// default paths, for a backend that does not send routesByLocale yet).
export function moduleFinder(
  routesByLocale: Record<string, Record<string, string | undefined>>,
  fallback: Record<string, string>,
): (segment: string) => string | undefined {
  const known = new Map<string, string>();
  for (const routes of Object.values(routesByLocale))
    for (const [module, segment] of Object.entries(routes))
      if (segment && !known.has(segment)) known.set(segment, module);
  return (segment) => known.get(segment) ?? fallback[segment];
}

// Each language's name in that language, for the language menu.
const names: Record<string, string> = {
  vi: "Tiếng Việt",
  en: "English",
  ko: "한국어",
  ja: "日本語",
  zh: "中文",
  "zh-cn": "简体中文",
  "zh-tw": "繁體中文",
  th: "ไทย",
  fr: "Français",
  de: "Deutsch",
  es: "Español",
  ru: "Русский",
  lo: "ລາວ",
  km: "ខ្មែរ",
  id: "Bahasa Indonesia",
};

export function languageName(code: string): string {
  const known = names[code.toLowerCase()];
  if (known) return known;
  try {
    const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
    if (name && name.toLowerCase() !== code.toLowerCase())
      return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
  } catch {
    // An unknown code: shown as it is.
  }
  return code.toUpperCase();
}
