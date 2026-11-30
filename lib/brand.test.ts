import { describe, expect, it } from "vitest";

import { brandLines, logoBackdrop } from "./brand";

const branding = {
  logoUrl: null,
  fullName: "Công ty TNHH Kế Toán An Bình",
  shortName: "AN BÌNH",
  fallbackInitials: "AB",
  slogan: "Sổ sách gọn, thuế đúng hạn",
};

describe("brandLines", () => {
  it("shows the display name, with the slogan below", () => {
    expect(brandLines(branding)).toEqual({
      title: "AN BÌNH",
      subtitle: "Sổ sách gọn, thuế đúng hạn",
      split: false,
    });
  });

  it("splits the name in two lines at |", () => {
    expect(
      brandLines({ ...branding, shortName: "DAOTAOSALE | TRAINING & NEWS" }),
    ).toEqual({
      title: "DAOTAOSALE",
      subtitle: "TRAINING & NEWS",
      split: true,
    });
  });

  it("falls back to the company name", () => {
    expect(brandLines({ ...branding, shortName: "", slogan: "" })).toEqual({
      title: "Công ty TNHH Kế Toán An Bình",
      subtitle: "",
      split: false,
    });
  });
});

describe("logoBackdrop", () => {
  it("knows Payload's three options, none by default", () => {
    expect(logoBackdrop("plate")).toBe("plate");
    expect(logoBackdrop("white")).toBe("white");
    expect(logoBackdrop("none")).toBe("none");
    expect(logoBackdrop(undefined)).toBe("none");
    expect(logoBackdrop("other")).toBe("none");
  });
});
