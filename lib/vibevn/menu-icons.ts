// Menu icons Payload sends (field "icon", a Lucide name) are drawn from the
// lucide-static files. A name that file set does not have would draw nothing
// where the desktop header hides the title, so the server checks each name
// once (cached a day) and drops an unknown one: the item shows its title.
// Shared by every VibeVN template: edit it in templates/payload-starter only.
import type { MenuItem } from "./payload-client";
import { lucideIcons, menuIcon } from "./menu-label";

const known = new Map<string, Promise<boolean>>();

function iconExists(name: string): Promise<boolean> {
  let found = known.get(name);
  if (!found) {
    found = fetch(`${lucideIcons}/${name}.svg`, {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(3_000),
    } as RequestInit)
      .then((response) => response.ok)
      .catch(() => false);
    // A failed check is asked again on a later request.
    found.then((ok) => {
      if (!ok) known.delete(name);
    });
    known.set(name, found);
  }
  return found;
}

export async function withIcons(items: MenuItem[]): Promise<MenuItem[]> {
  return Promise.all(
    items.map(async (item) => {
      const children = item.children?.length
        ? await withIcons(item.children)
        : item.children;
      const icon = menuIcon(item);
      const keep = icon ? await iconExists(icon) : false;
      const { icon: _icon, ...rest } = item as MenuItem & { icon?: unknown };
      return {
        ...rest,
        ...(keep ? { icon } : {}),
        ...(children ? { children } : {}),
      } as MenuItem;
    }),
  );
}
