import { describe, expect, it } from "vitest";

import { cleanMenu, fitMenu, footerMenu, menuPolicies } from "./fit-menu";

const routes = {
  products: "san-pham",
  services: "dich-vu",
  news: "tin-tuc",
  videos: "video",
  projects: "du-an",
  pricing: "bang-gia",
  contact: "lien-he",
};
// The header menu Infocom gives a tenant with every module.
const menu = [
  "/",
  "/gioi-thieu",
  "/san-pham",
  "/bang-gia",
  "/tin-tuc",
  "/dich-vu",
  "/video",
  "/du-an",
  "/lien-he",
].map((url) => ({ title: url, url }));
const urls = (items: { url?: string; title: string }[]) =>
  items.map((item) => item.url ?? item.title);

describe("fitMenu", () => {
  it("leaves a menu that fits alone", () => {
    expect(fitMenu(menu, routes, 9)).toBe(menu);
  });

  it("moves videos first, then projects, keeping contact last", () => {
    const fitted = fitMenu(menu, routes, 8);
    expect(urls(fitted)).toEqual([
      "/",
      "/gioi-thieu",
      "/san-pham",
      "/bang-gia",
      "/tin-tuc",
      "/dich-vu",
      "Thêm",
      "/lien-he",
    ]);
    expect(urls(fitted[6]!.children!)).toEqual(["/video", "/du-an"]);
  });

  it("moves pricing next, then the last other links, never home or contact", () => {
    const seven = fitMenu(menu, routes, 7, "More");
    expect(urls(seven)).toEqual([
      "/",
      "/gioi-thieu",
      "/san-pham",
      "/tin-tuc",
      "/dich-vu",
      "More",
      "/lien-he",
    ]);
    expect(urls(seven[5]!.children!)).toEqual(["/bang-gia", "/video", "/du-an"]);
    const four = fitMenu(menu, routes, 4);
    expect(urls(four)).toEqual(["/", "/gioi-thieu", "Thêm", "/lien-he"]);
    expect(four[2]!.children).toHaveLength(6);
  });

  it("keeps each link's own submenu inside Thêm", () => {
    const withChildren = menu.map((item) =>
      item.url === "/du-an"
        ? { ...item, children: [{ title: "A", url: "/du-an/a" }] }
        : item,
    );
    const fitted = fitMenu(withChildren, routes, 8);
    expect(fitted[6]!.children![1]!.children).toEqual([
      { title: "A", url: "/du-an/a" },
    ]);
  });

  it("puts Thêm at the end when contact is not last", () => {
    const noContact = menu.filter((item) => item.url !== "/lien-he");
    expect(urls(fitMenu(noContact, routes, 7)).slice(-2)).toEqual([
      "/dich-vu",
      "Thêm",
    ]);
  });
});

describe("cleanMenu", () => {
  it("turns # into a group and drops empty items", () => {
    expect(
      cleanMenu([
        { title: "A", url: " /a " },
        { title: "G", url: "#", children: [{ title: "B", url: "/b" }, { title: "", url: "/x" }] },
        { title: "Empty", url: "#" },
        { title: "Empty2", children: [{ title: "C", url: "#" }] },
      ]),
    ).toEqual([
      { title: "A", url: "/a" },
      { title: "G", children: [{ title: "B", url: "/b" }] },
    ]);
  });
});

describe("footerMenu", () => {
  const header = [{ title: "Trang chủ", url: "/" }];
  it("takes the links of Payload's footer columns, not the policy column", () => {
    const footer = [
      {
        title: "Liên kết nhanh",
        url: "#",
        children: [
          { title: "Dự án", url: "/du-an" },
          { title: "Video", url: "/video" },
        ],
      },
      {
        title: "Chính sách",
        url: "#",
        children: [{ title: "Bảo mật", url: "/chinh-sach-bao-mat" }],
      },
      { title: "Bảng giá", url: "/bang-gia" },
    ];
    expect(footerMenu(footer, header).map((item) => item.url)).toEqual([
      "/du-an",
      "/video",
      "/bang-gia",
    ]);
  });
  it("falls back to the header menu", () => {
    expect(footerMenu([], header)).toBe(header);
    expect(footerMenu(undefined, header)).toBe(header);
    expect(footerMenu([{ title: "x" }], header)).toBe(header);
    expect(
      footerMenu(
        [{ title: "Policies", children: [{ title: "Privacy", url: "/privacy-policy" }] }],
        header,
      ),
    ).toBe(header);
  });
});

describe("menuPolicies", () => {
  const pages = [{ slug: "chinh-sach-bao-mat", title: "Chính sách bảo mật" }];
  it("uses the footer menu's policy column", () => {
    const footer = [
      { title: "Liên kết", children: [{ title: "Video", url: "/video" }] },
      {
        title: "Thông tin",
        url: "#",
        children: [
          { title: "Đổi trả", url: "/chinh-sach-doi-tra" },
          { title: "Điều khoản", url: "/dieu-khoan-dich-vu" },
        ],
      },
    ];
    expect(menuPolicies(footer, pages)).toEqual([
      { slug: "chinh-sach-doi-tra", title: "Đổi trả" },
      { slug: "dieu-khoan-dich-vu", title: "Điều khoản" },
    ]);
  });
  it("keeps the policy pages when the menu has no policy column", () => {
    expect(menuPolicies(undefined, pages)).toBe(pages);
    expect(
      menuPolicies([{ title: "Chính sách", children: [{ title: "X", url: "https://x.vn" }] }], pages),
    ).toBe(pages);
  });
});
