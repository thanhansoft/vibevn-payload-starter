import { describe, expect, it } from "vitest";

import { heroPhotos, photoKey } from "./hero-photos";

const cdn = "https://cdn.infocom.vn/t1";

describe("photoKey", () => {
  it("drops the query, the extension and the size", () => {
    expect(photoKey(`${cdn}/may-rua-nkr2-1200x800.webp?v=mxx4`)).toBe(`${cdn}/may-rua-nkr2`);
    expect(photoKey(`${cdn}/may-rua-nkr2.jpg?v=mxx4`)).toBe(`${cdn}/may-rua-nkr2`);
  });
  it("drops a copy number", () => {
    expect(photoKey(`${cdn}/may-rua-1.jpg`)).toBe(`${cdn}/may-rua`);
    expect(photoKey(`${cdn}/may-rua-2-800x533.webp`)).toBe(`${cdn}/may-rua`);
  });
});

describe("heroPhotos", () => {
  it("keeps each picture once, the first one seen", () => {
    expect(
      heroPhotos([
        `${cdn}/may-rua-nkr2.jpg?v=1`,
        undefined,
        `${cdn}/may-rua-nkr2-1200x800.webp?v=1`,
        `${cdn}/may-rua-nkr2.jpg?v=1`,
        `${cdn}/khung-may-x8kc.jpg`,
      ]),
    ).toEqual([`${cdn}/may-rua-nkr2.jpg?v=1`, `${cdn}/khung-may-x8kc.jpg`]);
  });
  it("keeps pictures whose names differ otherwise", () => {
    expect(
      heroPhotos([`${cdn}/may-rua-nkr2.jpg`, `${cdn}/may-rua-ab7q.jpg`, `${cdn}/2024.jpg`]),
    ).toHaveLength(3);
  });
});
