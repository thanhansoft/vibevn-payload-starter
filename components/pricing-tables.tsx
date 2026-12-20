// The pricing module (Payload "💲 Bảng giá", collection pricing-tables) at
// /<routes.pricing> (Infocom's default: /bang-gia). Same layout as Infocom's
// PricingList: one table runs wide, several make a grid. Shared by every
// template: edit it in templates/payload-starter, then copy it.
import type { Json } from "@/lib/vibevn/payload-client";
import { RichText, hasRichText } from "@/lib/vibevn/lexical";
import { safeSrc } from "@/lib/vibevn/lexical-blocks";

export interface PricingRow {
  name: string;
  price?: string;
  unit?: string;
  note?: string;
}

export interface PricingTable {
  id: string;
  title: string;
  badge?: string;
  description?: Json;
  image?: { url: string; alt: string };
  rows: PricingRow[];
  note?: string;
  ctaText?: string;
  ctaLink?: string;
  featured: boolean;
}

type Raw = { [key: string]: Json };

const isObject = (value: Json | undefined): value is Raw =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (value: Json | undefined): string =>
  typeof value === "string" ? value.trim() : "";

// A CTA link: a site path, an https page, tel: or mailto:. Never javascript:.
function ctaHref(value: Json | undefined): string | undefined {
  const url = text(value);
  return /^(https?:\/\/|\/(?!\/)|tel:|mailto:|#)/i.test(url) ? url : undefined;
}

// Payload docs → tables to draw; a table with no title and no rows is dropped.
export function toPricingTables(docs: unknown[]): PricingTable[] {
  return (docs as Json[]).filter(isObject).flatMap((doc): PricingTable[] => {
    const rows = (Array.isArray(doc.items) ? doc.items : [])
      .filter(isObject)
      .map((row) => ({
        name: text(row.name),
        price: text(row.price),
        unit: text(row.unit),
        note: text(row.note),
      }))
      .filter((row) => row.name || row.price);
    const title = text(doc.title);
    if (!title && !rows.length) return [];
    const thumb = isObject(doc.thumbnail) ? doc.thumbnail : null;
    const sizes = thumb && isObject(thumb.sizes) ? thumb.sizes : null;
    const card = sizes && isObject(sizes.card_3x2) ? sizes.card_3x2 : null;
    const src = safeSrc(card?.url) ?? safeSrc(thumb?.url);
    const table: PricingTable = {
      id: text(doc.id) || title,
      title,
      rows,
      featured: doc.isFeatured === true,
    };
    if (text(doc.badge)) table.badge = text(doc.badge);
    if (hasRichText(doc.description)) table.description = doc.description;
    if (src) table.image = { url: src, alt: text(thumb?.alt) || title };
    if (text(doc.note)) table.note = text(doc.note);
    if (text(doc.ctaText)) table.ctaText = text(doc.ctaText);
    const link = ctaHref(doc.ctaLink);
    if (link) table.ctaLink = link;
    return [table];
  });
}

interface PricingSite {
  client: {
    find: (
      collection: string,
      query?: { sort?: string; limit?: number; locale?: string },
    ) => Promise<{ docs: unknown[] } | null>;
  };
  site: { locale: string };
  routes: Record<string, string | undefined>;
  shell: {
    moduleConfigs?: Record<
      string,
      { label?: string | null | undefined } | null | undefined
    > | null;
  };
}

export async function loadPricingTables(
  data: PricingSite,
): Promise<PricingTable[]> {
  const result = await data.client
    .find("pricing-tables", {
      sort: "sort",
      limit: 50,
      locale: data.site.locale,
    })
    .catch(() => null);
  return toPricingTables(result?.docs ?? []);
}

export function pricingLabel(data: PricingSite): string {
  return data.shell.moduleConfigs?.pricing?.label?.trim() || "Bảng giá";
}

// Where a table's button goes when the customer left the link empty.
export function pricingCta(data: PricingSite): string {
  const page = data.routes.quote ?? data.routes.contact;
  return page ? `/${page}` : "/lien-he";
}

// Words of the pricing page in the site's language.
const words = {
  vi: {
    contact: "Liên hệ",
    quote: "Nhận báo giá",
    emptyTitle: "Bảng giá đang được cập nhật",
    emptyText:
      "Giá tuỳ theo nhu cầu và số lượng. Gửi yêu cầu để nhận báo giá phù hợp, chúng tôi phản hồi sớm nhất.",
  },
  en: {
    contact: "Contact us",
    quote: "Get a quote",
    emptyTitle: "Our price list is being updated",
    emptyText:
      "Prices depend on what you need. Send us a request and we will reply with a quote shortly.",
  },
};

function Table({
  table,
  cta,
  text,
}: {
  table: PricingTable;
  cta: string;
  text: (typeof words)["vi"];
}) {
  return (
    <article
      className={`vv-pricing__card${table.featured ? " vv-pricing__card--featured" : ""}${table.badge && !table.image ? " vv-pricing__card--tag" : ""}`}
    >
      {table.badge && <span className="vv-pricing__badge">{table.badge}</span>}
      {table.image && (
        <img
          className="vv-pricing__image"
          src={table.image.url}
          alt={table.image.alt}
          loading="lazy"
          decoding="async"
        />
      )}
      <div className="vv-pricing__head">
        {table.title && <h2 className="vv-pricing__title">{table.title}</h2>}
        {table.description && (
          <div className="vv-pricing__desc">
            <RichText value={table.description} />
          </div>
        )}
      </div>
      {table.rows.length > 0 && (
        <ul className="vv-pricing__rows">
          {table.rows.map((row, index) => (
            <li key={`${row.name}-${index}`} className="vv-pricing__row">
              <div className="vv-pricing__item">
                <span className="vv-pricing__name">{row.name}</span>
                {row.note && <span className="vv-pricing__note">{row.note}</span>}
              </div>
              <div className="vv-pricing__price">
                <strong>{row.price || text.contact}</strong>
                {row.unit && <span> {row.unit}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {table.note && <p className="vv-pricing__foot">{table.note}</p>}
      <a className="vv-pricing__cta" href={table.ctaLink ?? cta}>
        {table.ctaText || text.quote}
      </a>
    </article>
  );
}

// No table yet: the menu still links here, so the page asks for a quote
// instead of answering 404 (it stays out of the sitemap and is noindex).
export function PricingTables({
  tables,
  cta = "/lien-he",
  english = false,
}: {
  tables: PricingTable[];
  cta?: string;
  english?: boolean;
}) {
  const text = words[english ? "en" : "vi"];
  if (!tables.length)
    return (
      <div className="vv-pricing-empty">
        <h2 className="vv-pricing-empty__title">{text.emptyTitle}</h2>
        <p className="vv-pricing-empty__text">{text.emptyText}</p>
        <a className="vv-pricing__cta" href={cta}>
          {text.quote}
        </a>
      </div>
    );
  return (
    <div
      className={`vv-pricing${tables.length === 1 ? " vv-pricing--single" : ""}${tables.length >= 3 ? " vv-pricing--wide" : ""}`}
    >
      {tables.map((table) => (
        <Table key={table.id} table={table} cta={cta} text={text} />
      ))}
    </div>
  );
}
