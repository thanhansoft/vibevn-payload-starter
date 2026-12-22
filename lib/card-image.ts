// A card's picture (product, news, service, project…) in the size it is
// shown at, not the original, and never cut to another shape: the browser
// picks from srcset with the card's `sizes`. Payload's CDN photos are scaled
// by Next's image service; any other photo offers only the Payload sizes
// that have its shape (Payload's own 3:2 sizes crop a 4:3 or square photo).
// With neither, the original as before.

type Size = { url?: string | null; width?: number | null; height?: number | null };
type Media = Size & { sizes?: Record<string, Size | null | undefined> | null };

export interface CardImage {
  src: string;
  srcSet?: string;
}

// Shown widths of the cards, for <img sizes>.
export const cardSizes = {
  // .cards: auto-fit columns of at least ~275px (four of ~290px at 1440).
  cards: "(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 300px",
  // .shop-grid: 1, then 2 (600px), then 4 (1024px) columns.
  shop: "(max-width: 599px) 92vw, (max-width: 1023px) 46vw, 290px",
  // Small list thumbnails (sidebar, recent posts).
  thumb: "120px",
} as const;

const sameShape = (a: number, b: number) => Math.abs(a - b) / b < 0.02;

// Payload's CDN: Next's image service (/_next/image, next.config images)
// scales its photos to a width and keeps them (webp). Only these widths.
const resizable = /^https:\/\/cdn\.infocom\.vn\//;
export const resizeWidths = [256, 384, 640, 828, 1080];
const resized = (url: string, width: number) =>
  `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;

// The photo at every listed width below its own, then the photo itself.
function scaled(url: string, width: number | null | undefined): CardImage {
  const widths = resizeWidths.filter((w) => !width || w < width);
  const set = widths.map((w) => `${resized(url, w)} ${w}w`);
  if (width && width <= 1200) set.push(`${url} ${width}w`);
  else set.push(`${resized(url, 1200)} 1200w`);
  return { src: resized(url, 640), srcSet: set.join(", ") };
}

export function cardImage(image: unknown): CardImage | undefined {
  if (typeof image === "string")
    return image ? (resizable.test(image) ? scaled(image, undefined) : { src: image }) : undefined;
  if (!image || typeof image !== "object") return undefined;
  const media = image as Media;
  const original = typeof media.url === "string" && media.url ? media.url : undefined;
  const { width, height } = media;
  if (original && resizable.test(original)) return scaled(original, width);
  if (!width || !height) return original ? { src: original } : undefined;
  const shape = width / height;
  const seen = new Set<number>();
  const whole = Object.values(media.sizes ?? {})
    .filter(
      (size): size is Required<{ url: string; width: number; height: number }> =>
        !!size?.url &&
        !!size.width &&
        !!size.height &&
        size.width >= 200 &&
        size.width < width &&
        sameShape(size.width / size.height, shape),
    )
    .sort((a, b) => a.width - b.width)
    .filter((size) => !seen.has(size.width) && !!seen.add(size.width))
    .map((size) => ({ url: size.url, width: size.width }));
  if (!whole.length) return original ? { src: original } : undefined;
  if (original) whole.push({ url: original, width });
  // For browsers without srcset: a mid size (about 800px).
  const src = (whole.find((size) => size.width >= 700) ?? whole.at(-1)!).url;
  return {
    src,
    srcSet: whole.map((size) => `${size.url} ${size.width}w`).join(", "),
  };
}

// srcSet and sizes for an <img>, left out when there is only one file.
export const imgSet = (image: CardImage | undefined, sizes: string) =>
  image?.srcSet ? { srcSet: image.srcSet, sizes } : {};

// One file of at least `width` px, for a small picture drawn without
// srcset (a sidebar list): the first listed width that is enough.
export function cardSrc(image: unknown, width: number): string | undefined {
  const picture = cardImage(image);
  if (!picture?.srcSet) return picture?.src;
  const enough = picture.srcSet
    .split(", ")
    .map((entry) => {
      const [url = "", size = "0"] = entry.split(" ");
      return { url, width: Number.parseInt(size, 10) };
    })
    .find((entry) => entry.width >= width);
  return enough?.url ?? picture.src;
}

// <img> attributes for a photo known only by its URL (a banner, a slide).
export function photoAttrs(url: string, sizes: string): { src: string; srcSet?: string; sizes?: string } {
  const picture = cardImage(url);
  return picture ? { src: picture.src, ...imgSet(picture, sizes) } : { src: url };
}
