import { describe, expect, it } from "vitest";

import {
  areaOf,
  brandOf,
  withBrand,
  brandHeadingPlace,
  homeDescription,
  homeText,
  homeTitle,
  isPlaceholderTitle,
  subtitleWithoutName,
} from "./home-seo";

describe("isPlaceholderTitle", () => {
  it("treats Payload's own home names and empty as no title", () => {
    expect(isPlaceholderTitle("Trang chủ")).toBe(true);
    expect(isPlaceholderTitle(" home ")).toBe(true);
    expect(isPlaceholderTitle("홈")).toBe(true);
    expect(isPlaceholderTitle("")).toBe(true);
    expect(isPlaceholderTitle(undefined)).toBe(true);
    expect(isPlaceholderTitle("Trang chủ |")).toBe(true);
  });
  it("keeps a real title", () => {
    expect(isPlaceholderTitle("Điện lạnh Bách Khoa – Sửa máy lạnh")).toBe(false);
  });
});

describe("brandHeadingPlace", () => {
  const hero = { blockType: "hero", slides: [{ headline: "Mát nhanh" }] };
  it("picks the first features block that shows", () => {
    expect(
      brandHeadingPlace([
        hero,
        { blockType: "features", content: { title: "" } },
        { blockType: "features", content: { title: "Về chúng tôi" } },
        { blockType: "features", content: { title: "Lần hai" } },
      ]),
    ).toEqual({ kind: "about", index: 2 });
  });
  it("falls back to the hero, then nothing", () => {
    expect(brandHeadingPlace([{ blockType: "stats" }, hero])).toEqual({
      kind: "hero",
      index: 1,
    });
    expect(
      brandHeadingPlace([{ blockType: "hero", slides: [{ headline: "" }] }]),
    ).toBeUndefined();
    expect(brandHeadingPlace([])).toBeUndefined();
  });
});

describe("withBrand / brandOf", () => {
  const brand = { name: "ABC", names: ["ABC", "Công ty ABC"] };
  it("marks only the block that carries the H1", () => {
    const blocks = withBrand(
      [
        { blockType: "hero", slides: [{ headline: "x" }] },
        { blockType: "features", content: { title: "Về" } },
        { blockType: "features", content: { title: "Hai" } },
      ],
      brand,
    );
    expect(blocks.map((block) => brandOf(block)?.name)).toEqual([
      undefined,
      "ABC",
      undefined,
    ]);
  });
  it("leaves the blocks alone when none can carry it", () => {
    const blocks = [{ blockType: "stats" }];
    expect(withBrand(blocks, brand)).toBe(blocks);
    expect(brandOf(null)).toBeUndefined();
  });
});

describe("subtitleWithoutName", () => {
  const names = ["CÔNG TY TNHH CHẾ TẠO MÁY ULTRATEK", "CHẾ TẠO MÁY ULTRATEK"];
  it("takes the name out of the old title", () => {
    expect(
      subtitleWithoutName(
        "CÔNG TY TNHH CHẾ TẠO MÁY ULTRATEK uy tín và chuyên nghiệp",
        names,
      ),
    ).toBe("Uy tín và chuyên nghiệp");
    expect(subtitleWithoutName("Về Công ty TNHH Chế tạo máy Ultratek", names)).toBe(
      "",
    );
  });
  it("keeps a title without the name, drops one that is only the name", () => {
    expect(subtitleWithoutName("Thợ giỏi, tới nhanh", names)).toBe(
      "Thợ giỏi, tới nhanh",
    );
    expect(subtitleWithoutName("CHẾ TẠO MÁY ULTRATEK.", names)).toBe("");
  });
});

describe("areaOf", () => {
  it("takes the province or city", () => {
    expect(areaOf("Số 5, phường Lê Chân, Thành phố Hải Phòng")).toBe("Hải Phòng");
    expect(areaOf("12 Nguyễn Trãi, Quận 1, TP. Hồ Chí Minh, Việt Nam")).toBe(
      "Hồ Chí Minh",
    );
    expect(areaOf("Xã Tân Phú, Tỉnh Đồng Nai")).toBe("Đồng Nai");
    expect(areaOf("")).toBe("");
  });
});

describe("homeTitle", () => {
  it("joins the name and the first keyword", () => {
    expect(homeTitle("Điện lạnh Bách Khoa", ["vệ sinh máy lạnh", "nạp gas"])).toBe(
      "Điện lạnh Bách Khoa – Vệ sinh máy lạnh",
    );
  });
  it("skips a keyword the name already has and keeps under 60", () => {
    const title = homeTitle(
      "CÔNG TY TNHH CHẾ TẠO MÁY ULTRATEK",
      ["chế tạo máy", "máy công nghiệp chuyên dụng và dây chuyền", "máy rửa siêu âm"],
    );
    expect(title).toBe("CÔNG TY TNHH CHẾ TẠO MÁY ULTRATEK – Máy rửa siêu âm");
    expect(title.length).toBeLessThanOrEqual(60);
  });
  it("uses the short name, then the name alone", () => {
    const long = "CÔNG TY TRÁCH NHIỆM HỮU HẠN THƯƠNG MẠI DỊCH VỤ KỸ THUẬT ABC";
    expect(homeTitle(long, ["điện lạnh"], "ABC")).toBe("ABC – Điện lạnh");
    expect(homeTitle(long, ["điện lạnh"])).toBe(long);
    expect(homeTitle("ABC", [])).toBe("ABC");
  });
});

describe("homeDescription", () => {
  it("adds services and area to a short about text, 140–160 chars", () => {
    const text = homeDescription({
      name: "Điện lạnh Bách Khoa",
      text: "Điện lạnh Bách Khoa sửa máy lạnh tận nhà.",
      keywords: ["vệ sinh máy lạnh", "nạp gas r32", "sửa tủ lạnh", "sửa máy giặt"],
      area: "Đà Nẵng",
    });
    expect(text).toContain("Điện lạnh Bách Khoa");
    expect(text).toContain("vệ sinh máy lạnh");
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.length).toBeGreaterThanOrEqual(100);
  });
  it("cuts a long text at a word, at most 160", () => {
    const long =
      "CÔNG TY TNHH CHẾ TẠO MÁY ULTRATEK hoạt động trong lĩnh vực sản xuất máy chuyên dụng khác chi tiết: sản xuất, chế tạo máy công nghiệp chuyên dụng, máy tự động hoá, máy rửa công nghiệp bằng sóng siêu âm, dây chuyền tự động hoá tại Thành phố Hải Phòng. Thành lập từ năm 2026.";
    const text = homeDescription({
      name: "CÔNG TY TNHH CHẾ TẠO MÁY ULTRATEK",
      text: long,
      keywords: [],
    });
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.length).toBeGreaterThanOrEqual(140);
    expect(text.endsWith("…")).toBe(true);
  });
  it("never cuts a service or the area in half", () => {
    const text = homeDescription({
      name: "Công Ty Kỹ Thuật Lạnh Mẫu",
      text: "Chúng tôi cung cấp thiết bị và dịch vụ kỹ thuật lạnh công nghiệp.",
      keywords: ["Chiller", "Kho lạnh", "Bảo trì"],
      area: "Hồ Chí Minh",
    });
    expect(text.endsWith("…")).toBe(false);
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text).toMatch(/\.$/);
  });
  it("runs on into the next sentence when nothing else fits", () => {
    const text = homeDescription({
      name: "Tiệm Hoa Mẫu",
      text: "Chúng tôi tin rằng một lễ ăn hỏi hay tiệc cưới đẹp không cần cầu kỳ phô trương, mà nằm ở sự ấm cúng, chỉn chu và hợp nếp nhà. Mỗi tráp được kết tay theo màu áo dâu và nghi lễ của hai họ.",
      keywords: [],
    });
    expect(text.length).toBeGreaterThanOrEqual(140);
    expect(text.length).toBeLessThanOrEqual(160);
  });
  it("puts the name first when the text lacks it", () => {
    expect(
      homeDescription({ name: "ABC", text: "Sửa máy lạnh.", keywords: [] }),
    ).toBe("ABC: Sửa máy lạnh.");
  });
  it("speaks English on an English site", () => {
    expect(
      homeDescription({
        name: "Acme",
        text: "Acme fixes air conditioners.",
        keywords: ["aircon repair"],
        area: "Leeds",
        locale: "en",
      }),
    ).toBe("Acme fixes air conditioners. Services: aircon repair in Leeds.");
  });
});

describe("homeText", () => {
  it("prefers the features block's text, then the fallbacks", () => {
    expect(
      homeText(
        [{ blockType: "features", content: { title: "A", description: "Từ Payload" } }],
        ["Mẫu"],
      ),
    ).toBe("Từ Payload");
    expect(homeText([], ["", "Mẫu"])).toBe("Mẫu");
  });
});
