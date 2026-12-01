// Products with options on Payload (type "variable"): attributes such as
// "Khối lượng: 250g / 500g / 1kg", and one variant per combination with its
// own price, stock and picture. Plain functions, shared by the product page
// and its tests; the order's real prices are worked out by Payload.
import type { Doc } from "@/lib/vibevn/payload-client";

export interface Attribute {
  name: string;
  values: string[];
}

export interface Variant {
  name: string;
  options: Record<string, string>;
  price?: number;
  stock?: number;
  image?: string;
}

export function attributesOf(doc: Doc): Attribute[] {
  if (doc.type !== "variable") return [];
  return (doc.attributes ?? [])
    .map((attribute) => ({
      name: attribute?.name?.trim() ?? "",
      values: (attribute?.values ?? [])
        .map((item) => item?.value?.trim() ?? "")
        .filter(Boolean),
    }))
    .filter((attribute) => attribute.name && attribute.values.length);
}

export function variantsOf(doc: Doc): Variant[] {
  if (doc.type !== "variable") return [];
  return (doc.variants ?? [])
    .filter((variant) => variant?.name && variant.options)
    .map((variant) => ({
      name: variant.name!.trim(),
      options: variant.options!,
      ...(typeof variant.price === "number" && variant.price > 0
        ? { price: variant.price }
        : {}),
      ...(typeof variant.stock === "number" ? { stock: variant.stock } : {}),
      ...(typeof variant.image?.url === "string" &&
      /^https:\/\//.test(variant.image.url)
        ? { image: variant.image.url }
        : {}),
    }));
}

// The variant with exactly these choices.
export function findVariant(
  variants: Variant[],
  chosen: Record<string, string>,
): Variant | undefined {
  return variants.find((variant) =>
    Object.entries(variant.options).every(
      ([name, value]) => chosen[name] === value,
    ),
  );
}

// stock null/undefined = in stock; 0 = sold out. No price = "Liên hệ".
export const canBuy = (variant: Variant | undefined) =>
  !!variant && variant.price !== undefined && variant.stock !== 0;

// The first combination that can be bought, else the first one.
export function firstChoice(
  attributes: Attribute[],
  variants: Variant[],
): Record<string, string> {
  const start = variants.find(canBuy) ?? variants[0];
  if (start) return { ...start.options };
  return Object.fromEntries(
    attributes.map((attribute) => [attribute.name, attribute.values[0]!]),
  );
}

export function lowestPrice(variants: Variant[]): number | undefined {
  const prices = variants
    .map((variant) => variant.price)
    .filter((price): price is number => price !== undefined);
  return prices.length ? Math.min(...prices) : undefined;
}
