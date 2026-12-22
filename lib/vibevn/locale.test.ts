import { describe, expect, it } from "vitest";

import { sitePath } from "./host";
import {
  languageName,
  localizeHref,
  moduleFinder,
  pickLanguage,
  splitSiteParam,
  withPrefix,
  searchPath,
} from "./locale";

describe("the language segment in the path", () => {
  const host = "che-tao-may-ultratek-3.vibevn.app";

  it("goes into the site segment when it looks like a language", () => {
    expect(sitePath(host, "/ko")).toBe(`/s/${host}~ko`);
    expect(sitePath(host, "/ko/products/may-a")).toBe(
      `/s/${host}~ko/products/may-a`,
    );
    expect(sitePath(host, "/zh-CN/news")).toBe(`/s/${host}~zh-CN/news`);
  });

  it("leaves ordinary paths alone", () => {
    expect(sitePath(host, "/")).toBe(`/s/${host}`);
    expect(sitePath(host, "/san-pham/may-a")).toBe(`/s/${host}/san-pham/may-a`);
    for (const path of ["/tim-kiem", "/bao-gia", "/tin-tuc", "/dich-vu"])
      expect(sitePath(host, path)).toBe(`/s/${host}${path}`);
  });

  it("lets an already rewritten path through, and no other host's", () => {
    expect(sitePath(host, `/s/${host}~ko/products`)).toBeUndefined();
    expect(sitePath(host, `/s/${host}/san-pham`)).toBeUndefined();
    expect(sitePath(host, "/s/other.vibevn.app~ko/products")).toBe(
      `/s/${host}/s/other.vibevn.app~ko/products`,
    );
  });

  it("is read back from the site segment", () => {
    expect(splitSiteParam(`${host}~ko`)).toEqual({ host, lang: "ko" });
    expect(splitSiteParam(host)).toEqual({ host });
    expect(splitSiteParam(`${host}~not a code`)).toEqual({ host });
  });
});

describe("pickLanguage", () => {
  it("takes a supported language other than the default, with its prefix", () => {
    expect(pickLanguage("ko", "vi", ["vi", "ko"])).toEqual({
      locale: "ko",
      defaultLocale: "vi",
      locales: ["vi", "ko"],
      prefix: "/ko",
    });
    expect(pickLanguage("KO", "vi", ["vi", "ko"]).locale).toBe("ko");
  });

  it("shows the default language with no prefix", () => {
    expect(pickLanguage(undefined, "vi", ["vi", "ko"])).toEqual({
      locale: "vi",
      defaultLocale: "vi",
      locales: ["vi", "ko"],
      prefix: "",
    });
  });

  it("gives back a segment that is not one of the site's languages", () => {
    // /fr on a vi+ko site, /vi (the default has no prefix), /tv on a
    // Vietnamese-only site: plain paths, answered as before (404 or a page).
    expect(pickLanguage("fr", "vi", ["vi", "ko"])).toMatchObject({
      locale: "vi",
      prefix: "",
      extra: "fr",
    });
    expect(pickLanguage("vi", "vi", ["vi", "ko"]).extra).toBe("vi");
    expect(pickLanguage("tv", "vi", ["vi"])).toMatchObject({
      locale: "vi",
      locales: ["vi"],
      extra: "tv",
    });
  });

  it("works with no lookup (one language) and keeps codes from the tenant", () => {
    expect(pickLanguage(undefined, "vi", undefined).locales).toEqual(["vi"]);
    expect(pickLanguage("ja", "en", ["en", "ja", "ja", "bad code"])).toMatchObject(
      { locale: "ja", locales: ["en", "ja"], prefix: "/ja" },
    );
  });
});

describe("links with the language prefix", () => {
  it("prefixes site links only", () => {
    expect(withPrefix("/ko", "/")).toBe("/ko");
    expect(withPrefix("/ko", "/products/a")).toBe("/ko/products/a");
    expect(withPrefix("/ko", "/tim-kiem?q=a")).toBe("/ko/tim-kiem?q=a");
    expect(withPrefix("/ko", "/?q=a")).toBe("/ko?q=a");
    expect(withPrefix("/ko", "/ko/products")).toBe("/ko/products");
    expect(withPrefix("/ko", "https://zalo.me/1")).toBe("https://zalo.me/1");
    expect(withPrefix("/ko", "//cdn.x/a.png")).toBe("//cdn.x/a.png");
    expect(withPrefix("/ko", "tel:0900")).toBe("tel:0900");
    expect(withPrefix("/ko", "#lien-he")).toBe("#lien-he");
    expect(withPrefix("", "/san-pham")).toBe("/san-pham");
  });

  const byLocale = {
    vi: { products: "san-pham", contact: "lien-he", about: "gioi-thieu" },
    ko: { products: "products", contact: "contact", about: "gioi-thieu" },
  };
  const moduleOf = moduleFinder(byLocale, { "dich-vu": "services" });
  const korean = {
    prefix: "/ko",
    locales: ["vi", "ko"],
    routes: byLocale.ko,
    moduleOf,
  };

  it("moves a menu link to the language's module root", () => {
    expect(localizeHref("/san-pham/may-rua-a", korean)).toBe(
      "/ko/products/may-rua-a",
    );
    expect(localizeHref("/lien-he", korean)).toBe("/ko/contact");
    expect(localizeHref("/", korean)).toBe("/ko");
    expect(localizeHref("/gioi-thieu", korean)).toBe("/ko/gioi-thieu");
    expect(localizeHref("/chinh-sach-bao-mat", korean)).toBe(
      "/ko/chinh-sach-bao-mat",
    );
    // Already in a language, or outside the site: left as it is.
    expect(localizeHref("/ko/products", korean)).toBe("/ko/products");
    expect(localizeHref("https://a.vn/san-pham", korean)).toBe(
      "https://a.vn/san-pham",
    );
  });

  it("changes nothing on the default language", () => {
    const vietnamese = { ...korean, prefix: "", routes: byLocale.vi };
    for (const href of ["/", "/san-pham/a", "/san-pham/", "/lien-he?x=1", "/x"])
      expect(localizeHref(href, vietnamese)).toBe(href);
    expect(localizeHref("/products/a", vietnamese)).toBe("/san-pham/a");
  });

  it("knows a module by any language's root, then the fallback table", () => {
    expect(moduleOf("products")).toBe("products");
    expect(moduleOf("san-pham")).toBe("products");
    expect(moduleOf("dich-vu")).toBe("services");
    expect(moduleOf("khong-co")).toBeUndefined();
  });
});

describe("languageName", () => {
  it("names each language in itself", () => {
    expect(languageName("vi")).toBe("Tiếng Việt");
    expect(languageName("ko")).toBe("한국어");
    expect(languageName("en")).toBe("English");
  });
});

describe("searchPath", () => {
  it("keeps /tim-kiem in Vietnamese and /search in every other language", () => {
    expect(searchPath("vi")).toBe("/tim-kiem");
    expect(searchPath("VI")).toBe("/tim-kiem");
    expect(searchPath("ko")).toBe("/search");
    expect(searchPath("en")).toBe("/search");
    expect(withPrefix("/ko", searchPath("ko"))).toBe("/ko/search");
    expect(withPrefix("", searchPath("en"))).toBe("/search");
  });
});
