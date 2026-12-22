import { Icon } from "@/components/icon";
import { cardImage, imgSet, cardSizes } from "@/lib/card-image";
import type { Doc } from "@/lib/vibevn/payload-client";
import { imageUrl, oldPriceText, priceText } from "@/lib/data";
import { videoThumb } from "@/lib/video";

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
  video = false,
  heading: Heading = "h3",
}: {
  docs: Doc[];
  base: string;
  showDate?: boolean;
  showPrice?: boolean;
  // Video cards: the video's picture, with a play mark.
  video?: boolean;
  heading?: "h2" | "h3";
}) {
  return (
    <div className="cards">
      {docs.map((doc) => {
        const imagePic = video ? undefined : cardImage(doc.image);
        const image = video ? videoThumb(doc) : imagePic?.src;
        return (
          <a
            key={doc.id}
            className={video ? "card video-card" : "card"}
            href={`/${base}/${doc.slug}`}
          >
            {image ? (
              <span className="card-media">
                <img
                  src={image}
                  {...imgSet(imagePic, cardSizes.cards)}
                  alt={doc.image?.alt || doc.title}
                  loading="lazy"
                />
                {video ? (
                  <span className="video-play" aria-hidden="true">
                    <Icon name="play" size={22} />
                  </span>
                ) : null}
              </span>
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
