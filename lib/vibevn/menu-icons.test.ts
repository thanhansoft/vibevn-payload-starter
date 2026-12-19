import { afterEach, describe, expect, it, vi } from "vitest";

import { withIcons } from "./menu-icons";

afterEach(() => vi.unstubAllGlobals());

describe("withIcons", () => {
  it("keeps icons lucide has and drops unknown ones", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({ ok: url.endsWith("/house.svg") })),
    );
    const items = await withIcons([
      { title: "Trang chủ", url: "/", icon: "house" },
      { title: "Liên hệ", url: "/lien-he", icon: "no-such-icon" },
      { title: "Lạ", url: "/x", icon: "<script>" },
      { title: "Tin", url: "/tin", children: [{ title: "A", url: "/a", icon: "house" }] },
    ] as never);
    expect(items.map((item) => (item as { icon?: string }).icon)).toEqual([
      "house",
      undefined,
      undefined,
      undefined,
    ]);
    expect((items[3]?.children?.[0] as { icon?: string }).icon).toBe("house");
  });

  it("shows the title when the icon file cannot be checked", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    const [item] = await withIcons([{ title: "Home", url: "/", icon: "house-plus" }] as never);
    expect((item as { icon?: string }).icon).toBeUndefined();
  });
});
