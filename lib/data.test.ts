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
  resolveLink,
  withDefaults,
} from "./data";

describe("withDefaults", () => {
  it("keeps localized help text and falls back per blank field", () => {
    expect(withDefaults({}).helpBox).toEqual({ title: null, text: null });
    expect(withDefaults({ helpBox: { title: "  ", text: "문의하기" } }).helpBox)
      .toEqual({ title: null, text: "문의하기" });
  });

  it("uses the template's text when the tenant has none", () => {
    expect(withDefaults({})).toEqual(defaults);
    expect(withDefaults(null)).toEqual(defaults);
    expect(withDefaults({ heroHeadline: "Khoá cũ không còn" })).toEqual(
      defaults,
    );
  });

  it("keeps the customer's values at any depth and drops wrong kinds", () => {
    const content = withDefaults({
      hero: {
        slides: [{ headline: "Sửa máy lạnh", specs: [{ text: "Nhanh" }] }],
      },
      stats: { show: "có", items: [{ value: "500+" }] },
      faq: "không phải object",
      testimonials: { show: true },
      announcementText: "  ",
    });
    expect(content.hero.slides).toHaveLength(defaults.hero.slides.length);
    expect(content.hero.slides[0]!.headline).toBe("Sửa máy lạnh");
    // Missing keys inside a changed item come from the template.
    expect(content.hero.slides[0]!.badge).toBe(defaults.hero.slides[0]!.badge);
    expect(content.hero.slides[0]!.specs.map((spec) => spec.text)).toEqual([
      "Nhanh",
      defaults.hero.slides[0]!.specs[1]!.text,
      defaults.hero.slides[0]!.specs[2]!.text,
    ]);
    expect(content.hero.slides[1]).toEqual(defaults.hero.slides[1]);
    expect(content.stats.show).toBe(defaults.stats.show);
    expect(content.stats.items[0]!.value).toBe("500+");
    expect(content.stats.items[0]!.label).toBe(defaults.stats.items[0]!.label);
    expect(content.faq).toEqual(defaults.faq);
    expect(content.testimonials.show).toBe(true);
    expect(content.announcementText).toBeNull();
  });
});

describe("resolveLink", () => {
  const routes = { contact: "lien-he-ngay", quote: "bao-gia", services: "dv" };

  it("follows the tenant's module paths", () => {
    expect(resolveLink("/lien-he", routes)).toBe("/lien-he-ngay");
    expect(resolveLink("/dich-vu/sua-may", routes)).toBe("/dv/sua-may");
    expect(resolveLink("/bao-gia", routes)).toBe("/bao-gia");
    expect(resolveLink("/gioi-thieu", routes)).toBe("/gioi-thieu");
  });

  it("sends links to missing modules to the contact page", () => {
    expect(resolveLink("/san-pham", routes)).toBe("/lien-he-ngay");
    expect(resolveLink("/san-pham", {})).toBeUndefined();
  });

  it("keeps outside links and drops unsafe ones", () => {
    expect(resolveLink("https://zalo.me/0900", routes)).toBe(
      "https://zalo.me/0900",
    );
    expect(resolveLink("tel:0900", routes)).toBe("tel:0900");
    expect(resolveLink("javascript:alert(1)", routes)).toBeUndefined();
    expect(resolveLink("", routes)).toBeUndefined();
  });
});

describe("navigation", () => {
  const routes = { news: "tin-tuc", services: "dich-vu", contact: "lien-he" };

  it("keeps Payload's header menu as it is, groups without a link", () => {
    const menu = [
      { title: "Trang chủ", url: "/" },
      { title: "Bảng giá", url: "/bang-gia" },
      { title: "Chính sách", url: "/chinh-sach-bao-mat" },
      { title: "Nhóm", url: "#", children: [{ title: "Video", url: "/video" }] },
      { title: "Trống", url: "#" },
    ];
    const nav = navigation(menu, routes);
    expect(nav.map((item) => item.url ?? item.title)).toEqual([
      "/",
      "/bang-gia",
      "/chinh-sach-bao-mat",
      "Nhóm",
    ]);
    expect(nav[3]?.children?.[0]?.url).toBe("/video");
  });

  it("keeps video, project and pricing links when Payload has those modules", () => {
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
      "/video",
      "/bang-gia",
      "/du-an",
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
