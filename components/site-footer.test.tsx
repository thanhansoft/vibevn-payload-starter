import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { SiteData } from "@/lib/data";

import { SiteFooterColumns } from "./site-footer";

const site = (over: Partial<Record<string, unknown>> = {}) =>
  ({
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
        data={site({ taxCode: "", hotline: "", phone: "", email: "" })}
        nav={[]}
        english
      />,
    );
    expect(html).not.toContain("Tax ID");
    expect(html).not.toContain("tel:");
    expect(html).toContain("Address:");
  });
});
