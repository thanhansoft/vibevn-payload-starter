// The home page's H1 when no block can carry it (no about block, no hero
// slide): the business name, for search engines and screen readers only.
import type { SiteData } from "@/lib/data";
import { homeBrand } from "@/lib/home-meta";
import { brandHeadingPlace } from "@/lib/home-seo";

export function HiddenH1({
  blocks,
  data,
}: {
  blocks: { blockType?: string; [key: string]: unknown }[];
  data: SiteData;
}) {
  return brandHeadingPlace(blocks) ? null : (
    <h1 className="sr-only">{homeBrand(data).name}</h1>
  );
}

