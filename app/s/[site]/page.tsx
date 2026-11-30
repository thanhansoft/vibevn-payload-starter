import { notFound } from "next/navigation";

import { PageBlocks } from "@/components/page-blocks";
import { blocksFromContent, usableLayout } from "@/lib/blocks";
import { loadSite } from "@/lib/data";

export const revalidate = 60;

// The home page is the business's own blocks on Payload (reordered, added and
// removed in Payload's admin), or, for sites made before page blocks, the
// same blocks built from the template's text.
export default async function Home({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const data = await loadSite((await params).site);
  if (!data) notFound();
  const page = await data.client
    .getPage("home", data.site.locale)
    .catch(() => null);
  const layout = usableLayout(page?.layout);
  const blocks = layout.length ? layout : blocksFromContent(data.content);
  return (
    <main id="main-content">
      <PageBlocks blocks={blocks} data={data} aboutHref="/gioi-thieu" />
    </main>
  );
}
