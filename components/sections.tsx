import { Icon } from "@/components/icon";
import type { Doc } from "@/lib/vibevn/payload-client";
import { imageUrl, oldPriceText, priceText } from "@/lib/data";

const dateText = (value: string | null | undefined) => {
  const time = value ? Date.parse(value) : NaN;
  return Number.isNaN(time) ? "" : new Date(time).toLocaleDateString("vi-VN");
};

// One card per document; the list is whatever the customer has published.
export function Cards({
  docs,
  base,
  showDate = false,
  showPrice = false,
  heading: Heading = "h3",
}: {
  docs: Doc[];
  base: string;
  showDate?: boolean;
  showPrice?: boolean;
  heading?: "h2" | "h3";
}) {
  return (
    <div className="cards">
      {docs.map((doc) => {
        const image =
          imageUrl(doc.image?.sizes?.grid_3x2 ?? doc.image?.sizes?.thumbnail) ??
          imageUrl(doc.image);
        return (
          <a key={doc.id} className="card" href={`/${base}/${doc.slug}`}>
            {image ? (
              <img
                src={image}
                alt={doc.image?.alt || doc.title}
                loading="lazy"
              />
            ) : null}
            <div className="card-body">
              {showDate && dateText(doc.publishedDate ?? doc.createdAt) ? (
                <small>{dateText(doc.publishedDate ?? doc.createdAt)}</small>
              ) : null}
              <Heading>{doc.title}</Heading>
              {showPrice ? (
                <p className="price">
                  <strong>{priceText(doc)}</strong>
                  {oldPriceText(doc) ? <s>{oldPriceText(doc)}</s> : null}
                </p>
              ) : null}
              {doc.excerpt || doc.shortDescription ? (
                <p>{doc.excerpt || doc.shortDescription}</p>
              ) : null}
              <span className="card-link" aria-hidden="true">
                Xem chi tiết <Icon name="arrow" />
              </span>
            </div>
          </a>
        );
      })}
    </div>
  );
}

export function Pager({
  base,
  page,
  totalPages,
}: {
  base: string;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  const href = (n: number) => (n === 1 ? `/${base}` : `/${base}/trang-${n}`);
  return (
    <nav className="pager" aria-label="Phân trang">
      {page > 1 ? <a href={href(page - 1)}>‹ Trước</a> : null}
      <span>
        Trang {page}/{totalPages}
      </span>
      {page < totalPages ? <a href={href(page + 1)}>Sau ›</a> : null}
    </nav>
  );
}

export { dateText };
