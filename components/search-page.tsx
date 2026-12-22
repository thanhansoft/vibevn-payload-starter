// The search page, shared by app/s/[site]/(site)/tim-kiem and .../search.
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { Icon } from "@/components/icon";
import { Cards } from "@/components/sections";
import { loadSite } from "@/lib/data";
import { wordsFor } from "@/lib/vibevn/words";
import { searchPath } from "@/lib/vibevn/locale";

export type SearchProps = {
  params: Promise<{ site: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
};

const queryOf = (q: string | string[] | undefined) =>
  (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 100) ?? "";

export async function searchMetadata({
  params,
  searchParams,
}: SearchProps): Promise<Metadata> {
  const data = await loadSite((await params).site);
  const text = data?.text ?? wordsFor("vi");
  const q = queryOf((await searchParams).q);
  return {
    title: q ? text.searchFor(q) : text.search,
    robots: { index: false, follow: true },
  };
}

// Served at /tim-kiem and at /search (both routes call it). Each
// language has one of them (searchPath): the other one sends there, query
// kept, so old links (/ko/tim-kiem?q=…) still work.
export async function searchPage(
  { params, searchParams }: SearchProps,
  served: "/tim-kiem" | "/search",
) {
  const data = await loadSite((await params).site);
  // "/tv/tim-kiem": no such page ("tv" is not one of the site's languages).
  if (!data || data.extra) notFound();
  const { text, link } = data;
  const q = queryOf((await searchParams).q);
  const path = searchPath(data.site.locale);
  if (served !== path)
    permanentRedirect(
      data.link(q ? `${path}?q=${encodeURIComponent(q)}` : path),
    );
  const result = q
    ? await data.client.search(q, data.site.locale).catch(() => null)
    : null;
  const groups = [
    {
      key: "products",
      label: text.products,
      base: data.routes.products,
      docs: result?.products,
    },
    {
      key: "services",
      label: text.services,
      base: data.routes.services,
      docs: result?.services,
    },
    {
      key: "news",
      label: text.news,
      base: data.routes.news,
      docs: result?.news,
    },
  ].filter((group) => group.base && group.docs?.length);
  const pages = (result?.pages ?? []).filter((page) => page.slug && page.title);
  const found = groups.length > 0 || pages.length > 0;
  const title = q ? text.resultsFor(q) : text.search;

  return (
    <main id="main-content">
      <header className="page-masthead">
        <div className="container">
          <Breadcrumbs
            items={[{ label: text.search }]}
            siteUrl={data.site.siteUrl}
          />
          <h1 data-long-title={title.length > 45 || undefined}>{title}</h1>
        </div>
      </header>
      <div className="container page">
        <form
          action={link(path)}
          method="get"
          role="search"
          className="search-page-form"
        >
          <label className="visually-hidden" htmlFor="search-page-q">
            {text.search}
          </label>
          <div className="search-field">
            <input
              id="search-page-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder={text.searchPageHint}
              maxLength={100}
              required
            />
            <button type="submit" aria-label={text.searchGo}>
              <Icon name="search" />
            </button>
          </div>
        </form>
        {q && !found && (
          <p className="empty">{text.noResults}</p>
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
            <h2>{text.pagesGroup}</h2>
            <ul className="search-pages">
              {pages.map((page) => (
                <li key={page.id}>
                  <a href={link(page.slug === "home" ? "/" : `/${page.slug}`)}>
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
