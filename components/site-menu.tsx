"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { Icon } from "@/components/icon";
import type { MenuItem } from "@/lib/vibevn/payload-client";
import { MenuText } from "@/lib/vibevn/menu-label";

function routeOf(url?: string) {
  if (!url?.startsWith("/") || url.startsWith("//")) return;
  return url.split(/[?#]/, 1)[0]?.replace(/\/+$/, "") || "/";
}

function isSelected(item: MenuItem, path: string): boolean {
  const route = routeOf(item.url);
  return (
    (!!route &&
      (route === path || (route !== "/" && path.startsWith(route + "/")))) ||
    !!item.children?.some((child) => isSelected(child, path))
  );
}

function MenuLink({
  item,
  path,
  child = false,
}: {
  item: MenuItem;
  path: string;
  child?: boolean;
}) {
  return (
    <a
      href={item.url}
      data-selected={isSelected(item, path) || undefined}
      aria-current={routeOf(item.url) === path ? "page" : undefined}
      {...(item.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      <span><MenuText item={item} child={child} /></span>
      {child && <Icon name="arrow" />}
    </a>
  );
}

function ChildLinks({ items, path }: { items: MenuItem[]; path: string }) {
  return (
    <ul className="submenu-list">
      {items.map((item, index) => (
        <li key={index}>
          <MenuLink item={item} path={path} child />
          {!!item.children?.length && (
            <ChildLinks items={item.children} path={path} />
          )}
        </li>
      ))}
    </ul>
  );
}

export function SiteMenu({
  items,
  mobile = false,
}: {
  items: MenuItem[];
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const [path, setPath] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const pinned = useRef<number | null>(null);
  // Closing waits a moment: the pointer crosses the gap between an item
  // and its submenu (or slips off its edge) without the submenu vanishing.
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  const menu = useRef<HTMLElement>(null);
  const triggers = useRef<Array<HTMLButtonElement | null>>([]);

  function close() {
    pinned.current = null;
    setOpen(null);
  }

  useEffect(() => {
    // The browser path stays public even when middleware rewrites to /s/[site].
    setPath(routeOf(window.location.pathname) ?? "");
    close();
  }, [pathname]);

  useEffect(() => {
    if (open === null) return;
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target))
        close();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function closeWithEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || open === null) return;
    event.stopPropagation();
    triggers.current[open]?.focus();
    close();
  }

  return (
    <nav
      className="nav"
      aria-label="Menu chính"
      ref={menu}
      onKeyDown={closeWithEscape}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      {items.map((item, index) => {
        const expanded = open === index;
        const submenuId = `${mobile ? "mobile" : "desktop"}-submenu-${index}`;
        return (
          <div
            className="nav-item"
            key={index}
            onPointerEnter={(event) => {
              clearTimeout(leaveTimer.current);
              if (
                !mobile &&
                event.pointerType === "mouse" &&
                pinned.current === null
              )
                setOpen(item.children?.length ? index : null);
            }}
            onPointerLeave={(event) => {
              if (
                !mobile &&
                event.pointerType === "mouse" &&
                pinned.current === null &&
                !event.currentTarget.contains(document.activeElement)
              ) {
                clearTimeout(leaveTimer.current);
                leaveTimer.current = setTimeout(() => {
                  setOpen((current) => (current === index ? null : current));
                }, 250);
              }
            }}
          >
            <div
              className="nav-item-row"
              data-open={expanded || undefined}
              data-parent={!!item.children?.length || undefined}
            >
              <MenuLink item={item} path={path} />
              {!!item.children?.length && (
                <button
                  type="button"
                  className="submenu-toggle"
                  ref={(node) => {
                    triggers.current[index] = node;
                  }}
                  aria-label={`Menu con của ${item.title}`}
                  aria-expanded={expanded}
                  aria-controls={submenuId}
                  onClick={() => {
                    if (pinned.current === index) close();
                    else {
                      pinned.current = index;
                      setOpen(index);
                    }
                  }}
                >
                  <Icon name="chevron" />
                </button>
              )}
            </div>
            {!!item.children?.length && (
              <div className="submenu" id={submenuId} hidden={!expanded}>
                <ChildLinks items={item.children} path={path} />
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
