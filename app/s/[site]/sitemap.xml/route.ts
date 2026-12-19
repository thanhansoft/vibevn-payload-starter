import { loadSite } from "@/lib/data";

export const revalidate = 300;

const escape = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// This site's own sitemap (Infocom's sitemap stays empty for it).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const data = await loadSite((await params).site);
  if (!data || data.site.demo)
    return new Response("Not found", { status: 404 });
  const { site, routes, client, policies } = data;
  const urls: Array<{ path: string; lastmod?: string }> = [
    { path: "/" },
    { path: "/gioi-thieu" },
  ];
  if (routes.contact) urls.push({ path: `/${routes.contact}` });
  if (routes.pricing) {
    // The pricing page answers only once the customer has a table.
    const tables = await client
      .find("pricing-tables", { limit: 1, locale: site.locale })
      .catch(() => null);
    if (tables?.docs.length) urls.push({ path: `/${routes.pricing}` });
  }
  for (const page of policies) urls.push({ path: `/${page.slug}` });
  for (const [module, collection] of [
    ["services", "services"],
    ["products", "products"],
    ["news", "news-posts"],
    ["videos", "videos"],
    ["projects", "projects"],
  ] as const) {
    const base = routes[module];
    if (!base) continue;
    urls.push({ path: `/${base}` });
    const list = await client
      .find(collection, { limit: 500, sort: "-updatedAt", locale: site.locale })
      .catch(() => null);
    for (const doc of list?.docs ?? [])
      urls.push({
        path: `/${base}/${doc.slug}`,
        ...(doc.updatedAt ? { lastmod: doc.updatedAt } : {}),
      });
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) =>
      `  <url><loc>${escape(`${site.siteUrl}${url.path === "/" ? "/" : url.path}`)}</loc>${url.lastmod ? `<lastmod>${escape(url.lastmod)}</lastmod>` : ""}</url>`,
  )
  .join("\n")}
</urlset>
`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
