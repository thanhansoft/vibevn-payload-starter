import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MenuText, menuIcon } from "./menu-label";

describe("MenuText", () => {
  it("shows the title when Payload set no icon", () => {
    expect(
      renderToStaticMarkup(<MenuText item={{ title: "Trang chủ", url: "/" }} />),
    ).toBe("Trang chủ");
  });

  it("draws the Lucide icon and keeps the title for screen readers", () => {
    const html = renderToStaticMarkup(
      <MenuText item={{ title: "Trang chủ", url: "/", icon: "house" } as never} />,
    );
    expect(html).toContain('class="vv-menu-icon"');
    expect(html).toContain("lucide-static@0.563.0/icons/house.svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<span class="vv-menu-text vv-menu-text--icon">Trang chủ</span>');
  });

  it("shows the title in submenus and for names that are not Lucide names", () => {
    const item = { title: "A", url: "/a", icon: "house" } as never;
    expect(renderToStaticMarkup(<MenuText item={item} child />)).toBe("A");
    for (const icon of ['x"); background: red', "House", "../x", ""])
      expect(menuIcon({ title: "A", icon } as never)).toBeUndefined();
  });
});
