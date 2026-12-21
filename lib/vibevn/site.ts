// Which business a request is for. The gateway sends the visitor's host in
// X-Vibevn-Host (the request itself is addressed to this app's own name);
// VibeVN answers which Payload tenant that host shows.
import { cleanHost } from "./host";
import { isLocaleCode } from "./locale";
import {
  createPayloadClient,
  getTenantLookup,
  type Fetcher,
  type TenantLookup,
} from "./payload-client";

export { cleanHost, requestHost } from "./host";

// A demo website a partner (FirmPing) made from public company records,
// before its owner claims it: VibeVN says so when it resolves the host.
export interface Unclaimed {
  // The partner's page where the company asks for the website.
  claimUrl: string;
  companyName: string;
  expiresAt?: string;
  address?: string;
  registryNumber?: string;
  registryLabel?: string;
  jurisdiction?: string;
}

const short = (value: unknown, max: number) =>
  typeof value === "string" && value.trim()
    ? value.trim().slice(0, max)
    : undefined;

export function parseUnclaimed(value: unknown): Unclaimed | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const claimUrl = short(raw.claimUrl, 500);
  const companyName = short(raw.companyName, 200);
  if (!claimUrl?.startsWith("https://") || !companyName) return undefined;
  const optional = (key: string, max: number) => {
    const text = short(raw[key], max);
    return text ? { [key]: text } : {};
  };
  return {
    claimUrl,
    companyName,
    ...optional("expiresAt", 40),
    ...optional("address", 300),
    ...optional("registryNumber", 40),
    ...optional("registryLabel", 60),
    ...optional("jurisdiction", 100),
  };
}

export interface DemoBarInfo {
  companyName: string;
  claimUrl: string;
}

// The demo bar's company and link (an https:// page of the partner).
export function parseDemoBar(value: unknown): DemoBarInfo | undefined {
  const parsed = parseUnclaimed(value);
  return parsed
    ? { companyName: parsed.companyName, claimUrl: parsed.claimUrl }
    : undefined;
}

// The company's public register entry, for a site that began as a partner
// demo: shown under the copyright line, also after the owner claims it.
export interface Registry {
  registryNumber: string;
  registryLabel?: string;
  jurisdiction?: string;
  address?: string;
}

export function parseRegistry(value: unknown): Registry | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const registryNumber = short(raw.registryNumber, 40);
  if (!registryNumber) return undefined;
  const optional = (key: string, max: number) => {
    const text = short(raw[key], max);
    return text ? { [key]: text } : {};
  };
  return {
    registryNumber,
    ...optional("registryLabel", 60),
    ...optional("jurisdiction", 100),
    ...optional("address", 300),
  };
}

export interface Site {
  host: string;
  tenantId: string;
  apiBase: string;
  // Canonical address of the site (its own domain once it has one).
  siteUrl: string;
  // The language of this request (Payload's locale for every call).
  locale: string;
  // The site's own language (no path prefix) and all of its languages,
  // the default first (Payload's supportedLocales).
  defaultLocale: string;
  locales: string[];
  // "" in the default language, "/ko" in Korean.
  prefix: string;
  // The app's own address showing the demo tenant: never indexed.
  demo: boolean;
  // A partner's demo nobody has claimed yet: demo bar, no forms, not indexed.
  unclaimed?: Unclaimed;
  // The demo bar: an unclaimed demo, or a site the business made itself.
  demoBar?: DemoBarInfo;
  registry?: Registry;
  infocomHost?: string;
}

interface Resolved {
  tenantId: string;
  apiBase: string;
  siteUrl: string;
  locale?: string;
  infocomHost?: string;
  unclaimed?: unknown;
  demoBar?: unknown;
  registry?: unknown;
}

export async function resolveSite(
  host: string,
  env: NodeJS.ProcessEnv = process.env,
  fetcher: Fetcher = (url, init) => fetch(url, init as RequestInit),
): Promise<Site | null> {
  if (!host) return null;
  const vibevn = (env.VIBEVN_API_BASE ?? "https://vibevn.com").replace(
    /\/+$/,
    "",
  );
  const secret = env.PAYLOAD_SITES_SECRET ?? "";
  if (secret.length >= 32) {
    const response = await fetcher(
      `${vibevn}/api/payload-sites/resolve?host=${encodeURIComponent(host)}`,
      {
        headers: {
          Authorization: `Bearer ${secret}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(5_000),
        next: { revalidate: 60, tags: [`vibevn-site:${host}`] },
      },
    );
    if (response.ok) {
      const site = (await response.json()) as Resolved;
      if (
        /^[a-f0-9]{24}$/i.test(site.tenantId) &&
        site.apiBase?.startsWith("https://")
      )
        return {
          host,
          tenantId: site.tenantId,
          apiBase: site.apiBase,
          siteUrl: site.siteUrl?.startsWith("https://")
            ? site.siteUrl.replace(/\/+$/, "")
            : `https://${host}`,
          ...oneLanguage(isLocaleCode(site.locale) ? site.locale : "vi"),
          demo: false,
          ...(parseUnclaimed(site.unclaimed)
            ? { unclaimed: parseUnclaimed(site.unclaimed)! }
            : {}),
          // Older VibeVN sends the bar only for an unclaimed demo.
          ...(parseDemoBar(site.demoBar ?? site.unclaimed)
            ? { demoBar: parseDemoBar(site.demoBar ?? site.unclaimed)! }
            : {}),
          // Older VibeVN sends the entry only inside `unclaimed`.
          ...(parseRegistry(site.registry ?? site.unclaimed)
            ? { registry: parseRegistry(site.registry ?? site.unclaimed)! }
            : {}),
          ...(site.infocomHost ? { infocomHost: site.infocomHost } : {}),
        };
    } else if (response.status !== 404) {
      throw new Error(`VibeVN answered ${response.status} for ${host}`);
    }
  }
  // Not a customer site: only the app's own address may show the demo
  // tenant (any other host, even a made-up one, gets nothing).
  const demo = env.VIBEVN_DEMO_TENANT_ID ?? "";
  if (/^[a-f0-9]{24}$/i.test(demo) && host === cleanHost(env.VIBEVN_APP_HOST))
    return {
      host,
      tenantId: demo,
      apiBase: (env.INFOCOM_API_BASE ?? "https://core.infocom.vn").replace(
        /\/+$/,
        "",
      ),
      siteUrl: `https://${host}`,
      ...oneLanguage(await demoLocale(env, fetcher)),
      demo: true,
      ...(cleanHost(env.VIBEVN_DEMO_INFOCOM_HOST)
        ? { infocomHost: cleanHost(env.VIBEVN_DEMO_INFOCOM_HOST) }
        : {}),
    };
  return null;
}

// Until the tenant's languages are known (lib/data.ts loadSite).
const oneLanguage = (locale: string) => ({
  locale,
  defaultLocale: locale,
  locales: [locale],
  prefix: "",
});

// The demo tenant's language: VIBEVN_DEMO_LOCALE when set, otherwise the
// tenant's own (an English template's demo is an English tenant, and its
// pages have their text in "en" only). Vietnamese when Payload is not there.
async function demoLocale(
  env: NodeJS.ProcessEnv,
  fetcher: Fetcher,
): Promise<string> {
  const set = env.VIBEVN_DEMO_LOCALE?.trim().toLowerCase();
  if (isLocaleCode(set)) return set;
  const infocomHost = cleanHost(env.VIBEVN_DEMO_INFOCOM_HOST);
  if (!infocomHost) return "vi";
  const lookup = (await getTenantLookup(
    (env.INFOCOM_API_BASE ?? "https://core.infocom.vn").replace(/\/+$/, ""),
    infocomHost,
    { fetcher },
  ).catch(() => null)) as (TenantLookup & { locale?: string }) | null;
  const locale = lookup?.defaultLocale ?? lookup?.locale;
  return isLocaleCode(locale) ? locale : "vi";
}

export function clientFor(site: Site) {
  return createPayloadClient({
    apiBase: site.apiBase,
    tenantId: site.tenantId,
  });
}

// Module slugs the way Infocom's own frontend uses them, so its 301s land on
// the same page here. Payload's defaults when the lookup is not available.
export const defaultRoutes: Record<string, string> = {
  services: "dich-vu",
  news: "tin-tuc",
  contact: "lien-he",
  quote: "bao-gia",
};

// The tenant's lookup (languages, module roots), null when the site has no
// Infocom host or Payload does not answer.
export async function siteLookup(site: Site): Promise<TenantLookup | null> {
  if (!site.infocomHost) return null;
  return getTenantLookup(site.apiBase, site.infocomHost, {
    tenantId: site.tenantId,
  }).catch(() => null);
}

const nonEmpty = (routes: Record<string, string> | null | undefined) =>
  routes && Object.keys(routes).length ? routes : undefined;

// Module -> root path segment in one language: the lookup's routesByLocale,
// else its routes (a backend from before routesByLocale), else Payload's
// defaults.
export function routesFor(
  lookup: TenantLookup | null,
  locale: string,
): Record<string, string> {
  return (
    nonEmpty(lookup?.routesByLocale?.[locale]) ??
    nonEmpty(lookup?.routes) ??
    defaultRoutes
  );
}

export async function siteRoutes(site: Site): Promise<Record<string, string>> {
  return routesFor(await siteLookup(site), site.locale);
}
