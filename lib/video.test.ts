import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));

import type { Doc } from "@/lib/vibevn/payload-client";

import { videoRatio, videoSource, videoThumb, youtubeId } from "./video";

const doc = (fields: Partial<Doc>): Doc => ({
  id: "1",
  title: "Video",
  slug: "video",
  ...fields,
});

describe("videos", () => {
  it("finds the YouTube id from Payload or from the link", () => {
    expect(
      youtubeId(doc({ platform: "youtube", videoId: "bjNQjXoBmL4" })),
    ).toBe("bjNQjXoBmL4");
    for (const url of [
      "https://www.youtube.com/watch?v=bjNQjXoBmL4",
      "https://youtu.be/bjNQjXoBmL4?t=3",
      "https://www.youtube.com/shorts/bjNQjXoBmL4",
    ])
      expect(youtubeId(doc({ urlOrCode: url }))).toBe("bjNQjXoBmL4");
    expect(
      youtubeId(doc({ platform: "tiktok", videoId: "12345678901" })),
    ).toBeUndefined();
  });

  it("plays YouTube in the page, other links on their site, never raw code", () => {
    expect(
      videoSource(doc({ urlOrCode: "https://youtu.be/bjNQjXoBmL4" })),
    ).toEqual({
      embed:
        "https://www.youtube-nocookie.com/embed/bjNQjXoBmL4?autoplay=1&rel=0",
    });
    expect(
      videoSource(doc({ urlOrCode: "https://www.facebook.com/reel/1" })),
    ).toEqual({ link: "https://www.facebook.com/reel/1" });
    expect(
      videoSource(doc({ urlOrCode: '<iframe src="https://evil.example">' })),
    ).toBeUndefined();
  });

  it("uses the chosen picture, then the platform's", () => {
    expect(
      videoThumb(doc({ image: { url: "https://cdn.infocom.vn/a.jpg" } })),
    ).toBe("https://cdn.infocom.vn/a.jpg");
    expect(
      videoThumb(doc({ thumbnailUrl: "https://i.ytimg.com/vi/x/hq.jpg" })),
    ).toBe("https://i.ytimg.com/vi/x/hq.jpg");
    expect(videoThumb(doc({ urlOrCode: "https://youtu.be/bjNQjXoBmL4" }))).toBe(
      "https://i.ytimg.com/vi/bjNQjXoBmL4/hqdefault.jpg",
    );
    expect(videoRatio(doc({ aspectRatio: "aspect-[9/16]" }))).toBe("9 / 16");
    expect(videoRatio(doc({}))).toBe("16 / 9");
  });
});
