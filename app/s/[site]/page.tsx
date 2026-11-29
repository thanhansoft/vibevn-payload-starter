import { notFound } from "next/navigation";

import {
  About,
  Audience,
  Cta,
  Faq,
  Features,
  PersonSpotlight,
  Process,
  SectionHead,
  Stats,
  Testimonials,
} from "@/components/blocks";
import { DynamicForm } from "@/components/dynamic-form";
import { HeroSlider, type HeroSlide } from "@/components/hero-slider";
import { Icon } from "@/components/icon";
import { Cards } from "@/components/sections";
import {
  loadForm,
  loadSite,
  resolveLink,
  telHref,
  type ListBlock,
} from "@/lib/data";

export const revalidate = 60;

// Payload list filters: latest, featured (isFeatured), best_seller.
function filterOf(block: ListBlock) {
  if (block.filterType === "featured") return { isFeatured: { equals: true } };
  if (block.filterType === "best_seller")
    return { isBestSeller: { equals: true } };
  return undefined;
}

const limitOf = (block: ListBlock, max: number) =>
  Math.max(1, Math.min(max, Math.round(block.limit) || max));

export default async function Home({
  params,
}: {
  params: Promise<{ site: string }>;
}) {
  const data = await loadSite((await params).site);
  if (!data) notFound();
  const { content, contact, routes, client, site } = data;
  const link = (value: string) => resolveLink(value, routes);
  const latestProducts = () =>
    client.find("products", {
      sort: "-createdAt",
      limit: limitOf(content.productList, 12),
      locale: site.locale,
    });

  const [services, products, news, form] = await Promise.all([
    routes.services
      ? client.find("services", {
          sort: "sort",
          limit: limitOf(content.serviceList, 12),
          locale: site.locale,
        })
      : null,
    routes.products
      ? filterOf(content.productList)
        ? client
            .find("products", {
              where: filterOf(content.productList)!,
              sort: "-createdAt",
              limit: limitOf(content.productList, 12),
              locale: site.locale,
            })
            // A filter with nothing in it yet shows the latest instead.
            .then((result) => (result?.docs.length ? result : latestProducts()))
        : latestProducts()
      : null,
    routes.news
      ? client.find("news-posts", {
          ...(content.newsList.filterType === "featured"
            ? { where: { isFeatured: { equals: true } } }
            : {}),
          sort: "-publishedDate",
          limit: limitOf(content.newsList, 6),
          locale: site.locale,
        })
      : null,
    loadForm(data, "contact"),
  ]);

  const slides: HeroSlide[] = content.hero.slides
    .filter((slide) => slide.headline)
    .map((slide) => ({
      badge: slide.badge,
      headline: slide.headline,
      highlight: slide.highlight,
      headline2: slide.headline2,
      description: slide.description,
      image: slide.image,
      specs: slide.specs.map((spec) => spec.text).filter(Boolean),
      actions: [
        { href: link(slide.link), label: slide.ctaText },
        { href: link(slide.link2), label: slide.ctaText2 },
      ].filter(
        (action): action is { href: string; label: string } =>
          !!action.href && !!action.label,
      ),
    }));
  const hotline = contact.hotline || contact.phone;
  const lists = [
    {
      key: "services",
      block: content.serviceList,
      base: routes.services,
      list: services,
    },
    {
      key: "products",
      block: content.productList,
      base: routes.products,
      list: products,
    },
  ];

  return (
    <main id="main-content">
      <HeroSlider slides={slides} />
      <Stats stats={content.stats} />
      <Features block={content.features} />

      {lists.map(
        ({ key, block, base, list }) =>
          base &&
          !!list?.docs.length && (
            <section
              className={key === "products" ? "section band" : "section"}
              key={key}
            >
              <div className="container">
                <SectionHead
                  tagline={block.tagline}
                  title={block.title}
                  description={block.description}
                  action={
                    <a className="text-link" href={`/${base}`}>
                      Xem tất cả <Icon name="arrow" size={18} />
                    </a>
                  }
                />
                <Cards
                  docs={list.docs}
                  base={base}
                  showPrice={key === "products"}
                />
              </div>
            </section>
          ),
      )}

      <PersonSpotlight
        block={content.personSpotlight}
        href={link(content.personSpotlight.buttonLink)}
      />
      <About block={content.about} href="/gioi-thieu" />
      <Process block={content.process} />
      <Audience block={content.audience} />
      <Testimonials block={content.testimonials} />
      <Faq block={content.faq} />

      {routes.news && !!news?.docs.length && (
        <section className="section band">
          <div className="container">
            <SectionHead
              tagline={content.newsList.tagline}
              title={content.newsList.title}
              description={content.newsList.description}
              action={
                <a className="text-link" href={`/${routes.news}`}>
                  Xem tất cả <Icon name="arrow" size={18} />
                </a>
              }
            />
            <Cards docs={news.docs} base={routes.news} showDate />
          </div>
        </section>
      )}

      <Cta
        block={content.cta}
        primary={link(content.cta.primaryLink)}
        secondary={link(content.cta.secondaryLink)}
      />

      {routes.contact && (
        <section className="section" id="lien-he">
          <div className="container split contact-panel">
            <div>
              {content.contactSection.title && (
                <h2>{content.contactSection.title}</h2>
              )}
              {content.contactSection.description && (
                <p>{content.contactSection.description}</p>
              )}
              {hotline && (
                <a className="button ghost" href={telHref(hotline)}>
                  <Icon name="phone" size={18} /> Gọi {hotline}
                </a>
              )}
            </div>
            <DynamicForm
              form={form}
              kind="contact"
              {...(contact.successTitle
                ? { success: contact.successTitle }
                : {})}
              {...(contact.errorMsg ? { failure: contact.errorMsg } : {})}
            />
          </div>
        </section>
      )}
    </main>
  );
}
