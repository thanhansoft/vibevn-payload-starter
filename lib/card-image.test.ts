import { describe, expect, it } from "vitest";

import { cardImage } from "./card-image";

const sizes = {
  thumbnail: { url: "https://img.test/x-400x300.jpg", width: 400, height: 300 },
  grid_3x2: { url: "https://img.test/x-800x533.webp", width: 800, height: 533 },
  card_3x2: { url: "https://img.test/x-1200x800.webp", width: 1200, height: 800 },
  logo_preset: { url: "https://img.test/x-250x167.webp", width: 250, height: 167 },
  og: { url: "https://img.test/x-1200x630.webp", width: 1200, height: 630 },
};
const media = { url: "https://img.test/x.jpg", width: 1880, height: 1253, sizes };
const cdn = "https://cdn.infocom.vn/t1/may-eb6f.jpg?v=mx1";
const next = (w: number) => `/_next/image?url=${encodeURIComponent(cdn)}&w=${w}&q=75`;

describe("cardImage, Payload's CDN", () => {
  it("scales the photo to each width below its own, then the photo", () => {
    expect(cardImage({ url: cdn, width: 1280, height: 1280, sizes })).toEqual({
      src: next(640),
      srcSet: `${next(256)} 256w, ${next(384)} 384w, ${next(640)} 640w, ${next(828)} 828w, ${next(1080)} 1080w, ${next(1200)} 1200w`,
    });
  });
  it("keeps a small photo as it is at its own width", () => {
    expect(cardImage({ url: cdn, width: 500, height: 400 })).toEqual({
      src: next(640),
      srcSet: `${next(256)} 256w, ${next(384)} 384w, ${cdn} 500w`,
    });
  });
});

describe("cardImage, other photos", () => {
  it("offers only the sizes with the original's shape, small to large", () => {
    expect(cardImage(media)).toEqual({
      src: "https://img.test/x-800x533.webp",
      srcSet:
        "https://img.test/x-250x167.webp 250w, https://img.test/x-800x533.webp 800w, https://img.test/x-1200x800.webp 1200w, https://img.test/x.jpg 1880w",
    });
  });
  it("keeps the original when every size would cut the picture", () => {
    expect(cardImage({ ...media, width: 1000, height: 1000 })).toEqual({ src: "https://img.test/x.jpg" });
  });
  it("takes a plain URL or nothing", () => {
    expect(cardImage("https://img.test/y.jpg")).toEqual({ src: "https://img.test/y.jpg" });
    expect(cardImage(null)).toBeUndefined();
    expect(cardImage({ url: "https://img.test/z.jpg" })).toEqual({ src: "https://img.test/z.jpg" });
  });
});

describe("cardSrc", () => {
  it("takes the first width that is enough", async () => {
    const { cardSrc } = await import("./card-image");
    expect(cardSrc({ url: cdn, width: 1280, height: 960 }, 200)).toBe(next(256));
    expect(cardSrc({ url: cdn, width: 1280, height: 960 }, 300)).toBe(next(384));
    expect(cardSrc("https://img.test/y.jpg", 200)).toBe("https://img.test/y.jpg");
  });
});

describe("photoAttrs", () => {
  it("resizes a CDN URL and keeps any other URL", async () => {
    const { photoAttrs } = await import("./card-image");
    const cdnAttrs = photoAttrs(cdn, "300px");
    expect(cdnAttrs.src).toBe(next(640));
    expect(cdnAttrs.sizes).toBe("300px");
    expect(cdnAttrs.srcSet).toContain(next(384) + " 384w");
    expect(photoAttrs("https://img.test/y.jpg", "300px")).toEqual({ src: "https://img.test/y.jpg" });
  });
});
