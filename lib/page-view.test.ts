import { describe, expect, it } from "vitest";

import { pageHasContent, pageTitle } from "./page-view";

const text = (words: string) => ({
  root: {
    type: "root",
    children: [
      { type: "paragraph", children: [{ type: "text", text: words }] },
    ],
  },
});

describe("pageHasContent", () => {
  it("takes a page made only of blocks", () => {
    expect(
      pageHasContent({ layout: [{ blockType: "features", content: {} }] }),
    ).toBe(true);
  });
  it("takes a policy page written as text", () => {
    expect(
      pageHasContent({ pageContent: text("Chính sách bảo mật của chúng tôi") }),
    ).toBe(true);
  });
  it("turns down an empty page and blocks the template cannot draw", () => {
    expect(pageHasContent({})).toBe(false);
    expect(pageHasContent({ layout: [{ blockType: "nope" }], pageContent: text("") })).toBe(false);
  });
});

describe("pageTitle", () => {
  it("takes the document's title first", () => {
    expect(
      pageTitle({ meta: { title: "생산 역량 | ULTRATEK" } }, "생산 역량", "x"),
    ).toBe("생산 역량");
  });
  it("then the page's breadcrumb", () => {
    expect(
      pageTitle(
        { breadcrumbs: [{ label: "생산 역량", url: "/production-capabilities" }] },
        undefined,
        "production-capabilities",
      ),
    ).toBe("생산 역량");
  });
  it("then the SEO title without its ending, then the address", () => {
    expect(
      pageTitle({ meta: { title: "Năng lực sản xuất | ULTRATEK" } }, "", "x"),
    ).toBe("Năng lực sản xuất");
    expect(pageTitle({}, undefined, "nang-luc-san-xuat")).toBe(
      "nang-luc-san-xuat",
    );
  });
});
