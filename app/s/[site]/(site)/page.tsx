import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageBlocks } from "@/components/page-blocks";
import { blocksFromContent, usableLayout } from "@/lib/blocks";
import { loadSite } from "@/lib/data";
import { fullTitle, siteName, withOpenGraph } from "@/lib/seo";
import { languageAlternates } from "@/lib/alternates";
import { prefixOf } from "@/lib/vibevn/locale";
import SubPage, {
  generateMetadata as subPageMetadata,
} from "./[...slug]/page";
import { HiddenH1 } from "@/components/home-h1";
import { homeBrand, homeMeta } from "@/lib/home-meta";
import { withBrand } from "@/lib/home-seo";

export const revalidate = 60;

// The home page's own SEO fields (Payload Pages, slug "home") win over the
// layout's name + slogan and hero text.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ site: string }>;
}): Promise<Metadata> {
  const { site: host } = await params;
  const data = await loadSite(host);
  if (!data) return {};
  // "/tv" (looks like a language, is not one of this site's): a page.
  if (data.extra)
    return subPageMetadata({
      params: Promise.resolve({ site: host, slug: [] }),
    });
  const homes = Object.fromEntries(
    data.site.locales.map((code) => [
      code,
      prefixOf(code, data.site.defaultLocale) || "/",
    ]),
  );
  const page = await data.client
    .getPage("home", data.site.locale)
    .catch(() => null);
  const name = siteName(data.shell, data.site.locale !== data.site.defaultLocale);
  return withOpenGraph(
    fullTitle(
      { alternates: languageAlternates(data, data.site.prefix || "/", homes), ...homeMeta(data, page, name) },
      name,
    ),
    name,
  );
}

// The home page is the business's own blocks on Payload (reordered, added and
// removed in Payload's admin), or, for sites made before page blocks, the
// same blocks built from the template's text.
export default async function Home({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const { site: host } = await params;
  const data = await loadSite(host);
  if (!data) notFound();
  if (data.extra)
    return SubPage({ params: Promise.resolve({ site: host, slug: [] }) });
  const page = await data.client
    .getPage("home", data.site.locale)
    .catch(() => null);
  const layout = usableLayout(page?.layout);
  const blocks = layout.length ? layout : blocksFromContent(data.content);
  return (
    <main id="main-content">
      <HiddenH1 blocks={blocks} data={data} />
      <PageBlocks blocks={withBrand(blocks, homeBrand(data))} data={data} aboutHref="/gioi-thieu" />
    </main>
  );
}
