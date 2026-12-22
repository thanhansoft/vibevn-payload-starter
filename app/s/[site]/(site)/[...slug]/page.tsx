import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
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
  docIn,
  loadSite,
  slugIn,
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
import { languageAlternates } from "@/lib/alternates";
import { prefixOf, withPrefix } from "@/lib/vibevn/locale";
import type { Doc, FindResult } from "@/lib/vibevn/payload-client";
import { hasPageText, pageHasContent, pageTitle } from "@/lib/page-view";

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
  | { kind: "pricing"; label: string; cta: string; locale: string; tables: PricingTable[] }
  | {
      kind: "page";
      title: string;
      doc: {
        pageContent?: unknown;
        pageContentPosition?: string;
        layout?: unknown;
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

type Found = { data: SiteData; view: View } | { redirect: string } | null;

const siteNameOf = (data: SiteData) =>
  siteName(data.shell, data.site.locale !== data.site.defaultLocale);

const decoded = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

// The page's path below the language prefix, as segments: what the URL had
// after /<lang>, with a segment the middleware took for a language the site
// does not have put back in front.
function partsOf(data: SiteData, path: string) {
  return [
    ...(data.extra ? [data.extra] : []),
    ...path.split("/").filter(Boolean).map(decoded),
  ];
}

// A document of a module or category by its slug in the language being
// viewed. A language other than the default may not have its own slug yet
// (Payload then gives the default's): the default language's slug finds the
// document too, and `moved` says when this language has another one.
async function findBySlug(
  data: SiteData,
  collection: string,
  slug: string,
): Promise<{ doc: Doc; moved?: string } | null> {
  const { client, site } = data;
  const found = await client.find(collection, {
    where: { slug: { equals: slug } },
    limit: 1,
    locale: site.locale,
  });
  const doc = found?.docs[0];
  if (doc) return { doc };
  if (site.locale === site.defaultLocale) return null;
  const other = await slugIn(
    client,
    collection,
    slug,
    site.defaultLocale,
    site.locale,
  );
  if (!other) return null;
  return other.slug && other.slug !== slug
    ? { doc: other, moved: other.slug }
    : { doc: other };
}

// Same paths as Infocom's own frontend: /<module>, /<module>/trang-2,
// /<module>/<item>, and for news /<module>/<category>; in another language
// /<lang>/<its module root>/<its slug>.
async function resolve(data: SiteData, parts: string[]): Promise<Found> {
  const { segments, routes, client, site } = data;
  const [first, ...rest] = parts;
  if (!first) return null;
  if (parts.length === 1 && first === segments.about) {
    const page = await client
      .getPage(segments.about!, site.locale)
      .catch(() => null);
    return { data, view: { kind: "about", page } };
  }
  if (parts.length === 1 && first === segments.contact)
    return { data, view: { kind: "contact" } };
  if (parts.length === 1 && first === segments.pricing) {
    // Payload's pricing module. No table yet: the page asks for a quote
    // (the menu links here), noindex and out of the sitemap.
    const tables = await loadPricingTables(data);
    return {
      data,
      view: {
        kind: "pricing",
        label: pricingLabel(data),
        cta: pricingCta(data),
        locale: site.locale,
        tables,
      },
    };
  }
  if (parts.length === 1 && first === segments.quote)
    return { data, view: { kind: "quote" } };
  const shop = shopOf(data);
  if (parts.length === 1 && shop && first === shop.cartSlug)
    return { data, view: { kind: "cart" } };

  const module = Object.keys(collections).find(
    (name) => segments[name] === first,
  );
  if (module) {
    const spec = collections[module]!;
    const base = routes[module]!;
    const label =
      data.shell.moduleConfigs?.[module]?.label ||
      (data.text as unknown as Record<string, string>)[module] ||
      spec.label;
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
        view: { kind: "index", module, base, label, list, page },
      };
    }
    if (rest.length !== 1) return null;
    const slug = rest[0]!;
    const item = paged ? null : await findBySlug(data, spec.collection, slug);
    if (item?.moved) return { redirect: `/${base}/${item.moved}` };
    if (item)
      return {
        data,
        view: { kind: "detail", module, base, label, doc: item.doc },
      };
    if (spec.categories) {
      const found = await findBySlug(data, spec.categories, slug);
      if (found?.moved)
        return {
          redirect: `/${base}/${found.moved}${page > 1 ? `/trang-${page}` : ""}`,
        };
      const category = found?.doc;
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
              base,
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

  // Another language's module root after this language's prefix
  // (/ko/san-pham/x): sent to this language's root when the page is there.
  if (site.locale !== site.defaultLocale) {
    const other = data.moduleOf(first);
    const root = other ? segments[other] : undefined;
    if (root && root !== first) {
      const moved = [root, ...rest];
      const found = await resolve(data, moved);
      if (found)
        return {
          redirect:
            "redirect" in found ? found.redirect : `/${moved.join("/")}`,
        };
      return null;
    }
  }

  if (parts.length === 1) {
    const [page, found] = await Promise.all([
      client.getPage(first, site.locale),
      findBySlug(data, "pages", first).catch(() => null),
    ]);
    if (!page || !pageHasContent(page)) return null;
    // An address with another language's slug (/ko/nha-may-cong-nghe) goes
    // to this language's own (/ko/facilities-and-technology).
    const own = found?.moved ?? found?.doc.slug;
    if (own && own !== first) return { redirect: `/${own}` };
    return {
      data,
      view: {
        kind: "page",
        title: pageTitle(page, found?.doc.title, first),
        doc: page,
      },
    };
  }
  return null;
}

const view = cache(async (host: string, path: string): Promise<Found> => {
  const data = await loadSite(host);
  if (!data) return null;
  return resolve(data, partsOf(data, path));
});

// Loads the page, or answers with the permanent redirect / 404.
async function viewOrStop(host: string, path: string) {
  const found = await view(host, path);
  if (found && "redirect" in found) {
    const data = await loadSite(host);
    permanentRedirect(withPrefix(data?.site.prefix ?? "", found.redirect));
  }
  return found;
}

// This page's address in every language of the site (hreflang, the
// language menu): the module's root and the item's slug in each.
async function alternatePaths(
  data: SiteData,
  v: View,
  parts: string[],
): Promise<Record<string, string> | undefined> {
  const { site, client } = data;
  if (site.locales.length < 2) return undefined;
  const entries = await Promise.all(
    site.locales.map(async (locale) => {
      const segments = data.segmentsByLocale[locale] ?? data.segments;
      const prefix = prefixOf(locale, site.defaultLocale);
      const at = (...path: Array<string | undefined>) =>
        withPrefix(prefix, `/${path.filter(Boolean).join("/")}`);
      const docSlug = async (collection: string, doc: Doc) =>
        locale === site.locale
          ? doc.slug
          : ((await docIn(client, collection, doc.id, locale))?.slug ??
            doc.slug);
      let path: string;
      switch (v.kind) {
        case "about":
        case "contact":
        case "quote":
        case "pricing":
          path = at(segments[v.kind]);
          break;
        case "cart":
          path = at(parts[0]);
          break;
        case "page": {
          const doc = await slugIn(
            client,
            "pages",
            parts[0]!,
            site.locale,
            locale,
          );
          path = at(doc?.slug ?? parts[0]);
          break;
        }
        case "index": {
          const spec = collections[v.module]!;
          path = at(
            segments[v.module],
            v.category && spec.categories
              ? await docSlug(spec.categories, v.category)
              : undefined,
            v.page > 1 ? `trang-${v.page}` : undefined,
          );
          break;
        }
        case "detail":
          path = at(
            segments[v.module],
            await docSlug(collections[v.module]!.collection, v.doc),
          );
          break;
      }
      return [locale, path] as const;
    }),
  );
  return Object.fromEntries(entries);
}

// Every page also gets og:title / og:description / og:url from its own.
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const meta = await viewMetadata({ params });
  const { site: host, slug } = await params;
  const found = await viewOrStop(host, slug.join("/"));
  return found && "data" in found
    ? withOpenGraph(meta, siteNameOf(found.data))
    : meta;
}

async function viewMetadata({ params }: Params): Promise<Metadata> {
  const { site: host, slug } = await params;
  const found = await viewOrStop(host, slug.join("/"));
  if (!found || !("data" in found)) return {};
  const { data, view: v } = found;
  const parts = partsOf(data, slug.join("/"));
  const path = withPrefix(data.site.prefix, `/${parts.join("/")}`);
  const base = {
    alternates: languageAlternates(
      data,
      path,
      await alternatePaths(data, v, parts),
    ),
  };
  const name = siteNameOf(data);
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
          v.doc.meta?.description ||
          plainText(v.doc.pageContent as never) ||
          blocksText(v.doc.layout),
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
  const found = await viewOrStop(host, slug.join("/"));
  if (!found || !("data" in found)) notFound();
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
          <PricingTables tables={v.tables} cta={v.cta} locale={v.locale} />
        </div>
      </PageFrame>
    );
  }

  if (v.kind === "page") {
    const blocks = usableLayout(v.doc.layout);
    const text = hasPageText(v.doc.pageContent) && (
      <div className="container page narrow article">
        <RichText value={v.doc.pageContent as never} />
      </div>
    );
    const before = v.doc.pageContentPosition === "beforeLayout";
    return (
      <PageFrame title={v.title} trail={[]} siteUrl={siteUrl}>
        {before && text}
        {blocks.length > 0 && <PageBlocks blocks={blocks} data={data} />}
        {!before && text}
      </PageFrame>
    );
  }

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

// A page of blocks only: the first block's text, for the meta description.
function blocksText(layout: unknown): string {
  for (const block of usableLayout(layout)) {
    const content = (block as { content?: { description?: unknown } }).content;
    const text = content?.description;
    if (typeof text === "string" && text.trim())
      return text.replace(/\s+/g, " ").trim().slice(0, 160);
  }
  return "";
}
