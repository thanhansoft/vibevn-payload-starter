// A page is a list of Payload blocks ({ blockType, ...fields }). Sites made
// with page blocks get them from Payload (the business reorders, adds and
// removes them in Payload's admin); older sites get the same blocks built
// from the template's own text (custom-data), so both look the same.
import type { Content } from "@/lib/data";

export type PageBlock = { blockType: string } & Record<string, any>;

// Block types this template draws; others are skipped.
export const drawnBlocks = new Set([
  "hero",
  "stats",
  "featuresList",
  "features",
  "serviceList",
  "personSpotlight",
  "productList",
  "timeline",
  "testimonials",
  "faq",
  "newsList",
  "cta",
  "contactForm",
  "richText",
]);

export function usableLayout(layout: unknown): PageBlock[] {
  return Array.isArray(layout)
    ? layout.filter(
        (block): block is PageBlock =>
          !!block &&
          typeof block === "object" &&
          typeof block.blockType === "string" &&
          drawnBlocks.has(block.blockType),
      )
    : [];
}

// The same mapping VibeVN uses when it makes the site
// (apps/api/src/ai-sites/payload-layout.ts), with the template's own image
// paths kept as they are.
export function blocksFromContent(content: Content): PageBlock[] {
  const blocks: PageBlock[] = [];
  const slides = content.hero.slides.filter((slide) => slide.headline);
  if (slides.length) blocks.push({ blockType: "hero", slides });
  if (content.stats.show)
    blocks.push({ blockType: "stats", items: content.stats.items });
  blocks.push({ blockType: "featuresList", ...content.features });
  blocks.push({ blockType: "serviceList", ...content.serviceList });
  if (content.personSpotlight.show)
    blocks.push({
      blockType: "personSpotlight",
      ...content.personSpotlight,
      avatarImage: content.personSpotlight.avatarImage,
      contactButtons: {
        customButtonText: content.personSpotlight.buttonText,
        customButtonLink: content.personSpotlight.buttonLink,
      },
    });
  blocks.push({ blockType: "productList", ...content.productList });
  blocks.push({
    blockType: "features",
    layout: "split_left",
    content: {
      tagline: content.about.tagline,
      title: content.about.title,
      description: content.about.description,
    },
    images: content.about.image ? [{ image: content.about.image }] : [],
    floatingBadge: {
      show: Boolean(content.about.badgeText),
      line1: content.about.badgeText,
      line2: "",
    },
    aboutLink: true,
  });
  blocks.push({
    blockType: "timeline",
    tagline: content.process.tagline,
    headline: content.process.title,
    milestones: content.process.items.map((item, index) => ({
      year: String(index + 1).padStart(2, "0"),
      title: item.title,
      content: item.desc,
    })),
  });
  blocks.push({
    blockType: "featuresList",
    tagline: content.audience.tagline,
    title: content.audience.title,
    items: content.audience.items.map((item) => ({
      icon: "people",
      title: item.label,
      desc: "",
    })),
    compact: true,
  });
  if (content.testimonials.show)
    blocks.push({ blockType: "testimonials", ...content.testimonials });
  blocks.push({ blockType: "faq", ...content.faq });
  blocks.push({ blockType: "newsList", ...content.newsList });
  blocks.push({
    blockType: "cta",
    ...content.cta,
    links: [
      {
        label: content.cta.primaryLabel,
        url: content.cta.primaryLink,
        type: "primary",
      },
      {
        label: content.cta.secondaryLabel,
        url: content.cta.secondaryLink,
        type: "secondary",
      },
    ],
  });
  blocks.push({ blockType: "contactForm", ...content.contactSection });
  return blocks;
}

// The about page: the about block, then the values.
export function aboutBlocksFromContent(content: Content): PageBlock[] {
  const blocks = blocksFromContent(content);
  const about = blocks.find((block) => block.blockType === "features");
  const values = blocks.find((block) => block.blockType === "featuresList");
  return [about, values]
    .filter((block): block is PageBlock => !!block)
    .map((block) => ({ ...block, aboutLink: false }));
}
