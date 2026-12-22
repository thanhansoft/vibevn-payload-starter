import { describe, expect, it } from "vitest";

import {
  fullTitle,
  imageMeta,
  pageMeta,
  seoTitle,
  titleText,
  withOpenGraph,
  siteName,
} from "./seo";

describe("seoTitle", () => {
  it("is undefined without a title", () => {
    expect(seoTitle(undefined, "Hồng Thái Store")).toBeUndefined();
    expect(seoTitle("  ", "Hồng Thái Store")).toBeUndefined();
  });

  it("keeps a title that already names the business as is", () => {
    expect(
      seoTitle("Hồng Thái Store – Sửa điện thoại Đồng Nai", "Hồng Thái Store"),
    ).toEqual({ absolute: "Hồng Thái Store – Sửa điện thoại Đồng Nai" });
    expect(seoTitle("Giới thiệu HỒNG THÁI STORE", "HỒNG THÁI | STORE")).toEqual({
      absolute: "Giới thiệu HỒNG THÁI STORE",
    });
  });

  it("lets the layout add the name to other titles", () => {
    expect(seoTitle("Sửa điện thoại Biên Hòa", "Hồng Thái Store")).toBe(
      "Sửa điện thoại Biên Hòa",
    );
  });
});

describe("pageMeta", () => {
  it("leaves out empty fields", () => {
    expect(pageMeta(null, "A")).toEqual({});
    expect(pageMeta({ title: "", description: " " }, "A")).toEqual({});
  });

  it("takes the customer's SEO fields", () => {
    expect(
      pageMeta({ title: "Về A", description: "Mô tả" }, "A"),
    ).toEqual({ title: { absolute: "Về A" }, description: "Mô tả" });
  });
});

describe("titleText", () => {
  it("matches the browser tab", () => {
    expect(titleText("Dịch vụ", "A")).toBe("Dịch vụ | A");
    expect(titleText({ absolute: "Về A" }, "A")).toBe("Về A");
    expect(titleText(undefined, "A")).toBeUndefined();
  });
});

describe("withOpenGraph", () => {
  it("copies title, description and canonical", () => {
    expect(
      withOpenGraph(
        {
          title: { absolute: "Về A" },
          description: "Mô tả",
          alternates: { canonical: "/gioi-thieu" },
        },
        "A",
      ).openGraph,
    ).toEqual({
      type: "website",
      title: "Về A",
      description: "Mô tả",
      url: "/gioi-thieu",
      siteName: "A",
    });
  });

  it("keeps the page's own openGraph on top", () => {
    const og = withOpenGraph(
      { title: "SP", openGraph: { type: "article", images: ["x.jpg"] } },
      "A",
    ).openGraph as Record<string, unknown>;
    expect(og.type).toBe("article");
    expect(og.images).toEqual(["x.jpg"]);
    expect(og.title).toBe("SP | A");
  });

  it("leaves a page without title alone", () => {
    expect(withOpenGraph({}, "A")).toEqual({});
  });
});

describe("fullTitle", () => {
  it("adds the name the layout template would add", () => {
    expect(fullTitle({ title: "Trang chủ" }, "A").title).toEqual({
      absolute: "Trang chủ | A",
    });
  });

  it("keeps a full title and an empty one", () => {
    expect(fullTitle({ title: { absolute: "Về A" } }, "A").title).toEqual({
      absolute: "Về A",
    });
    expect(fullTitle({}, "A")).toEqual({});
  });
});

describe("meta image", () => {
  const url = "https://cdn.infocom.vn/t/a.png";

  it("reads a URL or a media document", () => {
    expect(imageMeta({ image: url })).toEqual({ openGraph: { images: [url] } });
    expect(imageMeta({ image: { url } })).toEqual({
      openGraph: { images: [url] },
    });
    expect(imageMeta({ image: "" })).toEqual({});
    expect(imageMeta(null)).toEqual({});
  });

  it("gives og:image and a large twitter card", () => {
    const meta = withOpenGraph(
      pageMeta({ title: "Về A", description: "Mô tả", image: url }, "A"),
      "A",
    );
    expect((meta.openGraph as Record<string, unknown>).images).toEqual([url]);
    expect(meta.twitter).toEqual({
      card: "summary_large_image",
      title: "Về A",
      description: "Mô tả",
      images: [url],
    });
  });

  it("adds no twitter card without a picture", () => {
    expect(withOpenGraph({ title: "SP" }, "A").twitter).toBeUndefined();
  });
});

describe("seoTitle with its own ending", () => {
  it("keeps a title that already ends in its own \" | …\"", () => {
    expect(
      seoTitle("생산 역량 | 울트라텍 (ULTRATEK)", "CÔNG TY TNHH ULTRATEK"),
    ).toEqual({ absolute: "생산 역량 | 울트라텍 (ULTRATEK)" });
  });
  it("still adds the name to a plain title", () => {
    expect(seoTitle("Năng lực|sản xuất", "ULTRATEK")).toBe("Năng lực|sản xuất");
  });
});

describe("siteName", () => {
  const shell = {
    branding: { fullName: "CÔNG TY TNHH ULTRATEK", shortName: "울트라텍" },
  } as never;
  it("keeps the legal name in the default language", () => {
    expect(siteName(shell)).toBe("CÔNG TY TNHH ULTRATEK");
    expect(siteName(shell, false)).toBe("CÔNG TY TNHH ULTRATEK");
  });
  it("takes the translated short name in another language", () => {
    expect(siteName(shell, true)).toBe("울트라텍");
  });
  it("falls back to the legal name when there is no short name", () => {
    const only = { branding: { fullName: "ULTRATEK", shortName: " " } } as never;
    expect(siteName(only, true)).toBe("ULTRATEK");
    const none = { branding: { fullName: "", shortName: "UT" } } as never;
    expect(siteName(none)).toBe("UT");
  });
});
