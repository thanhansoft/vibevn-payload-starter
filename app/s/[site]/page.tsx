import { notFound } from "next/navigation";

import { ContactForm } from "@/components/contact-form";
import { Cards } from "@/components/sections";
import { loadSite, telHref } from "@/lib/data";

export const revalidate = 60;

export default async function Home({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const data = await loadSite((await params).site);
  if (!data) notFound();
  const { content, contact, routes, client, site } = data;
  // Lists come from the modules: the customer adds and removes items in Payload.
  const [services, products, news] = await Promise.all([
    routes.services
      ? client.find("services", { sort: "sort", limit: 6, locale: site.locale })
      : null,
    routes.products
      ? client.find("products", {
          sort: "-createdAt",
          limit: 6,
          locale: site.locale,
        })
      : null,
    routes.news
      ? client.find("news-posts", {
          sort: "-publishedDate",
          limit: 3,
          locale: site.locale,
        })
      : null,
  ]);
  const hotline = contact.hotline || contact.phone;
  const paragraphs = content.aboutBody.split(/\n{2,}/).filter(Boolean);

  return (
    <main>
      <section
        className="hero"
        style={{ backgroundImage: `url("${content.heroImage}")` }}
      >
        <div className="hero-shade">
          <div className="container hero-body">
            <h1>{content.heroTitle}</h1>
            <p>{content.heroSubtitle}</p>
            <div className="actions">
              <a
                className="button"
                href={routes.contact ? `/${routes.contact}` : "#lien-he"}
              >
                {content.heroCtaLabel}
              </a>
              {hotline ? (
                <a className="button ghost" href={telHref(hotline)}>
                  Gọi {hotline}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {content.showStats ? (
        <section className="stats container">
          {content.stats.map((stat) => (
            <div key={stat.label} className="stat">
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </section>
      ) : null}

      <section className="container split">
        <img src={content.aboutImage} alt={content.aboutTitle} loading="lazy" />
        <div>
          <h2>{content.aboutTitle}</h2>
          {paragraphs.slice(0, 2).map((text) => (
            <p key={text}>{text}</p>
          ))}
          {content.yearsExperience > 0 ? (
            <p className="badge">{content.yearsExperience}+ năm kinh nghiệm</p>
          ) : null}
          <a href="/gioi-thieu">Xem thêm về chúng tôi ›</a>
        </div>
      </section>

      <section className="band">
        <div className="container">
          <h2>{content.uspTitle}</h2>
          <div className="usp">
            {content.usp.map((item) => (
              <div key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {services && services.docs.length > 0 ? (
        <section className="container">
          <h2>{content.servicesTitle}</h2>
          <p className="lead">{content.servicesIntro}</p>
          <Cards docs={services.docs} base={routes.services!} />
          {services.totalDocs > services.docs.length ? (
            <p>
              <a href={`/${routes.services}`}>Xem tất cả dịch vụ ›</a>
            </p>
          ) : null}
        </section>
      ) : null}

      {products && products.docs.length > 0 ? (
        <section className="container">
          <h2>{content.productsTitle}</h2>
          <Cards docs={products.docs} base={routes.products!} showPrice />
          {products.totalDocs > products.docs.length ? (
            <p>
              <a href={`/${routes.products}`}>Xem tất cả sản phẩm ›</a>
            </p>
          ) : null}
        </section>
      ) : null}

      {news && news.docs.length > 0 ? (
        <section className="container">
          <h2>{content.newsTitle}</h2>
          <Cards docs={news.docs} base={routes.news!} showDate />
          <p>
            <a href={`/${routes.news}`}>Xem tất cả bài viết ›</a>
          </p>
        </section>
      ) : null}

      {routes.contact ? (
        <section className="band" id="lien-he">
          <div className="container split">
            <div>
              <h2>{content.ctaTitle}</h2>
              <p>{content.ctaBody}</p>
              {hotline ? (
                <p>
                  <a className="button" href={telHref(hotline)}>
                    {hotline}
                  </a>
                </p>
              ) : null}
            </div>
            <ContactForm labels={contact} />
          </div>
        </section>
      ) : null}
    </main>
  );
}
