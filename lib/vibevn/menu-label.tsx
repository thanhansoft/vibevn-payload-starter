// A menu item's Lucide icon (Payload menus, field "icon", picked in the admin
// with the IconPicker). In the desktop header (.desktop-nav) an item with an
// icon shows only the icon, its title kept for screen readers and as a
// tooltip; the mobile menu, the footer and submenus show the title. No icon:
// the title, as before. Payload decides, the template adds no code per site.
// Shared by every VibeVN template: edit it in templates/payload-starter only.
import type { CSSProperties } from "react";

import type { MenuItem } from "./payload-client";

// The lucide-react version Payload's IconPicker offers, so the names match.
export const lucideIcons = "https://cdn.jsdelivr.net/npm/lucide-static@0.563.0/icons";

export function menuIcon(item: MenuItem): string | undefined {
  const icon = (item as { icon?: unknown }).icon;
  return typeof icon === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(icon)
    ? icon
    : undefined;
}

export function MenuText({
  item,
  child = false,
}: {
  item: MenuItem;
  child?: boolean;
}) {
  const icon = child ? undefined : menuIcon(item);
  if (!icon) return <>{item.title}</>;
  return (
    <>
      <span
        className="vv-menu-icon"
        aria-hidden="true"
        title={item.title}
        style={{ "--vv-menu-icon": `url("${lucideIcons}/${icon}.svg")` } as CSSProperties}
      />
      <span className="vv-menu-text vv-menu-text--icon">{item.title}</span>
    </>
  );
}
