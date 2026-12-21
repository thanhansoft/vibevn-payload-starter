import { describe, expect, it } from "vitest";

import {
  configHours,
  footerBlurb,
  localHours,
  phoneNumbers,
} from "./contact-facts";

describe("footerBlurb", () => {
  const block = [{ blockType: "footerMenu" }, { blockType: "footerBrand", description: " Khối " }];
  it("prefers the footer builder's block in the default language", () => {
    expect(footerBlurb({ footerLayout: block, footerData: { description: "Dịch" } }, true)).toBe("Khối");
  });
  it("prefers the translation in another language", () => {
    expect(footerBlurb({ footerLayout: block, footerData: { description: "번역" } }, false)).toBe("번역");
  });
  it("falls back to the other source when one is empty", () => {
    expect(footerBlurb({ footerLayout: block, footerData: { description: " " } }, false)).toBe("Khối");
    expect(footerBlurb({ footerLayout: [], footerData: { description: "Dịch" } }, true)).toBe("Dịch");
  });
  it("is absent when neither has text", () => {
    expect(footerBlurb({ footerLayout: null, footerData: null }, true)).toBeUndefined();
  });
});

describe("phoneNumbers", () => {
  it("shows the hotline first, then a different phone", () => {
    expect(phoneNumbers({ hotline: "0962783986", phone: "0981261113" })).toEqual([
      "0962783986",
      "0981261113",
    ]);
  });
  it("shows one number when both are the same written differently", () => {
    expect(phoneNumbers({ hotline: "0962 783 986", phone: "0962.783.986" })).toEqual([
      "0962 783 986",
    ]);
  });
  it("uses whichever one exists", () => {
    expect(phoneNumbers({ phone: "0981261113" })).toEqual(["0981261113"]);
    expect(phoneNumbers({ hotline: "0962783986", phone: "" })).toEqual(["0962783986"]);
    expect(phoneNumbers({})).toEqual([]);
  });
});

describe("working hours", () => {
  const layout = [
    { blockType: "breadcrumbs" },
    { blockType: "contactForm", businessHours: "월–토 08:00–18:00" },
  ];
  it("reads the contact form block's hours", () => {
    expect(configHours(layout)).toBe("월–토 08:00–18:00");
    expect(configHours([{ blockType: "contactForm", businessHours: "" }])).toBeUndefined();
    expect(configHours(undefined)).toBeUndefined();
  });
  it("keeps the shared hours in the default language", () => {
    expect(localHours(true, "월–토", "Thứ Hai – Thứ Bảy")).toBe("Thứ Hai – Thứ Bảy");
  });
  it("uses the translated hours in another language, else the shared ones", () => {
    expect(localHours(false, "월–토", "Thứ Hai – Thứ Bảy")).toBe("월–토");
    expect(localHours(false, undefined, "Thứ Hai – Thứ Bảy")).toBe("Thứ Hai – Thứ Bảy");
  });
});
