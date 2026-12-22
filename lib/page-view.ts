// A Payload page shown at /<slug> (not a module): whether it has anything to
// show, and its title.
import { usableLayout } from "@/lib/blocks";
import { plainText } from "@/lib/vibevn/lexical";

// The page's text (pageContent) has words in it.
export const hasPageText = (value: unknown): boolean =>
  !!value && !!plainText(value as never, 20);

// A page made of blocks (features, timeline, cta…) counts as much as one
// written as text (a policy page).
export function pageHasContent(page: {
  layout?: unknown;
  pageContent?: unknown;
}): boolean {
  return usableLayout(page.layout).length > 0 || hasPageText(page.pageContent);
}

// The page's own title in the language viewed: the document's title, else
// its breadcrumb, else its SEO title without the " | …" ending, else the
// address.
export function pageTitle(
  page: { meta?: { title?: string }; breadcrumbs?: unknown },
  title: string | undefined,
  slug: string,
): string {
  const crumbs = Array.isArray(page.breadcrumbs) ? page.breadcrumbs : [];
  const crumb = (crumbs.at(-1) as { label?: unknown } | undefined)?.label;
  const seo = page.meta?.title?.split(" | ")[0];
  return (
    title?.trim() ||
    (typeof crumb === "string" ? crumb.trim() : "") ||
    seo?.trim() ||
    slug
  );
}
