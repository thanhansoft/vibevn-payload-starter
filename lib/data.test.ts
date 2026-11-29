import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));

import defaults from "@/vibevn.content.json";

import {
  hasText,
  navigation,
  oldPriceText,
  priceText,
  withDefaults,
} from "./data";

describe("withDefaults", () => {
  it("uses the template's text when the tenant has none", () => {
    expect(withDefaults({})).toEqual(defaults);
    expect(withDefaults(null)).toEqual(defaults);
  });

  it("keeps the customer's values and drops ones of the wrong kind", () => {
    const content = withDefaults({
      heroTitle: "Sửa máy lạnh",
      yearsExperience: "nhiều",
      usp: [{ title: "A" }],
      stats: defaults.stats.map((stat) => ({ ...stat, value: "1" })),
      noticeText: "  ",
    });
    expect(content.heroTitle).toBe("Sửa máy lạnh");
    expect(content.yearsExperience).toBe(defaults.yearsExperience);
    expect(content.usp).toEqual(defaults.usp);
    expect(content.stats.map((stat) => stat.value)).toEqual(["1", "1", "1"]);
    expect(content.noticeText).toBeNull();
  });
});

describe("navigation", () => {
  const routes = { news: "tin-tuc", services: "dich-vu", contact: "lien-he" };

  it("keeps links this template can open (real Infocom header menu)", () => {
    const menu = [
      "/",
      "/gioi-thieu",
      "/san-pham",
      "/bang-gia",
      "/tin-tuc",
      "/dich-vu",
      "/video",
      "/lien-he",
    ].map((url) => ({ title: url, url }));
    expect(navigation(menu, routes).map((item) => item.url)).toEqual([
      "/",
      "/gioi-thieu",
      "/tin-tuc",
      "/dich-vu",
      "/lien-he",
    ]);
  });

  it("leaves out modules the template has no pages for", () => {
    const all = {
      ...routes,
      products: "san-pham",
      videos: "video",
      pricing: "bang-gia",
      projects: "du-an",
    };
    const menu = [
      "/",
      "/san-pham",
      "/video",
      "/bang-gia",
      "/du-an",
      "/tin-tuc",
    ].map((url) => ({ title: url, url }));
    expect(navigation(menu, all).map((item) => item.url)).toEqual([
      "/",
      "/san-pham",
      "/tin-tuc",
    ]);
  });

  it("builds a menu from the modules when Payload has none", () => {
    expect(navigation([], routes).map((item) => item.url)).toEqual([
      "/",
      "/gioi-thieu",
      "/dich-vu",
      "/tin-tuc",
      "/lien-he",
    ]);
  });
});

describe("products and pages", () => {
  it("shows VND prices, Payload's text, or Liên hệ", () => {
    expect(priceText({ pricing: { price: 1500000 } })).toBe("1.500.000 ₫");
    expect(
      priceText({ pricing: { price: null }, displayPrice: "Từ 2 triệu" }),
    ).toBe("Từ 2 triệu");
    expect(priceText({})).toBe("Liên hệ");
    expect(
      oldPriceText({ pricing: { price: 1500000, originalPrice: 1800000 } }),
    ).toBe("1.800.000 ₫");
    expect(
      oldPriceText({ pricing: { price: 1500000, originalPrice: 1000000 } }),
    ).toBeUndefined();
  });

  it("knows an empty page from one with text", () => {
    expect(hasText(null)).toBe(false);
    expect(
      hasText({ root: { children: [{ type: "paragraph", children: [] }] } }),
    ).toBe(false);
    expect(
      hasText({
        root: {
          children: [
            {
              type: "paragraph",
              children: [{ type: "text", text: "Xin chào" }],
            },
          ],
        },
      }),
    ).toBe(true);
  });
});
