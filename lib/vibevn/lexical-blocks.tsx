// Blocks a writer can drop into any Payload rich text field: media/content
// layouts of 1-5 columns and a video embed. They mirror the Infocom Next.js
// site (payloadcms/nextjs src/blocks/MediaContent, VideoEmbed), with plain
// CSS in app/vibevn-richtext.css instead of Tailwind. No raw HTML is ever
// inserted: a video embed code is only rebuilt as an iframe on known hosts.
import type { CSSProperties, ReactNode } from "react";

import type { Json } from "./payload-client";

type Node = { [key: string]: Json };
// Draws nested rich text (a text column). Passed in to avoid an import cycle.
export type RenderRich = (value: Json | undefined) => ReactNode;

const isNode = (value: Json | undefined): value is Node =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const str = (value: Json | undefined): string =>
  typeof value === "string" ? value.trim() : "";

const pick = <T extends string>(
  value: Json | undefined,
  allowed: readonly T[],
  fallback: T,
): T => (allowed.includes(value as T) ? (value as T) : fallback);

// An image source: absolute http(s) or a site path. Never javascript:, data:…
export function safeSrc(value: Json | undefined): string | undefined {
  const url = str(value);
  if (/^https?:\/\//i.test(url)) return url;
  if (/^\/(?!\/)/.test(url)) return url;
  return undefined;
}

// --------------------------------------------------------------------------
// Media + content columns

const SIZES: Record<number, string> = {
  1: "(min-width: 1024px) 1024px, 100vw",
  2: "(min-width: 768px) 50vw, 100vw",
  3: "(min-width: 768px) 33vw, 100vw",
  4: "(min-width: 768px) 25vw, 100vw",
  5: "(min-width: 768px) 20vw, 100vw",
};
const RATIOS = ["4:3", "3:2", "16:9", "1:1", "auto"] as const;
const DISPLAYS = ["containBlur", "natural", "crop"] as const;
const FOCAL = ["center", "top", "bottom", "left", "right"] as const;
const WIDTHS = ["100", "75", "66", "50", "33"] as const;
const ALIGNS = ["left", "center", "right"] as const;

const MARGINS: Record<(typeof ALIGNS)[number], CSSProperties> = {
  center: { marginLeft: "auto", marginRight: "auto" },
  left: { marginLeft: 0, marginRight: "auto" },
  right: { marginLeft: "auto", marginRight: 0 },
};

function srcSet(image: Node): string | undefined {
  const entries: string[] = [];
  const seen = new Set<string>();
  const add = (url: string | undefined, width: Json | undefined) => {
    const w = typeof width === "number" ? Math.round(width) : 0;
    if (!url || w <= 0 || seen.has(url)) return;
    seen.add(url);
    entries.push(`${url} ${w}w`);
  };
  if (isNode(image.sizes))
    for (const size of Object.values(image.sizes))
      if (isNode(size)) add(safeSrc(size.url), size.width);
  if (!entries.length) return undefined;
  add(safeSrc(image.url), image.width);
  return entries.join(", ");
}

// Quotes and backslashes would end the CSS url("…") early.
const cssUrl = (url: string) =>
  `url("${url.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;

function imageCell(col: Node, key: string, count: number): ReactNode {
  // depth 0 gives only the media id: nothing to draw.
  const image = isNode(col.image) ? col.image : null;
  const src = image ? safeSrc(image.url) : undefined;
  if (!image || !src) return null;
  const caption = str(col.caption);
  const ratio = pick(col.frameRatio, RATIOS, "4:3");
  const display = pick(col.imageDisplay, DISPLAYS, "containBlur");
  const natural = display === "natural" || ratio === "auto";
  const crop = display === "crop";
  const img = {
    src,
    alt: str(image.alt) || caption,
    loading: "lazy" as const,
    decoding: "async" as const,
    sizes: SIZES[count],
    srcSet: srcSet(image),
  };
  const w = typeof image.width === "number" && image.width > 0 ? image.width : 0;
  const h =
    typeof image.height === "number" && image.height > 0 ? image.height : 0;
  return (
    <figure key={key} className="vv-mc__figure">
      {natural ? (
        <img
          {...img}
          className="vv-mc__img vv-mc__img--natural"
          width={w && h ? w : 1600}
          height={w && h ? h : 1200}
        />
      ) : (
        <div
          className="vv-mc__frame"
          style={{ aspectRatio: ratio.replace(":", " / ") }}
        >
          {!crop && (
            <span
              aria-hidden="true"
              className="vv-mc__backdrop"
              style={{ backgroundImage: cssUrl(src) }}
            />
          )}
          <span aria-hidden="true" className="vv-mc__shade" />
          <img
            {...img}
            className={`vv-mc__img ${crop ? "vv-mc__img--cover" : "vv-mc__img--contain"}`}
            style={
              crop
                ? { objectPosition: pick(col.focalPoint, FOCAL, "center") }
                : undefined
            }
          />
        </div>
      )}
      {caption && <figcaption className="vv-mc__caption">{caption}</figcaption>}
    </figure>
  );
}

function textCell(col: Node, key: string, rich: RenderRich): ReactNode {
  const inner = rich(col.text);
  if (!inner) return null;
  return (
    <div key={key} className="vv-mc__text">
      {inner}
    </div>
  );
}

export function MediaContent({
  fields,
  count,
  rich,
}: {
  fields: Node;
  count: number;
  rich: RenderRich;
}) {
  const cells: ReactNode[] = [];
  for (let i = 1; i <= count; i += 1) {
    const col = fields[`col${i}`];
    if (!isNode(col)) continue;
    // Payload defaults: column 1 is an image, the others text.
    const type =
      col.type === "image" || col.type === "text"
        ? col.type
        : i === 1
          ? "image"
          : "text";
    const cell =
      type === "image"
        ? imageCell(col, `c${i}`, count)
        : textCell(col, `c${i}`, rich);
    if (cell) cells.push(cell);
  }
  if (!cells.length) return null;
  const width = pick(fields.width, WIDTHS, "100");
  const align = pick(fields.align, ALIGNS, "center");
  return (
    <div
      className={`vv-mc vv-mc--${count}`}
      style={{
        ...MARGINS[width === "100" ? "center" : align],
        ...(width === "100" ? {} : { maxWidth: `${width}%` }),
      }}
    >
      <div
        className="vv-mc__grid"
        style={{ ["--vv-mc-cols" as string]: count } as CSSProperties}
      >
        {cells}
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------
// Video embed

const YT =
  /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/;
const TIKTOK =
  /tiktok\.com\/(?:@[^/]+\/video|v|embed(?:\/v2)?|player\/v1)\/(\d+)/;
const TIKTOK_ID = /data-video-id=["'](\d+)["']/;

// Hosts whose own <iframe src> may be rebuilt from a pasted embed code.
const IFRAME_HOSTS = [
  "youtube.com",
  "youtube-nocookie.com",
  "facebook.com",
  "tiktok.com",
  "player.vimeo.com",
];

const onHost = (host: string, domain: string) =>
  host === domain || host.endsWith(`.${domain}`);

function facebookUrl(raw: string): string {
  const attr = raw.match(/(?:data-href|[?&](?:amp;)?href)=["']?([^&"'\s>]+)/);
  if (attr?.[1]) {
    try {
      const url = decodeURIComponent(attr[1]);
      if (/^https?:\/\//i.test(url)) return url;
    } catch {
      // fall through to a bare link
    }
  }
  return (
    raw.match(/https?:\/\/[^\s"'<>]*(?:facebook\.com|fb\.watch)[^\s"'<>]*/)?.[0] ??
    ""
  );
}

function iframeSrc(raw: string): string | undefined {
  if (!/^<iframe[\s>]/i.test(raw)) return undefined;
  const src = raw.match(/\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!src) return undefined;
  let url: URL;
  try {
    url = new URL(src.replace(/&amp;/g, "&"));
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:") return undefined;
  const host = url.hostname.toLowerCase();
  const maps =
    (onHost(host, "google.com") || /^maps\.google\./.test(host)) &&
    url.pathname.startsWith("/maps");
  return maps || IFRAME_HOSTS.some((domain) => onHost(host, domain))
    ? url.toString()
    : undefined;
}

// The iframe URL for a link or embed code, or undefined when not allowed.
export function videoSrc(urlOrCode: string, platform = "auto"): string | undefined {
  const raw = urlOrCode.trim();
  if (!raw) return undefined;
  if (platform === "tiktok" || raw.includes("tiktok.com")) {
    const id = raw.match(TIKTOK)?.[1] ?? raw.match(TIKTOK_ID)?.[1];
    if (id)
      return `https://www.tiktok.com/player/v1/${id}?rel=0&description=0&music_info=0`;
  }
  if (
    platform === "youtube" ||
    raw.includes("youtube.com") ||
    raw.includes("youtu.be")
  ) {
    const id = raw.match(YT)?.[1];
    if (id) return `https://www.youtube.com/embed/${id}?rel=0`;
  }
  if (
    platform === "facebook" ||
    raw.includes("facebook.com") ||
    raw.includes("fb.watch")
  ) {
    const url = facebookUrl(raw);
    if (url)
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&width=auto&show_text=false`;
  }
  return iframeSrc(raw);
}

const ASPECTS: Record<string, { ratio: string; size?: string }> = {
  "aspect-video": { ratio: "16 / 9" },
  "aspect-square": { ratio: "1 / 1", size: "square" },
  "aspect-[4/3]": { ratio: "4 / 3" },
  "aspect-[9/16]": { ratio: "9 / 16", size: "portrait" },
};

export function VideoEmbed({ fields }: { fields: Node }) {
  const src = videoSrc(str(fields.urlOrCode), str(fields.platform) || "auto");
  if (!src) return null;
  const aspect = ASPECTS[str(fields.aspectRatio)] ?? ASPECTS["aspect-video"]!;
  const caption = str(fields.caption);
  return (
    <figure className="vv-video">
      <div
        className={`vv-video__frame${aspect.size ? ` vv-video__frame--${aspect.size}` : ""}`}
        style={{ aspectRatio: aspect.ratio }}
      >
        <iframe
          src={src}
          title={caption || "Video"}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          allowFullScreen
        />
      </div>
      {caption && (
        <figcaption className="vv-video__caption">{caption}</figcaption>
      )}
    </figure>
  );
}

// --------------------------------------------------------------------------

// A Lexical "block" node's fields → element, or null for unknown blocks.
export function renderBlock(
  fields: Json | undefined,
  key: string,
  rich: RenderRich,
): ReactNode {
  if (!isNode(fields)) return null;
  const type = str(fields.blockType);
  const columns = type.match(/^mediaContent([1-5])Col$/);
  if (columns)
    return (
      <MediaContent
        key={key}
        fields={fields}
        count={Number(columns[1])}
        rich={rich}
      />
    );
  if (type === "videoEmbed") return <VideoEmbed key={key} fields={fields} />;
  return null;
}
