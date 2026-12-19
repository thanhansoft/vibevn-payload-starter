// Rich text fields shown on their own: a product's "Thông số" tab
// (specifications) and a product category's SEO text (content). Nothing,
// not even the heading, when the field is empty. Shared by every template.
import type { Json } from "@/lib/vibevn/payload-client";
import { RichText, hasRichText } from "@/lib/vibevn/lexical";

// A field the Doc type may not list (it differs between templates).
export function richField(
  doc: object | null | undefined,
  name: string,
): Json | undefined {
  return doc ? (doc as Record<string, Json | undefined>)[name] : undefined;
}

export function ProductSpecifications({
  value,
  heading = "Thông số kỹ thuật",
}: {
  value: Json | undefined;
  heading?: string;
}) {
  if (!hasRichText(value)) return null;
  return (
    <section className="product-specifications">
      <h2>{heading}</h2>
      <RichText value={value} />
    </section>
  );
}

export function CategoryIntro({ value }: { value: Json | undefined }) {
  if (!hasRichText(value)) return null;
  return (
    <section className="category-intro">
      <RichText value={value} />
    </section>
  );
}
