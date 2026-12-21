// Which business a request is for. The gateway sends the visitor's host in
// X-Vibevn-Host (the request itself is addressed to this app's own name);
// VibeVN answers which Payload tenant that host shows.
import { cleanHost } from "./host";
import {
  createPayloadClient,
  getTenantLookup,
  type Fetcher,
  type TenantLookup,
} from "./payload-client";

export { cleanHost, requestHost } from "./host";

export interface Site {
  host: string;
  tenantId: string;
  apiBase: string;
  // Canonical address of the site (its own domain once it has one).
  siteUrl: string;
  locale: string;
  // The app's own address showing the demo tenant: never indexed.
  demo: boolean;
  infocomHost?: string;
}

interface Resolved {
  tenantId: string;
  apiBase: string;
  siteUrl: string;
  locale?: string;
  infocomHost?: string;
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
          locale: site.locale === "en" ? "en" : "vi",
          demo: false,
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
      locale: await demoLocale(env, fetcher),
      demo: true,
      ...(cleanHost(env.VIBEVN_DEMO_INFOCOM_HOST)
        ? { infocomHost: cleanHost(env.VIBEVN_DEMO_INFOCOM_HOST) }
        : {}),
    };
  return null;
}

// The demo tenant's language: VIBEVN_DEMO_LOCALE when set, otherwise the
// tenant's own (an English template's demo is an English tenant, and its
// pages have their text in "en" only). Vietnamese when Payload is not there.
async function demoLocale(
  env: NodeJS.ProcessEnv,
  fetcher: Fetcher,
): Promise<"vi" | "en"> {
  const set = env.VIBEVN_DEMO_LOCALE?.trim().toLowerCase();
  if (set === "en" || set === "vi") return set;
  const infocomHost = cleanHost(env.VIBEVN_DEMO_INFOCOM_HOST);
  if (!infocomHost) return "vi";
  const lookup = (await getTenantLookup(
    (env.INFOCOM_API_BASE ?? "https://core.infocom.vn").replace(/\/+$/, ""),
    infocomHost,
    { fetcher },
  ).catch(() => null)) as (TenantLookup & { locale?: string }) | null;
  return (lookup?.locale ?? lookup?.defaultLocale) === "en" ? "en" : "vi";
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

export async function siteRoutes(site: Site): Promise<Record<string, string>> {
  if (!site.infocomHost) return defaultRoutes;
  let lookup: TenantLookup | null = null;
  try {
    lookup = await getTenantLookup(site.apiBase, site.infocomHost, {
      tenantId: site.tenantId,
    });
  } catch {
    return defaultRoutes;
  }
  return lookup?.routes && Object.keys(lookup.routes).length
    ? lookup.routes
    : defaultRoutes;
}
