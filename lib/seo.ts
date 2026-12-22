// The customer's own SEO fields (Payload "SEO" tab: meta.title,
// meta.description, meta.image) win over what the template makes from its
// text.
import type { Metadata } from "next";

import type { Shell } from "@/lib/vibevn/payload-client";

type Meta =
  | { title?: string; description?: string; image?: unknown }
  | null
  | undefined;

// The name the layout's title template adds: "%s | <name>". The default
// language keeps the legal name first (titles of running sites stay the
// same); another language takes the short name, which Payload translates,
// since the legal name has one spelling in every language.
export function siteName(
  shell: Pick<Shell, "branding">,
  secondary = false,
): string {
  const { fullName, shortName } = shell.branding;
  const first = secondary ? shortName?.trim() : fullName?.trim();
  return first || fullName?.trim() || shortName?.trim() || "";
}

const plain = (text: string) =>
  text.replace(/\|/g, " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("vi");

// The customer's SEO title, or undefined when there is none. A title that
// already names the business is shown as is ("Hồng Thái Store – Sửa điện
// thoại" must not become "… | Hồng Thái Store"), and so is one that already
// has its own " | …" ending (a translated title naming the business in that
// language); any other title gets the layout's " | <name>" like the
// template's own titles.
export function seoTitle(
  title: string | undefined,
  name: string,
): Metadata["title"] | undefined {
  const text = title?.trim();
  if (!text) return undefined;
  const brand = plain(name);
  return (brand && plain(text).includes(brand)) || / \| \S/.test(text)
    ? { absolute: text }
    : text;
}

export function seoDescription(meta: Meta) {
  return meta?.description?.trim() || undefined;
}

// The SEO tab's "Meta Image": a URL, or a media document with one.
export function seoImage(meta: Meta): string | undefined {
  const image = meta?.image;
  if (typeof image === "string") return image.trim() || undefined;
  if (image && typeof image === "object" && "url" in image) {
    const url = (image as { url?: unknown }).url;
    return typeof url === "string" && url ? url : undefined;
  }
  return undefined;
}

// og:image (and through withOpenGraph twitter:image) from "Meta Image".
export function imageMeta(meta: Meta): Metadata {
  const image = seoImage(meta);
  return image ? { openGraph: { images: [image] } } : {};
}

// Title, description and picture of a Payload page from its SEO fields, left
// out when empty so the layout's (or the caller's) values stay.
export function pageMeta(meta: Meta, name: string): Metadata {
  const title = seoTitle(meta?.title, name);
  const description = seoDescription(meta);
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...imageMeta(meta),
  };
}

// The title as the browser tab shows it (the layout adds " | <name>" to a
// plain string), for og:title.
export function titleText(
  title: Metadata["title"],
  name: string,
): string | undefined {
  if (!title) return undefined;
  if (typeof title === "string") return name ? `${title} | ${name}` : title;
  if ("absolute" in title && title.absolute) return title.absolute;
  if ("default" in title) return title.default;
  return undefined;
}

// og:title, og:description and og:url from the page's own title,
// description and canonical, so a shared link shows what search shows. The
// page's own openGraph (a detail page's picture and type) stays on top.
export function withOpenGraph(meta: Metadata, name: string): Metadata {
  const title = titleText(meta.title, name);
  if (!title) return meta;
  const description =
    typeof meta.description === "string" ? meta.description : undefined;
  const url = meta.alternates?.canonical;
  const images = meta.openGraph?.images;
  return {
    ...meta,
    openGraph: {
      type: "website",
      title,
      ...(description ? { description } : {}),
      ...(typeof url === "string" ? { url } : {}),
      ...(name ? { siteName: name } : {}),
      ...meta.openGraph,
    } as Metadata["openGraph"],
    // A page with a picture shares as a large card on X / Zalo too.
    ...(images && !meta.twitter
      ? {
          twitter: {
            card: "summary_large_image",
            title,
            ...(description ? { description } : {}),
            images,
          },
        }
      : {}),
  };
}

// The layout's "%s | <name>" template only reaches pages below it, not the
// home page beside it: give the home page its full title.
export function fullTitle(meta: Metadata, name: string): Metadata {
  const text = typeof meta.title === "string" ? titleText(meta.title, name) : undefined;
  return text ? { ...meta, title: { absolute: text } } : meta;
}
