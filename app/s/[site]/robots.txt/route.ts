import { loadSite } from "@/lib/data";

export const revalidate = 300;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ site: string }> },
) {
  const data = await loadSite((await params).site);
  const text =
    !data || data.site.demo
      ? "User-agent: *\nDisallow: /\n"
      : `User-agent: *\nAllow: /\n\nSitemap: ${data.site.siteUrl}/sitemap.xml\n`;
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
