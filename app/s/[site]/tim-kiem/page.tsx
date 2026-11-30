import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { Icon } from "@/components/icon";
import { Cards } from "@/components/sections";
import { loadSite } from "@/lib/data";

// Results depend on the query: rendered per request, never cached as a page.
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ site: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
};

const queryOf = (q: string | string[] | undefined) =>
  (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 100) ?? "";

export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const q = queryOf((await searchParams).q);
  return {
    title: q ? `Tìm kiếm: ${q}` : "Tìm kiếm",
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const data = await loadSite((await params).site);
  if (!data) notFound();
  const q = queryOf((await searchParams).q);
  const result = q
    ? await data.client.search(q, data.site.locale).catch(() => null)
    : null;
  const groups = [
    {
      key: "products",
      label: "Sản phẩm",
      base: data.routes.products,
      docs: result?.products,
    },
    {
      key: "services",
      label: "Dịch vụ",
      base: data.routes.services,
      docs: result?.services,
    },
    {
      key: "news",
      label: "Tin tức",
      base: data.routes.news,
      docs: result?.news,
    },
  ].filter((group) => group.base && group.docs?.length);
  const pages = (result?.pages ?? []).filter((page) => page.slug && page.title);
  const found = groups.length > 0 || pages.length > 0;
  const title = q ? `Kết quả cho “${q}”` : "Tìm kiếm";

  return (
    <main id="main-content">
      <header className="page-masthead">
        <div className="container">
          <Breadcrumbs
            items={[{ label: "Tìm kiếm" }]}
            siteUrl={data.site.siteUrl}
          />
          <h1 data-long-title={title.length > 45 || undefined}>{title}</h1>
        </div>
      </header>
      <div className="container page">
        <form
          action="/tim-kiem"
          method="get"
          role="search"
          className="search-page-form"
        >
          <label className="visually-hidden" htmlFor="search-page-q">
            Tìm kiếm
          </label>
          <div className="search-field">
            <input
              id="search-page-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Bạn đang tìm gì?"
              maxLength={100}
              required
            />
            <button type="submit" aria-label="Tìm">
              <Icon name="search" />
            </button>
          </div>
        </form>
        {q && !found && (
          <p className="empty">
            Không tìm thấy kết quả phù hợp. Hãy thử từ khoá khác.
          </p>
        )}
        {groups.map((group) => (
          <section className="search-group" key={group.key}>
            <h2>{group.label}</h2>
            <Cards
              docs={group.docs!}
              base={group.base!}
              showPrice={group.key === "products"}
              showDate={group.key === "news"}
            />
          </section>
        ))}
        {pages.length > 0 && (
          <section className="search-group">
            <h2>Trang</h2>
            <ul className="search-pages">
              {pages.map((page) => (
                <li key={page.id}>
                  <a href={page.slug === "home" ? "/" : `/${page.slug}`}>
                    {page.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
