import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";

import { Breadcrumbs, type Crumb } from "@/components/breadcrumbs";
import { CategoryLinks, DetailSidebar } from "@/components/module-navigation";
import {
  collections,
  moduleCategories,
  moduleItems,
} from "@/lib/module-navigation";
import { PageBlocks } from "@/components/page-blocks";
import { aboutBlocksFromContent, usableLayout } from "@/lib/blocks";
import { Icon } from "@/components/icon";
import { ContactPage } from "@/components/contact-page";
import { BuyBox } from "@/components/buy-box";
import { CartPage } from "@/components/cart";
import { ProjectGallery } from "@/components/project-gallery";
import { Cards, Pager, dateText } from "@/components/sections";
import { VideoPlayer } from "@/components/video-player";
import { videoRatio, videoSource, videoThumb } from "@/lib/video";
import {
  hasText,
  imageUrl,
  loadForm,
  loadSite,
  priceText,
  shopOf,
  type SiteData,
} from "@/lib/data";
import { RichText, plainText } from "@/lib/vibevn/lexical";
import {
  PricingTables,
  loadPricingTables,
  pricingCta,
  pricingLabel,
  type PricingTable,
} from "@/components/pricing-tables";
import {
  CategoryIntro,
  ProductSpecifications,
  richField,
} from "@/components/rich-sections";
import {
  imageMeta,
  seoDescription,
  seoTitle,
  siteName,
  withOpenGraph,
} from "@/lib/seo";
import { attributesOf, variantsOf } from "@/lib/variants";
import type { Doc, FindResult } from "@/lib/vibevn/payload-client";

export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ site: string; slug: string[] }> };

const perPage = 9;
type View =
  | {
      kind: "about";
      page: {
        pageContent?: unknown;
        layout?: unknown;
        meta?: { title?: string; description?: string; image?: unknown };
      } | null;
    }
  | { kind: "contact" }
  | { kind: "quote" }
  | { kind: "cart" }
  | { kind: "pricing"; label: string; cta: string; english: boolean; tables: PricingTable[] }
  | {
      kind: "page";
      title: string;
      doc: {
        pageContent?: unknown;
        meta?: { title?: string; description?: string; image?: unknown };
      };
    }
  | {
      kind: "index";
      module: string;
      base: string;
      label: string;
      list: FindResult;
      page: number;
      category?: Doc;
    }
  | { kind: "detail"; module: string; base: string; label: string; doc: Doc };

// Same paths as Infocom's own frontend: /<module>, /<module>/trang-2,
// /<module>/<item>, and for news /<module>/<category>.
const view = cache(
  async (
    host: string,
    path: string,
  ): Promise<{ data: SiteData; view: View } | null> => {
    const data = await loadSite(host);
    if (!data) return null;
    const { routes, client, site } = data;
    const parts = path.split("/").filter(Boolean);
    const [first, ...rest] = parts;
    if (!first) return null;
    if (parts.length === 1 && first === "gioi-thieu") {
      // The customer may write a longer about page in Payload (Pages).
      const page = await client
        .getPage("gioi-thieu", site.locale)
        .catch(() => null);
      return { data, view: { kind: "about", page } };
    }
    if (parts.length === 1 && first === routes.contact)
      return { data, view: { kind: "contact" } };
    if (parts.length === 1 && first === routes.pricing) {
      // Payload's pricing module. No table yet: the page asks for a quote
      // (the menu links here), noindex and out of the sitemap.
      const tables = await loadPricingTables(data);
      return {
        data,
        view: {
          kind: "pricing",
          label: pricingLabel(data),
          cta: pricingCta(data),
          english: site.locale === "en",
          tables,
        },
      };
    }
    if (parts.length === 1 && first === routes.quote)
      return { data, view: { kind: "quote" } };
    const shop = shopOf(data);
    if (parts.length === 1 && shop && first === shop.cartSlug)
      return { data, view: { kind: "cart" } };

    const module = Object.keys(collections).find(
      (name) => routes[name] === first,
    );
    if (module) {
      const spec = collections[module]!;
      const label = data.shell.moduleConfigs?.[module]?.label || spec.label;
      let page = 1;
      const last = rest.at(-1);
      const paged = last?.match(/^(?:trang|page)-(\d+)$/i);
      if (paged) {
        page = Number(paged[1]);
        rest.pop();
        if (page < 1 || page > 500) return null;
      }
      if (rest.length === 0) {
        const list = await client.find(spec.collection, {
          sort: spec.sort,
          limit: perPage,
          page,
          locale: site.locale,
        });
        if (!list || (page > 1 && page > list.totalPages)) return null;
        return {
          data,
          view: { kind: "index", module, base: first, label, list, page },
        };
      }
      if (rest.length !== 1) return null;
      // "/tin-tuc/<category>/trang-2" is a category page; never an item.
      const slug = rest[0]!;
      const found = await client.find(spec.collection, {
        where: { slug: { equals: slug } },
        limit: 1,
        locale: site.locale,
      });
      const doc = found?.docs[0];
      if (doc && !paged)
        return {
          data,
          view: { kind: "detail", module, base: first, label, doc },
        };
      if (spec.categories) {
        const categories = await client.find(spec.categories, {
          where: { slug: { equals: slug } },
          limit: 1,
          locale: site.locale,
        });
        const category = categories?.docs[0];
        if (category) {
          const list = await client.find(spec.collection, {
            where: { category: { in: [category.id] } },
            sort: spec.sort,
            limit: perPage,
            page,
            locale: site.locale,
          });
          if (list)
            return {
              data,
              view: {
                kind: "index",
                module,
                base: first,
                label,
                list,
                page,
                category,
              },
            };
        }
      }
      return null;
    }

    // Other pages of the tenant (policies…) when they have rich text.
    if (parts.length === 1) {
      const page = await client.getPage(first, site.locale);
      if (page?.pageContent && plainText(page.pageContent as never, 20))
        return {
          data,
          view: { kind: "page", title: page.meta?.title || first, doc: page },
        };
    }
    return null;
  },
);

// Every page also gets og:title / og:description / og:url from its own.
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const meta = await viewMetadata({ params });
  const { site: host, slug } = await params;
  const found = await view(host, slug.join("/"));
  return found ? withOpenGraph(meta, siteName(found.data.shell)) : meta;
}

async function viewMetadata({ params }: Params): Promise<Metadata> {
  const { site: host, slug } = await params;
  const found = await view(host, slug.join("/"));
  if (!found) return {};
  const { data, view: v } = found;
  const path = `/${slug.join("/")}`;
  const base = { alternates: { canonical: path } };
  const name = siteName(data.shell);
  switch (v.kind) {
    case "about":
      // The about page's own SEO fields (Payload Pages) come first.
      return {
        ...base,
        title:
          seoTitle(v.page?.meta?.title, name) ??
          (data.content.about.title || "Giới thiệu"),
        description:
          seoDescription(v.page?.meta) ||
          data.content.about.description.slice(0, 160),
        ...imageMeta(v.page?.meta),
      };
    case "contact":
      return {
        ...base,
        title: data.contact.title || "Liên hệ",
        description: data.content.contactSection.description,
      };
    case "quote":
      return {
        ...base,
        title: data.shell.moduleConfigs?.quote?.label || "Yêu cầu báo giá",
        description: data.content.contactSection.description,
      };
    case "pricing":
      return {
        ...base,
        title: v.label,
        ...(v.tables.length ? {} : { robots: { index: false, follow: true } }),
      };
    case "cart":
      return {
        ...base,
        title: "Giỏ hàng",
        robots: { index: false, follow: true },
      };
    case "page":
      return {
        ...base,
        title: seoTitle(v.doc.meta?.title, name) ?? v.title,
        description:
          v.doc.meta?.description || plainText(v.doc.pageContent as never),
        ...imageMeta(v.doc.meta),
      };
    case "index":
      return {
        ...base,
        title: v.category ? v.category.title : v.label,
        ...(v.page > 1 ? { robots: { index: false, follow: true } } : {}),
      };
    case "detail": {
      const image =
        imageUrl(v.doc.meta?.image) ??
        imageUrl(v.doc.image?.sizes?.og) ??
        imageUrl(v.doc.image);
      return {
        ...base,
        title: seoTitle(v.doc.meta?.title, name) ?? v.doc.title,
        description:
          v.doc.meta?.description ||
          v.doc.excerpt ||
          v.doc.shortDescription ||
          plainText(v.doc.content),
        openGraph: {
          title: v.doc.meta?.title || v.doc.title,
          ...(image ? { images: [image] } : {}),
          type: v.module === "news" ? "article" : "website",
        },
      };
    }
  }
}

function PageFrame({
  title,
  trail,
  siteUrl,
  children,
}: {
  title: string;
  trail: Crumb[];
  siteUrl: string;
  children: ReactNode;
}) {
  return (
    <main id="main-content">
      <header className="page-masthead">
        <div className="container">
          <Breadcrumbs items={[...trail, { label: title }]} siteUrl={siteUrl} />
          <h1 data-long-title={title.length > 45 || undefined}>{title}</h1>
        </div>
      </header>
      {children}
    </main>
  );
}

export default async function SubPage({ params }: Params) {
  const { site: host, slug } = await params;
  const found = await view(host, slug.join("/"));
  if (!found) notFound();
  const { data, view: v } = found;
  const { content, contact } = data;

  const siteUrl = data.site.siteUrl;

  if (v.kind === "about") {
    // The business's own about page blocks on Payload, else the same blocks
    // built from the template's text; any rich text the business wrote last.
    const layout = usableLayout(v.page?.layout);
    const blocks = layout.length ? layout : aboutBlocksFromContent(content);
    const heading =
      (blocks.find((block) => block.blockType === "features")?.content
        ?.title as string | undefined) ||
      content.about.title ||
      "Giới thiệu";
    return (
      <PageFrame title={heading} trail={[]} siteUrl={siteUrl}>
        <PageBlocks blocks={blocks} data={data} />
        {hasText(v.page?.pageContent) && (
          <div className="container page narrow article">
            <RichText value={v.page!.pageContent as never} />
          </div>
        )}
      </PageFrame>
    );
  }

  if (v.kind === "contact" || v.kind === "quote") {
    const form = await loadForm(data, v.kind);
    const title =
      v.kind === "quote"
        ? data.shell.moduleConfigs?.quote?.label || "Yêu cầu báo giá"
        : contact.title || "Liên hệ";
    return (
      <PageFrame title={title} trail={[]} siteUrl={siteUrl}>
        <ContactPage
          contact={contact}
          description={content.contactSection.description}
          form={form}
          kind={v.kind}
          {...(data.routes.products
            ? { productsBase: data.routes.products }
            : {})}
        />
      </PageFrame>
    );
  }

  if (v.kind === "cart") {
    const shop = shopOf(data)!;
    return (
      <PageFrame title="Giỏ hàng" trail={[]} siteUrl={siteUrl}>
        <div className="container page">
          <CartPage
            {...(data.routes.products
              ? { productsBase: data.routes.products }
              : {})}
            vatRate={shop.vatRate}
            shippingFee={shop.shippingFee}
          />
        </div>
      </PageFrame>
    );
  }

  if (v.kind === "pricing") {
    return (
      <PageFrame title={v.label} trail={[]} siteUrl={siteUrl}>
        <div className="container page">
          <PricingTables tables={v.tables} cta={v.cta} english={v.english} />
        </div>
      </PageFrame>
    );
  }

  if (v.kind === "page")
    return (
      <PageFrame title={v.title} trail={[]} siteUrl={siteUrl}>
        <div className="container page narrow article">
          <RichText value={v.doc.pageContent as never} />
        </div>
      </PageFrame>
    );

  const moduleCrumb = { label: v.label, href: `/${v.base}` };
  if (v.kind === "index") {
    const categories = await moduleCategories(data, v.module);
    const base = v.category ? `${v.base}/${v.category.slug}` : v.base;
    const trail: Crumb[] = [];
    if (v.category || v.page > 1) trail.push(moduleCrumb);
    if (v.category && v.page > 1)
      trail.push({ label: v.category.title, href: `/${base}` });
    const title = v.category?.title || v.label;

    return (
      <PageFrame
        title={v.page > 1 ? `${title} · Trang ${v.page}` : title}
        trail={trail}
        siteUrl={siteUrl}
      >
        <div className="container page">
          <CategoryLinks
            base={v.base}
            categories={categories}
            activeSlug={v.category?.slug}
          />
          {v.list.docs.length ? (
            <Cards
              docs={v.list.docs}
              base={v.base}
              heading="h2"
              showDate={v.module === "news"}
              showPrice={v.module === "products"}
              video={v.module === "videos"}
            />
          ) : (
            <p className="empty">
              {data.shell.dictionary?.noRecord || "Chưa có nội dung."}
            </p>
          )}
          <Pager base={base} page={v.page} totalPages={v.list.totalPages} />
          {v.module === "products" && v.page === 1 && (
            <CategoryIntro value={richField(v.category, "content")} />
          )}
        </div>
      </PageFrame>
    );
  }

  const [categories, items, news] = await Promise.all([
    moduleCategories(data, v.module),
    v.module === "news" ? [] : moduleItems(data, v.module),
    moduleItems(data, "news"),
  ]);
  const sidebarItems = items.filter((item) => item.id !== v.doc.id).slice(0, 4);
  const featured = news
    .filter((item) => v.module !== "news" || item.id !== v.doc.id)
    .slice(0, 4);
  const isVideo = v.module === "videos";
  const isProject = v.module === "projects";
  const image = isVideo
    ? undefined
    : (imageUrl(v.doc.image?.sizes?.card_3x2) ?? imageUrl(v.doc.image));
  const date =
    (v.module === "news" || isVideo) &&
    dateText(v.doc.publishedDate ?? v.doc.createdAt);
  const photos = isProject
    ? (v.doc.gallery ?? [])
        .map((entry) => ({
          url: imageUrl(entry?.image) ?? "",
          ...(entry?.caption ? { caption: entry.caption } : {}),
        }))
        .filter((photo) => photo.url)
        .slice(0, 40)
    : [];
  const facts = isProject
    ? (
        [
          ["Loại hình", v.doc.client],
          ["Địa điểm", v.doc.location],
          ["Năm", v.doc.year],
          ["Quy mô", v.doc.area],
          ["Hạng mục", v.doc.projectType],
        ] as Array<[string, unknown]>
      )
        .map(([label, value]) => [label, String(value ?? "").trim()])
        .filter(([, value]) => value)
    : [];
  const solutions = isProject
    ? (v.doc.solutions ?? []).map((item) => item?.trim()).filter(Boolean)
    : [];
  const description = v.doc.excerpt || v.doc.shortDescription;
  const product = v.module === "products";
  const gallery = product
    ? (v.doc.gallery ?? [])
        .map((entry) => imageUrl(entry?.image))
        .filter((url): url is string => !!url)
        .slice(0, 8)
    : [];
  const specs = product
    ? (v.doc.features ?? [])
        .map((feature) => feature?.text?.trim())
        .filter((text): text is string => !!text)
    : [];
  const status = product
    ? (
        {
          instock: "Còn hàng",
          outstock: "Hết hàng",
          preorder: "Đặt trước",
        } as Record<string, string>
      )[v.doc.pricing?.status ?? ""]
    : undefined;
  const quoteHref = data.routes.quote ? `/${data.routes.quote}` : undefined;
  const thumb =
    imageUrl(v.doc.image?.sizes?.thumbnail) ?? imageUrl(v.doc.image);
  return (
    <PageFrame title={v.doc.title} trail={[moduleCrumb]} siteUrl={siteUrl}>
      <div className="container page detail-layout">
        <article className="article detail-article">
          {date && <p className="muted">{date}</p>}
          {isVideo && (
            <VideoPlayer
              title={v.doc.title}
              thumb={videoThumb(v.doc)}
              source={videoSource(v.doc)}
              ratio={videoRatio(v.doc)}
            />
          )}
          {description && <p className="lead">{description}</p>}
          {!!facts.length && (
            <dl className="project-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {!!solutions.length && (
            <ul className="product-specs">
              {solutions.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          )}
          {product && (
            <>
              <BuyBox
                product={{
                  id: v.doc.id,
                  slug: v.doc.slug,
                  title: v.doc.title,
                  priceLabel: priceText(v.doc),
                  ...(thumb ? { image: thumb } : {}),
                  ...(typeof v.doc.pricing?.price === "number" &&
                  v.doc.pricing.price > 0
                    ? { price: v.doc.pricing.price }
                    : {}),
                  ...(typeof v.doc.pricing?.originalPrice === "number"
                    ? { originalPrice: v.doc.pricing.originalPrice }
                    : {}),
                  soldOut: v.doc.pricing?.status === "outstock",
                }}
                attributes={attributesOf(v.doc)}
                variants={variantsOf(v.doc)}
                shop={!!shopOf(data)}
                {...(quoteHref ? { quoteHref } : {})}
              />
              {(status || v.doc.pricing?.badge) && (
                <p className="product-tags">
                  {status && <span className="tag">{status}</span>}
                  {v.doc.pricing?.badge && (
                    <span className="tag accent">{v.doc.pricing.badge}</span>
                  )}
                </p>
              )}
              {!!specs.length && (
                <ul className="product-specs">
                  {specs.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              )}
            </>
          )}
          {image && (
            <img
              className="cover"
              src={image}
              alt={v.doc.image?.alt || v.doc.title}
              loading="lazy"
            />
          )}
          {gallery.length > 1 && (
            <ul className="gallery">
              {gallery.map((url, index) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={url}
                      alt={`${v.doc.title} – Ảnh ${index + 1}`}
                      loading="lazy"
                    />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <RichText value={v.doc.content} />
          {product && (
            <ProductSpecifications
              value={richField(v.doc, "specifications")}
            />
          )}
          {isProject && <ProjectGallery title={v.doc.title} photos={photos} />}
          {!product && data.routes.contact && (
            <a className="button" href={`/${data.routes.contact}`}>
              Liên hệ tư vấn <Icon name="arrow" size={18} />
            </a>
          )}
        </article>
        <DetailSidebar
          base={v.base}
          label={v.label}
          categories={categories}
          items={sidebarItems}
          featured={featured}
          newsBase={data.routes.news}
        />
      </div>
    </PageFrame>
  );
}
