import { cache } from "react";

import type { SiteData } from "@/lib/data";
import type { Doc, MenuItem } from "@/lib/vibevn/payload-client";

export const collections: Record<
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
  videos: {
    collection: "videos",
    categories: "video-categories",
    sort: "-publishedDate",
    label: "Video",
  },
  projects: {
    collection: "projects",
    categories: "project-categories",
    sort: "-publishedDate",
    label: "Dự án",
  },
};

export const moduleCategories = cache(
  async (data: SiteData, module: string): Promise<Doc[]> => {
    const collection = collections[module]?.categories;
    if (!collection) return [];
    const load = (page: number) =>
      data.client
        .find(collection, {
          sort: "title",
          limit: 100,
          page,
          locale: data.site.locale,
        })
        .catch(() => null);
    const result = await load(1);
    if (!result) return [];
    const remaining = await Promise.all(
      Array.from({ length: Math.max(0, result.totalPages - 1) }, (_, index) =>
        load(index + 2),
      ),
    );
    return [result, ...remaining]
      .flatMap((page) => page?.docs ?? [])
      .filter((category) => category.slug && category.title);
  },
);

export const moduleItems = cache(
  async (data: SiteData, module: string): Promise<Doc[]> => {
    const spec = collections[module];
    if (!spec || !data.routes[module]) return [];
    const result = await data.client
      .find(spec.collection, {
        sort: spec.sort,
        limit: 5,
        locale: data.site.locale,
      })
      .catch(() => null);
    return result?.docs.filter((doc) => doc.slug && doc.title) ?? [];
  },
);

export function itemLinks(base: string, docs: Doc[]): MenuItem[] {
  return docs.map(({ slug, title }) => ({ title, url: `/${base}/${slug}` }));
}

export async function headerMenu(data: SiteData): Promise<MenuItem[]> {
  return Promise.all(
    data.nav.map(async (item) => {
      const module = Object.keys(collections).find(
        (key) =>
          item.url === `/${data.routes[key]}` ||
          item.url === `/${data.routes[key]}/`,
      );
      if (!module || !data.routes[module]) return item;
      const categories = await moduleCategories(data, module);
      const children = item.children ?? [];
      const docs = categories.length
        ? categories
        : children.length
          ? []
          : await moduleItems(data, module);
      const generated = itemLinks(data.routes[module], docs);
      return {
        ...item,
        children: [
          ...children,
          ...generated.filter(
            (link) => !children.some((child) => child.url === link.url),
          ),
        ],
      };
    }),
  );
}
