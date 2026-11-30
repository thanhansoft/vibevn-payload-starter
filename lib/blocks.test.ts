import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));

import {
  aboutBlocksFromContent,
  blocksFromContent,
  usableLayout,
} from "./blocks";
import { withDefaults } from "./data";

const content = withDefaults({});

describe("blocksFromContent", () => {
  it("builds the same blocks, in the same order, as VibeVN sends to Payload", () => {
    // apps/api/src/ai-sites/payload-layout.test.ts expects this order.
    expect(blocksFromContent(content).map((block) => block.blockType)).toEqual([
      "hero",
      "stats",
      "featuresList",
      "serviceList",
      "productList",
      "features",
      "timeline",
      "featuresList",
      "faq",
      "newsList",
      "cta",
      "contactForm",
    ]);
  });

  it("adds reviews and the person only when turned on", () => {
    const on = withDefaults({
      testimonials: { show: true },
      personSpotlight: { show: true },
    });
    const types = blocksFromContent(on).map((block) => block.blockType);
    expect(types).toContain("testimonials");
    expect(types).toContain("personSpotlight");
  });

  it("gives the about page the about block, then the values", () => {
    expect(
      aboutBlocksFromContent(content).map((block) => block.blockType),
    ).toEqual(["features", "featuresList"]);
  });
});

describe("usableLayout", () => {
  it("keeps the blocks this template draws, in their order", () => {
    expect(
      usableLayout([
        { blockType: "cta", headline: "A" },
        { blockType: "breadcrumbs" },
        { blockType: "unknownBlock" },
        null,
        "x",
        { blockType: "hero", slides: [] },
      ]).map((block) => block.blockType),
    ).toEqual(["cta", "hero"]);
    expect(usableLayout(undefined)).toEqual([]);
    expect(usableLayout({})).toEqual([]);
  });
});
