// The desktop header holds a fixed number of top-level links before it wraps
// or runs into the logo. Past that, links go under one "Thêm" item (it opens
// like any submenu): first the module pages Payload adds by itself (videos,
// projects, then pricing), then the last links, never home or contact. The
// mobile menu keeps every link.
// Shared by every VibeVN template: edit it in templates/payload-starter only.
import type { MenuItem } from "./payload-client";

const spareModules = ["videos", "projects", "pricing"];

const route = (url?: string) =>
  url?.startsWith("/") ? url.split(/[?#]/, 1)[0]!.replace(/\/+$/, "") : url;

export function fitMenu(
  items: MenuItem[],
  routes: Record<string, string | undefined>,
  max: number,
  label = "Thêm",
): MenuItem[] {
  if (items.length <= max || max < 2) return items;
  const spare = spareModules.flatMap((name) =>
    routes[name] ? [`/${routes[name]}`] : [],
  );
  const keep = new Set(
    ["/", routes.contact ? `/${routes.contact}` : undefined].filter(Boolean),
  );
  const order = [
    // Module pages: videos, then projects, then pricing.
    ...spare.flatMap((url) => items.filter((item) => route(item.url) === url)),
    // Then the other links from the end.
    ...items
      .slice()
      .reverse()
      .filter(
        (item) =>
          !keep.has(route(item.url)) && !spare.includes(route(item.url) ?? ""),
      ),
  ];
  const moved = new Set<MenuItem>();
  for (const item of order) {
    if (items.length - moved.size + 1 <= max) break;
    moved.add(item);
  }
  if (!moved.size) return items;
  const shown = items.filter((item) => !moved.has(item));
  const more: MenuItem = {
    title: label,
    children: items.filter((item) => moved.has(item)),
  };
  // "Thêm" sits before contact when contact ends the list.
  const last = shown[shown.length - 1];
  return last && keep.has(route(last.url)) && route(last.url) !== "/"
    ? [...shown.slice(0, -1), more, last]
    : [...shown, more];
}

// Payload's menus as VibeVN sends them (provision "menus", 2026-12-19): the
// order is Payload's, an item with no link or "#" is a group (it opens its
// children, it is not a link), an item with neither link nor children is
// dropped. Every other link stays: the backend decides the menu.
export function cleanMenu(items: MenuItem[] | undefined): MenuItem[] {
  return (items ?? []).flatMap((item) => {
    if (!item || typeof item.title !== "string" || !item.title.trim()) return [];
    const url =
      typeof item.url === "string" && item.url.trim() && item.url.trim() !== "#"
        ? item.url.trim()
        : undefined;
    const children = cleanMenu(item.children);
    if (!url && !children.length) return [];
    const { url: _url, children: _children, ...rest } = item;
    return [
      {
        ...rest,
        ...(url ? { url } : {}),
        ...(children.length ? { children } : {}),
      },
    ];
  });
}

// Policy pages (Bộ Công Thương registration) in the footer's order, the
// owner's nine: Vietnamese slugs, then the English ones.
export const policyPaths = [
  "chinh-sach-gia",
  "chinh-sach-giai-quyet-khieu-nai",
  "chinh-sach-ho-tro-khach-hang",
  "dieu-khoan-dich-vu",
  "chinh-sach-bao-mat",
  "chinh-sach-bao-hanh",
  "chinh-sach-doi-tra",
  "chinh-sach-mua-hang",
  "chinh-sach-van-chuyen",
  "pricing-policy",
  "complaints-policy",
  "customer-support-policy",
  "terms-of-service",
  "privacy-policy",
  "warranty-policy",
  "return-policy",
  "purchase-policy",
  "shipping-policy",
];

const slugOf = (url?: string) =>
  url?.startsWith("/") ? (route(url) ?? "").replace(/^\/+/, "") : undefined;

// The footer's policy column: a group titled "Chính sách" (or Policies,
// Legal…), or one whose links are all policy pages.
function isPolicyGroup(item: MenuItem): boolean {
  if (item.url || !item.children?.length) return false;
  if (/chính sách|chinh sach|pháp lý|điều khoản|polic|legal|terms/i.test(item.title))
    return true;
  return item.children.every((child) =>
    policyPaths.includes(slugOf(child.url) ?? ""),
  );
}

// The footer link column: Payload's footer menu (location "footer"): the
// links of its columns (a top item with children is a column), the policy
// column left out. A footer with no other link: the header menu, as before.
export function footerMenu(
  footer: MenuItem[] | undefined,
  header: MenuItem[],
): MenuItem[] {
  const links = cleanMenu(footer)
    .filter((item) => !isPolicyGroup(item))
    .flatMap((item) => (item.url ? [{ ...item, children: undefined }] : item.children ?? []))
    .filter((item) => item.url)
    .map(({ children: _children, ...item }) => item);
  return links.length ? links : header;
}

// The title of the footer's link column: the first column of Payload's
// footer menu that is not the policy column.
export function footerTitle(footer: MenuItem[] | undefined): string | undefined {
  return cleanMenu(footer).find(
    (item) => !item.url && item.children?.length && !isPolicyGroup(item),
  )?.title;
}

// The policy column's title in the footer menu.
export function policyTitle(footer: MenuItem[] | undefined): string | undefined {
  return cleanMenu(footer).find(isPolicyGroup)?.title;
}

// The footer's policy column: the footer menu's policy group when it has
// pages of this site, else the policy pages that have text. A site always
// keeps the column, whatever the menu holds.
export function menuPolicies<T extends { slug: string; title: string }>(
  footer: MenuItem[] | undefined,
  pages: T[],
): Array<{ slug: string; title: string }> {
  const group = cleanMenu(footer).find(isPolicyGroup);
  const links = (group?.children ?? []).flatMap((item) => {
    const slug = slugOf(item.url);
    return slug ? [{ slug, title: item.title }] : [];
  });
  return links.length ? links : pages;
}
