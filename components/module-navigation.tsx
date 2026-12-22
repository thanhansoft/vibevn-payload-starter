import { Icon } from "@/components/icon";
import { imageUrl } from "@/lib/data";
import type { Doc } from "@/lib/vibevn/payload-client";
import { cardImage, imgSet } from "@/lib/card-image";

export function CategoryLinks({
  base,
  categories,
  activeSlug,
}: {
  base: string;
  categories: Doc[];
  activeSlug?: string;
}) {
  if (!categories.length) return null;
  const links = [
    { title: "Tất cả", href: `/${base}`, active: !activeSlug },
    ...categories.map((category) => ({
      title: category.title,
      href: `/${base}/${category.slug}`,
      active: category.slug === activeSlug,
    })),
  ];

  return (
    <nav className="category-links" aria-label="Danh mục">
      <span className="category-label">
        <Icon name="layers" /> Danh mục
      </span>
      {links.map(({ title, href, active }) => (
        <a key={href} href={href} aria-current={active ? "page" : undefined}>
          {title}
        </a>
      ))}
    </nav>
  );
}

export function DetailSidebar({
  base,
  label,
  categories,
  items,
  featured,
  newsBase,
}: {
  base: string;
  label: string;
  categories: Doc[];
  items: Doc[];
  featured: Doc[];
  newsBase?: string;
}) {
  const entries = categories.length ? categories : items;
  return (
    <aside className="detail-sidebar" aria-label="Khám phá thêm">
      <nav
        className="detail-panel"
        aria-label={`Khám phá ${label.toLowerCase()}`}
      >
        <h2>
          <Icon name="layers" />
          {categories.length ? `Danh mục ${label.toLowerCase()}` : label}
        </h2>
        <ul className="detail-menu">
          {entries.map((entry) => (
            <li key={entry.id}>
              <a href={`/${base}/${entry.slug}`}>
                {entry.title}
                <Icon name="chevron" />
              </a>
            </li>
          ))}
        </ul>
        <a className="detail-all" href={`/${base}`}>
          Xem tất cả <Icon name="arrow" />
        </a>
      </nav>
      {!!featured.length && newsBase && (
        <section className="detail-panel">
          <h2>
            <Icon name="article" />
            Bài viết nổi bật
          </h2>
          <ul className="featured-links">
            {featured.map((post) => {
              const imagePic = cardImage(post.image);
              const image = imagePic?.src;
              return (
                <li key={post.id}>
                  <a href={`/${newsBase}/${post.slug}`}>
                    {image && (
                      <img
                        src={image}
                        {...imgSet(imagePic, "72px")}
                        width="64"
                        height="52"
                        loading="lazy"
                        alt=""
                      />
                    )}
                    <span>{post.title}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </aside>
  );
}
