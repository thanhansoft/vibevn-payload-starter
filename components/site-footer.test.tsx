import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { SiteData } from "@/lib/data";
import { withPrefix } from "@/lib/vibevn/locale";
import { wordsFor } from "@/lib/vibevn/words";

import { SiteFooterColumns } from "./site-footer";

const site = (
  over: Partial<Record<string, unknown>> = {},
  locale = "vi",
  prefix = "",
  shellOver: Partial<Record<string, unknown>> = {},
) =>
  ({
    site: { locale, defaultLocale: "vi" },
    text: wordsFor(locale),
    link: (href: string) => withPrefix(prefix, href),
    contact: {
      companyName: "Công ty TNHH Mẫu",
      taxCode: "0312345678",
      address: "1 Lê Lợi, Q1",
      hotline: "0900 000 000",
      email: "a@b.vn",
      workingHours: "8h–17h",
      ...over,
    },
    shell: {
      branding: { fullName: "Mẫu", shortName: "M" },
      footerData: {
        socialLinks: [
          { platform: "Facebook", url: "https://facebook.com/mau" },
          { platform: "Lạ", url: "javascript:alert(1)" },
        ],
      },
      menus: {
        footer: [
          { title: "Khám phá", url: "#", children: [{ title: "Dự án", url: "/du-an" }] },
          { title: "Chính sách", url: "#", children: [{ title: "Bảo mật", url: "/chinh-sach-bao-mat" }] },
        ],
      },
      ...shellOver,
    },
    policies: [
      { slug: "chinh-sach-gia", title: "Chính sách giá" },
      { slug: "chinh-sach-bao-mat", title: "Chính sách bảo mật" },
    ],
  }) as unknown as SiteData;

describe("SiteFooterColumns", () => {
  it("lists the company in the agreed order, then links and policies", () => {
    const html = renderToStaticMarkup(
      <SiteFooterColumns data={site()} nav={[{ title: "Trang chủ", url: "/" }]} />,
    );
    const order = ["Công ty TNHH Mẫu", "Mã số thuế", "Địa chỉ", "Hotline", "Email", "Giờ làm việc", "Facebook"].map(
      (text) => html.indexOf(text),
    );
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain('href="tel:0900000000"');
    expect(html).not.toContain("javascript:");
    expect(html).toContain(">Khám phá</h2>");
    expect(html).toContain('href="/du-an"');
    expect(html).toContain('href="/chinh-sach-gia"');
    expect(html).toContain("vv-footer__policies");
  });

  it("leaves out what Payload does not have", () => {
    const html = renderToStaticMarkup(
      <SiteFooterColumns
        data={site({ taxCode: "", hotline: "", phone: "", email: "" }, "en")}
        nav={[]}
      />,
    );
    expect(html).not.toContain("Tax ID");
    expect(html).not.toContain("tel:");
    expect(html).toContain("Address:");
  });

  it("puts the language's prefix on site links, not on outside ones", () => {
    const html = renderToStaticMarkup(
      <SiteFooterColumns data={site({}, "ko", "/ko")} nav={[]} />,
    );
    expect(html).toContain('href="/ko/du-an"');
    expect(html).toContain('href="/ko/chinh-sach-gia"');
    expect(html).toContain('href="tel:0900000000"');
    expect(html).toContain('href="https://facebook.com/mau"');
    expect(html).toContain("주소");
  });

  it("shows the hotline, then a different second phone", () => {
    const html = renderToStaticMarkup(
      <SiteFooterColumns data={site({ hotline: "0962783986", phone: "0981261113" })} nav={[]} />,
    );
    expect(html.indexOf("tel:0962783986")).toBeGreaterThan(0);
    expect(html.indexOf("tel:0981261113")).toBeGreaterThan(html.indexOf("tel:0962783986"));
    const same = renderToStaticMarkup(
      <SiteFooterColumns data={site({ hotline: "0962 783 986", phone: "0962.783.986" })} nav={[]} />,
    );
    expect(same.match(/tel:/g)).toHaveLength(1);
  });

  it("shows the short text under the logo in the language being viewed", () => {
    const shell = {
      footerLayout: [{ blockType: "footerBrand", description: "Mô tả chung" }],
      footerData: { description: "회사 소개" },
    };
    const vi = renderToStaticMarkup(
      <SiteFooterColumns data={site({}, "vi", "", shell)} nav={[]} />,
    );
    expect(vi).toContain('<p class="vv-footer__blurb">Mô tả chung</p>');
    const ko = renderToStaticMarkup(
      <SiteFooterColumns data={site({}, "ko", "/ko", shell)} nav={[]} />,
    );
    expect(ko).toContain('<p class="vv-footer__blurb">회사 소개</p>');
    const none = renderToStaticMarkup(<SiteFooterColumns data={site()} nav={[]} />);
    expect(none).not.toContain("vv-footer__blurb");
  });
});
