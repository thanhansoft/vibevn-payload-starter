import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { ContactForm } from "@/components/contact-form";
import { Cards, Pager, dateText } from "@/components/sections";
import {
  hasText,
  imageUrl,
  loadSite,
  oldPriceText,
  priceText,
  telHref,
  type SiteData,
} from "@/lib/data";
import { RichText, plainText } from "@/lib/vibevn/lexical";
import type { Doc, FindResult } from "@/lib/vibevn/payload-client";

export const revalidate = 60;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ site: string; slug: string[] }> };

const perPage = 9;
const collections: Record<
  string,
  { collection: string; categories?: string; sort: string; label: string }
> = {
  services: { collection: "services", sort: "sort", label: "Dịch vụ" },
  products: {
    collection: "products",
    categories: "product-categories",
    sort: "-createdAt",
    label: "Sản phẩm",
  },
  news: {
    collection: "news-posts",
    categories: "news-categories",
    sort: "-publishedDate",
    label: "Tin tức",
  },
};

type View =
  | { kind: "about"; page: { pageContent?: unknown } | null }
  | { kind: "contact" }
  | {
      kind: "page";
      title: string;
      doc: {
        pageContent?: unknown;
        meta?: { title?: string; description?: string };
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
    // A quote request is a message like any other here.
    if (
      parts.length === 1 &&
      (first === routes.contact || first === routes.quote)
    )
      return { data, view: { kind: "contact" } };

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

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { site: host, slug } = await params;
  const found = await view(host, slug.join("/"));
  if (!found) return {};
  const { data, view: v } = found;
  const path = `/${slug.join("/")}`;
  const base = { alternates: { canonical: path } };
  switch (v.kind) {
    case "about":
      return {
        ...base,
        title: data.content.aboutTitle,
        description: data.content.aboutBody.slice(0, 160),
      };
    case "contact":
      return {
        ...base,
        title: data.contact.title || "Liên hệ",
        description: data.content.ctaBody,
      };
    case "page":
      return {
        ...base,
        title: v.doc.meta?.title || v.title,
        description:
          v.doc.meta?.description || plainText(v.doc.pageContent as never),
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
        title: v.doc.meta?.title || v.doc.title,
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

export default async function SubPage({ params }: Params) {
  const { site: host, slug } = await params;
  const found = await view(host, slug.join("/"));
  if (!found) notFound();
  const { data, view: v } = found;
  const { content, contact } = data;
  const hotline = contact.hotline || contact.phone;
  const siteUrl = data.site.siteUrl;

  if (v.kind === "about")
    return (
      <main className="container page">
        <Breadcrumbs
          siteUrl={siteUrl}
          items={[{ label: content.aboutTitle }]}
        />
        <h1>{content.aboutTitle}</h1>
        <div className="split">
          <img src={content.aboutImage} alt={content.aboutTitle} />
          <div>
            {content.aboutBody
              .split(/\n{2,}/)
              .filter(Boolean)
              .map((text) => (
                <p key={text}>{text}</p>
              ))}
          </div>
        </div>
        {hasText(v.page?.pageContent) ? (
          <RichText value={v.page!.pageContent as never} />
        ) : null}
        <h2>{content.uspTitle}</h2>
        <div className="usp">
          {content.usp.map((item) => (
            <div key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>
          ))}
        </div>
      </main>
    );

  if (v.kind === "contact")
    return (
      <main className="container page">
        <Breadcrumbs
          siteUrl={siteUrl}
          items={[{ label: contact.title || "Liên hệ" }]}
        />
        <div className="split">
          <div>
            <h1>{contact.title || "Liên hệ"}</h1>
            <p>{content.ctaBody}</p>
            {contact.address ? <p>{contact.address}</p> : null}
            {hotline ? (
              <p>
                <a className="button" href={telHref(hotline)}>
                  {hotline}
                </a>
              </p>
            ) : null}
            {contact.email ? (
              <p>
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </p>
            ) : null}
            {contact.workingHours ? <p>{contact.workingHours}</p> : null}
          </div>
          <ContactForm labels={contact} />
        </div>
      </main>
    );

  if (v.kind === "page")
    return (
      <main className="container page narrow">
        <Breadcrumbs siteUrl={siteUrl} items={[{ label: v.title }]} />
        <h1>{v.title}</h1>
        <RichText value={v.doc.pageContent as never} />
      </main>
    );

  if (v.kind === "index")
    return (
      <main className="container page">
        <Breadcrumbs
          siteUrl={siteUrl}
          items={
            v.category
              ? [
                  { label: v.label, href: `/${v.base}` },
                  { label: v.category.title },
                ]
              : [{ label: v.label }]
          }
        />
        <h1>{v.category ? v.category.title : v.label}</h1>
        {v.list.docs.length ? (
          <Cards
            docs={v.list.docs}
            base={v.base}
            showDate={v.module === "news"}
            showPrice={v.module === "products"}
          />
        ) : (
          <p className="empty">
            {data.shell.dictionary?.noRecord || "Chưa có bài viết."}
          </p>
        )}
        <Pager
          base={v.category ? `${v.base}/${v.category.slug}` : v.base}
          page={v.page}
          totalPages={v.list.totalPages}
        />
      </main>
    );

  const image = imageUrl(v.doc.image?.sizes?.card_3x2) ?? imageUrl(v.doc.image);
  return (
    <main className="container page narrow">
      <Breadcrumbs
        siteUrl={siteUrl}
        items={[{ label: v.label, href: `/${v.base}` }, { label: v.doc.title }]}
      />
      <h1>{v.doc.title}</h1>
      {v.module === "news" &&
      dateText(v.doc.publishedDate ?? v.doc.createdAt) ? (
        <p className="muted">
          {dateText(v.doc.publishedDate ?? v.doc.createdAt)}
        </p>
      ) : null}
      {image ? (
        <img
          className="cover"
          src={image}
          alt={v.doc.image?.alt || v.doc.title}
        />
      ) : null}
      {v.module === "products" ? (
        <p className="price big">
          <strong>{priceText(v.doc)}</strong>
          {oldPriceText(v.doc) ? <s>{oldPriceText(v.doc)}</s> : null}
        </p>
      ) : null}
      {v.doc.excerpt || v.doc.shortDescription ? (
        <p className="lead">{v.doc.excerpt || v.doc.shortDescription}</p>
      ) : null}
      <RichText value={v.doc.content} />
      {data.routes.contact ? (
        <p>
          <a className="button" href={`/${data.routes.contact}`}>
            {content.heroCtaLabel}
          </a>
        </p>
      ) : null}
    </main>
  );
}
