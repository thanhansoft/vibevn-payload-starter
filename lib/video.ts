// Videos from Payload's "videos" module: the customer pastes a link, Payload
// finds the platform, id and thumbnail when it saves. YouTube plays inside
// the page (after a click, from youtube-nocookie.com); other platforms open
// on their own site. The customer's own embed code is never put in the page.
import type { Doc } from "@/lib/vibevn/payload-client";
import { imageUrl } from "@/lib/data";

const youtubePattern =
  /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i;

export function youtubeId(
  doc: Pick<Doc, "platform" | "videoId" | "urlOrCode">,
) {
  if (
    doc.videoId &&
    /^[\w-]{11}$/.test(doc.videoId) &&
    doc.platform !== "facebook" &&
    doc.platform !== "tiktok"
  )
    return doc.videoId;
  return doc.urlOrCode?.match(youtubePattern)?.[1];
}

const https = (value: unknown) =>
  typeof value === "string" && /^https:\/\//i.test(value) ? value : undefined;

// The picture of a video: the one chosen in the admin, else the platform's.
export function videoThumb(doc: Doc): string | undefined {
  const id = youtubeId(doc);
  return (
    imageUrl(doc.image?.sizes?.card_3x2) ??
    imageUrl(doc.image) ??
    https(doc.thumbnailUrl) ??
    (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined)
  );
}

// Where the video plays: inside the page (YouTube) or on its own site.
export function videoSource(
  doc: Doc,
): { embed: string } | { link: string } | undefined {
  const id = youtubeId(doc);
  if (id)
    return {
      embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
    };
  const link = https(doc.urlOrCode?.trim());
  return link && !/[\s<>"]/.test(link) ? { link } : undefined;
}

// Vertical videos (Shorts, Reels, TikTok) keep their shape.
export function videoRatio(doc: Doc): string {
  switch (doc.aspectRatio) {
    case "aspect-[9/16]":
      return "9 / 16";
    case "aspect-square":
      return "1 / 1";
    case "aspect-[4/3]":
      return "4 / 3";
    default:
      return "16 / 9";
  }
}
