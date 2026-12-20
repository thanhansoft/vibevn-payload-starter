import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  PricingTables,
  loadPricingTables,
  pricingCta,
  pricingLabel,
  toPricingTables,
} from "./pricing-tables";

const doc = {
  id: "t1",
  title: "Bảng giá thu mua dây điện",
  badge: "Phổ biến",
  isFeatured: true,
  description: {
    root: {
      type: "root",
      children: [
        { type: "paragraph", children: [{ type: "text", text: "Giá theo ngày." }] },
      ],
    },
  },
  thumbnail: {
    url: "https://cdn.infocom.vn/t/a.jpg",
    alt: "Dây điện",
    sizes: { card_3x2: { url: "https://cdn.infocom.vn/t/a-600.jpg" } },
  },
  items: [
    { name: "Dây đồng loại 1", price: "220.000 – 350.000", unit: "VNĐ/kg", note: "Lõi nhiều sợi" },
    { name: "Dây nhôm", price: "", unit: "" },
    { name: "", price: "" },
  ],
  note: "Giá chưa gồm VAT",
  ctaText: "Gọi báo giá",
  ctaLink: "tel:0909000000",
};

describe("pricing tables", () => {
  it("maps Payload docs and drops what it cannot draw", () => {
    const [table, ...rest] = toPricingTables([
      doc,
      { id: "empty", title: "", items: [] },
      { id: "bad", title: "Bảng 2", ctaLink: "javascript:alert(1)", thumbnail: "6b23" },
      null,
    ]);
    expect(rest).toHaveLength(1);
    expect(rest[0]).toEqual({ id: "bad", title: "Bảng 2", rows: [], featured: false });
    expect(table!.rows).toHaveLength(2);
    expect(table!.image).toEqual({ url: "https://cdn.infocom.vn/t/a-600.jpg", alt: "Dây điện" });
    expect(table!.ctaLink).toBe("tel:0909000000");
    expect(table!.featured).toBe(true);
  });

  it("draws cards with rows, prices, notes and the button", () => {
    const out = renderToStaticMarkup(
      <PricingTables tables={toPricingTables([doc])} cta="/bao-gia" />,
    );
    expect(out).toContain('class="vv-pricing vv-pricing--single"');
    expect(out).toContain("vv-pricing__card vv-pricing__card--featured");
    expect(out).toContain('<span class="vv-pricing__badge">Phổ biến</span>');
    expect(out).toContain('<h2 class="vv-pricing__title">Bảng giá thu mua dây điện</h2>');
    expect(out).toContain("Giá theo ngày.");
    expect(out).toContain("<strong>220.000 – 350.000</strong><span> VNĐ/kg</span>");
    expect(out).toContain('<span class="vv-pricing__note">Lõi nhiều sợi</span>');
    expect(out).toContain("<strong>Liên hệ</strong>");
    expect(out).toContain('<p class="vv-pricing__foot">Giá chưa gồm VAT</p>');
    expect(out).toContain('<a class="vv-pricing__cta" href="tel:0909000000">Gọi báo giá</a>');
  });

  it("falls back to the quote page and a default button text", () => {
    const tables = toPricingTables([
      { id: "a", title: "A", items: [{ name: "x", price: "1" }] },
      { id: "b", title: "B" },
      { id: "c", title: "C" },
    ]);
    const out = renderToStaticMarkup(<PricingTables tables={tables} cta="/bao-gia" />);
    expect(out).toContain('class="vv-pricing vv-pricing--wide"');
    expect(out.split('href="/bao-gia">Nhận báo giá</a>')).toHaveLength(4);
    expect(out).not.toContain("vv-pricing__rows\"></ul>");
  });

  it("asks for a quote when the site has no table yet", () => {
    const html = renderToStaticMarkup(<PricingTables tables={[]} cta="/bao-gia" />);
    expect(html).toContain("vv-pricing-empty");
    expect(html).toContain("Bảng giá đang được cập nhật");
    expect(html).toContain('href="/bao-gia"');
    const english = renderToStaticMarkup(<PricingTables tables={[]} english />);
    expect(english).toContain("Get a quote");
    expect(english).toContain('href="/lien-he"');
  });

  it("loads tables, label and button target from the site", async () => {
    const asked: unknown[] = [];
    const data = {
      client: {
        find: async (collection: string, query?: unknown) => {
          asked.push([collection, query]);
          return { docs: [doc] };
        },
      },
      site: { locale: "vi" },
      routes: { pricing: "bang-gia", contact: "lien-he" } as Record<string, string | undefined>,
      shell: { moduleConfigs: { pricing: { label: "Báo giá dịch vụ" } } },
    };
    expect(await loadPricingTables(data)).toHaveLength(1);
    expect(asked).toEqual([["pricing-tables", { sort: "sort", limit: 50, locale: "vi" }]]);
    expect(pricingLabel(data)).toBe("Báo giá dịch vụ");
    expect(pricingCta(data)).toBe("/lien-he");
    expect(pricingLabel({ ...data, shell: { moduleConfigs: null } })).toBe("Bảng giá");
    expect(
      await loadPricingTables({
        ...data,
        client: { find: async () => Promise.reject(new Error("down")) },
      }),
    ).toEqual([]);
  });
});
