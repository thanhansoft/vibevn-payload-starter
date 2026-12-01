import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));

import { priceText } from "@/lib/data";
import type { Doc } from "@/lib/vibevn/payload-client";

import {
  attributesOf,
  canBuy,
  findVariant,
  firstChoice,
  lowestPrice,
  variantsOf,
} from "./variants";

// The shape Payload's public API gives (docs: payload → VibeVN, 2026-12-01).
const product: Doc = {
  id: "6b1a00000000000000000001",
  title: "Hạt điều rang muối",
  slug: "hat-dieu-rang-muoi",
  type: "variable",
  attributes: [
    {
      name: "Khối lượng",
      values: [{ value: "250g" }, { value: "500g" }, { value: "1kg" }],
    },
  ],
  variants: [
    {
      name: "250g",
      options: { "Khối lượng": "250g" },
      price: 129000,
      stock: 0,
    },
    {
      name: "500g",
      options: { "Khối lượng": "500g" },
      price: 229000,
      stock: null,
    },
    {
      name: "1kg",
      options: { "Khối lượng": "1kg" },
      price: 439000,
      stock: 5,
      image: { url: "https://cdn.infocom.vn/1kg.jpg" },
    },
  ],
};

describe("products with options", () => {
  const attributes = attributesOf(product);
  const variants = variantsOf(product);

  it("reads attributes and variants", () => {
    expect(attributes).toEqual([
      { name: "Khối lượng", values: ["250g", "500g", "1kg"] },
    ]);
    expect(variants[2]).toEqual({
      name: "1kg",
      options: { "Khối lượng": "1kg" },
      price: 439000,
      stock: 5,
      image: "https://cdn.infocom.vn/1kg.jpg",
    });
  });

  it("finds the chosen variant and knows what can be bought", () => {
    expect(findVariant(variants, { "Khối lượng": "1kg" })?.name).toBe("1kg");
    expect(findVariant(variants, { "Khối lượng": "2kg" })).toBeUndefined();
    expect(canBuy(variants[0])).toBe(false); // stock 0
    expect(canBuy(variants[1])).toBe(true); // stock null = in stock
  });

  it("starts on the first variant that can be bought", () => {
    expect(firstChoice(attributes, variants)).toEqual({ "Khối lượng": "500g" });
  });

  it("shows the lowest price as a 'from' price", () => {
    expect(lowestPrice(variants)).toBe(129000);
    expect(priceText(product)).toBe("Từ 129.000 ₫");
  });

  it("treats a simple product as having no options", () => {
    const simple: Doc = { ...product, type: "simple" };
    expect(attributesOf(simple)).toEqual([]);
    expect(variantsOf(simple)).toEqual([]);
  });
});
