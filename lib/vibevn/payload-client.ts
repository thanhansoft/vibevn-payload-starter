// Server-only reader of Payload's (Infocom) public API for one tenant.
//
// - Every request is tagged `tenant:<id>` and kept by Next for 60 s (ISR);
//   VibeVN's webhook drops the tag when the customer publishes a change.
// - 5 s timeout. On an error or timeout the last good answer is returned, so
//   a Payload hiccup never takes the site down once it has been seen once.
// - 404 means "not there" (null), never an error.
//
// Shapes follow the real JSON of core.infocom.vn (tenant 6b0b9cfa…, 2026-11-29);
// only the fields the template uses are typed.

export type Json =
  null | boolean | number | string | Json[] | { [key: string]: Json };

export interface MediaRef {
  url?: string;
  alt?: string;
  width?: number;
  height?: number;
  sizes?: Record<string, { url?: string; width?: number; height?: number }>;
}

export interface TenantLookup {
  tenantId: string | null;
  status?: string;
  defaultLocale?: string;
  supportedLocales?: string[];
  // Module -> its URL slug, enabled modules only: { news: "tin-tuc", ... }.
  routes?: Record<string, string>;
  // The same per language: { vi: { products: "san-pham" }, ko: { products:
  // "products" } }. A language without its own roots has the default's.
  routesByLocale?: Record<string, Record<string, string>>;
  disabledRoutes?: string[];
  externalFrontendUrl?: string | null;
}

export interface MenuItem {
  title: string;
  url?: string;
  linkType?: string;
  newTab?: boolean;
  children?: MenuItem[];
}

export interface ContactInfo {
  companyName?: string;
  address?: string;
  hotline?: string;
  phone?: string;
  email?: string;
  zalo?: string;
  workingHours?: string;
  taxCode?: string;
  // Form labels Payload keeps per tenant and language.
  title?: string;
  labelName?: string;
  labelEmail?: string;
  labelPhone?: string;
  labelMessage?: string;
  btnSubmit?: string;
  successTitle?: string;
  errorMsg?: string;
}

export interface Shell {
  tenantId: string;
  locale: string;
  branding: {
    logoUrl: string | null;
    fullName: string;
    shortName: string;
    fallbackInitials: string;
    slogan: string;
    // "Ẩn tên thương hiệu bên cạnh logo" and "Nền phía sau logo"
    // (none | plate | white); see components/brand.tsx.
    hideBrandName?: boolean;
    logoBackdrop?: string;
  };
  // secondaryColor may be "auto" (derive from the primary).
  themeSettings: {
    primaryColor?: string;
    secondaryColor?: string;
    tertiaryColor?: string;
  };
  // Payload's "Bố cục Chân trang (Footer Builder)": footerBrand holds
  // "Đoạn mô tả ngắn" (description).
  footerLayout?: Array<{ blockType?: string; description?: string | null }> | null;
  footerData: {
    // The short text under the footer logo, translated per language.
    description?: string | null;
    socialLinks?: Array<{ platform?: string; url?: string }>;
  } | null;
  menus: {
    header: MenuItem[];
    headerTop: MenuItem[];
    headerRight: MenuItem[];
    footer: MenuItem[];
  };
  dictionary: {
    contact?: ContactInfo;
    viewDetail?: string;
    viewAll?: string;
    noRecord?: string;
  };
  moduleConfigs: Record<
    string,
    {
      label?: string;
      slug?: string;
      // Products only: the shop (cart and orders) and its money settings.
      enableShop?: boolean;
      cartSlug?: string;
      vatRate?: number;
      shippingFee?: number;
    } | null
  >;
  // Keywords visitors searched for most (Payload's search trends).
  popularKeywords?: string[];
  // Payload's floating contact button settings.
  contactFAB?: { enabled?: boolean } | null;
}

export interface CustomData<T> {
  locale?: string | null;
  tenantId: string;
  format: string | null;
  template: string | null;
  data: T;
  updatedAt: string | null;
}

export interface Doc {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content?: Json;
  image?: MediaRef | null;
  publishedDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  meta?: {
    title?: string;
    description?: string;
    image?: MediaRef | string | null;
  };
  pageContent?: Json;
  category?: Array<Doc | string> | null;
  // Products (simple products from provision): prices in VND, empty = "Liên hệ".
  shortDescription?: string | null;
  pricing?: {
    price?: number | null;
    originalPrice?: number | null;
    // instock | outstock | preorder
    status?: string | null;
    badge?: string | null;
  } | null;
  displayPrice?: string | null;
  gallery?: Array<{ image?: MediaRef | null; caption?: string | null }> | null;
  features?: Array<{ text?: string | null }> | null;
  isFeatured?: boolean | null;
  isBestSeller?: boolean | null;
  // Products with options (type "variable"): each combination is a variant
  // with its own price; stock 0 = sold out, null = in stock.
  type?: "simple" | "variable" | null;
  attributes?: Array<{
    name?: string | null;
    values?: Array<{ value?: string | null }> | null;
  }> | null;
  variants?: Array<{
    name?: string | null;
    options?: Record<string, string> | null;
    price?: number | null;
    stock?: number | null;
    sku?: string | null;
    image?: MediaRef | null;
  }> | null;
  // Videos: the link the customer pasted; Payload finds the platform, id and
  // thumbnail when it saves.
  urlOrCode?: string | null;
  platform?: string | null;
  aspectRatio?: string | null;
  videoId?: string | null;
  thumbnailUrl?: string | null;
  // Projects ("Dự án / Công trình").
  client?: string | null;
  location?: string | null;
  year?: string | number | null;
  area?: string | null;
  projectType?: string | null;
  solutions?: string[] | null;
}

export interface FindResult<T = Doc> {
  docs: T[];
  totalDocs: number;
  totalPages: number;
  page: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PageResponse {
  meta?: { title?: string; description?: string; image?: string };
  pageContent?: Json;
  // The page's blocks ({ blockType, ... }); media fields come as objects.
  layout?: Array<{ blockType: string } & Record<string, unknown>>;
  // "beforeLayout" or "afterLayout": where pageContent goes among the blocks.
  pageContentPosition?: string;
  // The page's trail, the last one being the page ({ label, url }).
  breadcrumbs?: Array<{ label?: string; url?: string }>;
  updatedAt?: string;
}

export type Fetcher = (
  url: string,
  init?: RequestInit & { next?: unknown },
) => Promise<Response>;

export interface ClientOptions {
  apiBase: string;
  tenantId: string;
  fetcher?: Fetcher;
  timeoutMs?: number;
  revalidate?: number;
}

export class PayloadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PayloadError";
  }
}

// Shared by every route bundle of the server process.
const state = globalThis as typeof globalThis & {
  __vibevnLastGood?: Map<string, unknown>;
  __vibevnRevision?: Map<string, string>;
};
const lastGood = (state.__vibevnLastGood ??= new Map<string, unknown>());
const revisions = (state.__vibevnRevision ??= new Map<string, string>());
const maxRemembered = 5_000;

export const tenantTag = (tenantId: string) => `tenant:${tenantId}`;

// After a webhook: ask Payload with ?rev=<sentAt> so no CDN copy older than
// the change is served.
export function setRevision(tenantId: string, revision: string) {
  revisions.set(tenantId, revision.slice(0, 40));
  // Drop last-good custom data for every locale, including the default URL.
  const path = `/api/public/tenant/${encodeURIComponent(tenantId)}/custom-data?`;
  for (const key of lastGood.keys()) {
    if (key.includes(path)) lastGood.delete(key);
  }
}

export function forgetCache() {
  lastGood.clear();
  revisions.clear();
}

function remember(key: string, value: unknown) {
  if (lastGood.size >= maxRemembered && !lastGood.has(key)) {
    const oldest = lastGood.keys().next().value;
    if (oldest !== undefined) lastGood.delete(oldest);
  }
  lastGood.set(key, value);
}

export const tenantWhere = (
  tenantId: string,
  ...more: Record<string, unknown>[]
) =>
  more.length
    ? { and: [{ tenant: { equals: tenantId } }, ...more] }
    : { tenant: { equals: tenantId } };

export function createPayloadClient(options: ClientOptions) {
  const base = options.apiBase.replace(/\/+$/, "");
  const fetcher: Fetcher =
    options.fetcher ?? ((url, init) => fetch(url, init as RequestInit));
  const timeoutMs = options.timeoutMs ?? 5_000;
  const revalidate = options.revalidate ?? 60;
  const { tenantId } = options;
  const tags = [tenantTag(tenantId)];

  async function get<T>(
    path: string,
    query: Record<string, string | number | undefined> = {},
  ) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query))
      if (value !== undefined && value !== "") params.set(key, String(value));
    // The cache key leaves out the revision: an answer stays "last good" across it.
    const key = `${base}${path}?${params}`;
    const revision = revisions.get(tenantId);
    if (revision) params.set("rev", revision);
    const url = `${base}${path}${params.size ? `?${params}` : ""}`;
    try {
      const response = await fetcher(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        next: { revalidate, tags },
      });
      if (response.status === 404) return null;
      if (!response.ok)
        throw new PayloadError(
          `Payload answered ${response.status} for ${path}`,
          response.status,
        );
      const body = (await response.json()) as T;
      remember(key, body);
      return body;
    } catch (error) {
      if (lastGood.has(key)) return lastGood.get(key) as T;
      throw error;
    }
  }

  const t = encodeURIComponent(tenantId);
  return {
    tenantId,

    getShell: (locale = "vi") =>
      get<Shell>(`/api/public/tenant/${t}/shell`, { locale }),

    getPage: (slug: string, locale = "vi") =>
      get<PageResponse>(`/api/public/tenant/${t}/page`, { locale, slug }),

    getCustomData: <T = Record<string, Json>>(locale?: string) =>
      get<CustomData<T>>(`/api/public/tenant/${t}/custom-data`, { locale }),

    // Free query on a public collection, always limited to this tenant.
    find: <T = Doc>(
      collection: string,
      query: {
        where?: Record<string, unknown>;
        sort?: string;
        limit?: number;
        page?: number;
        locale?: string;
      } = {},
    ) =>
      get<FindResult<T>>("/api/public/find", {
        collection,
        where: JSON.stringify(
          query.where
            ? tenantWhere(tenantId, query.where)
            : tenantWhere(tenantId),
        ),
        sort: query.sort,
        limit: query.limit,
        page: query.page,
        locale: query.locale ?? "vi",
      }),

    // A module's own page (contact, quote…): its blocks hold the form the
    // customer configures in the admin (formFields).
    getModulePage: (module: string, locale = "vi") =>
      get<ModulePage>(`/api/public/tenant/${t}/${encodeURIComponent(module)}`, {
        locale,
      }),

    // Site search across products, news, services and pages.
    search: (q: string, locale = "vi") =>
      get<SearchResult>(`/api/public/tenant/${t}/search`, {
        q: q.slice(0, 100),
        locale,
      }),
  };
}

// A form the customer configures in Payload (contact, quote).
export interface FormField {
  name: string;
  label?: string;
  type?: "text" | "email" | "tel" | "number" | "textarea" | "date" | "select";
  width?: "half" | "full";
  required?: boolean;
  placeholder?: string;
  options?: Array<{ label?: string; value?: string } | string>;
}

export interface ModulePage {
  layout?: Array<{
    blockType: string;
    title?: string;
    formFields?: FormField[];
    submitText?: string;
    showMap?: boolean;
    selectedProductsTitle?: string;
    selectedProductsEmptyText?: string;
    [key: string]: unknown;
  }>;
}

export interface SearchResult {
  products?: Doc[];
  news?: Doc[];
  services?: Doc[];
  pages?: Doc[];
  total?: number;
}

export type PayloadClient = ReturnType<typeof createPayloadClient>;

// Module routes (enabled modules only) and status, by the tenant's Infocom
// host (xxx.infocom.vn). Tagged with the tenant too when it is known, so a
// module switched on or off shows after the webhook.
export async function getTenantLookup(
  apiBase: string,
  host: string,
  options: { tenantId?: string; fetcher?: Fetcher } = {},
): Promise<TenantLookup | null> {
  const base = apiBase.replace(/\/+$/, "");
  const key = `${base}/api/public/tenant?host=${host}`;
  const fetcher: Fetcher =
    options.fetcher ?? ((url, init) => fetch(url, init as RequestInit));
  try {
    const response = await fetcher(
      `${base}/api/public/tenant?host=${encodeURIComponent(host)}`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(5_000),
        next: {
          revalidate: 60,
          tags: [
            `infocom-host:${host}`,
            ...(options.tenantId ? [tenantTag(options.tenantId)] : []),
          ],
        },
      },
    );
    if (response.status === 404) return null;
    if (!response.ok)
      throw new PayloadError(
        `Payload answered ${response.status} for the tenant lookup`,
        response.status,
      );
    const body = (await response.json()) as TenantLookup;
    if (!body.tenantId) return null;
    remember(key, body);
    return body;
  } catch (error) {
    if (lastGood.has(key)) return lastGood.get(key) as TenantLookup;
    throw error;
  }
}
