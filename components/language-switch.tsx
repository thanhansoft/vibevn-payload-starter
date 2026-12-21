"use client";

// The header's language menu, shown when the site has two languages or more.
// Each language is named in itself (Tiếng Việt, 한국어, English). The server
// draws links to each language's home page; in the browser each link then
// points at this same page in that language, as the page's own
// <link rel="alternate" hreflang> tags give it (the page works out the
// other language's slug, the menu only reads it).
// Shared by every VibeVN template: edit it in templates/payload-starter only.
import { useCallback, useEffect, useState } from "react";

export interface LanguageOption {
  code: string;
  name: string;
  href: string;
}

function alternates(): Map<string, string> {
  const found = new Map<string, string>();
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')
    .forEach((element) => {
      const code = element.getAttribute("hreflang")?.toLowerCase();
      if (!code || code === "x-default") return;
      try {
        const url = new URL(element.href, window.location.href);
        found.set(code, `${url.pathname}${url.search}`);
      } catch {
        // Not a link: skipped.
      }
    });
  return found;
}

export function LanguageSwitch({
  options,
  current,
  label,
  inline = false,
}: {
  options: LanguageOption[];
  current: string;
  label: string;
  // In the mobile menu: the languages side by side, no dropdown.
  inline?: boolean;
}) {
  const [links, setLinks] = useState(options);
  const update = useCallback(() => {
    const found = alternates();
    if (found.size)
      setLinks(
        options.map((option) => ({
          ...option,
          href: found.get(option.code.toLowerCase()) ?? option.href,
        })),
      );
  }, [options]);
  useEffect(update, [update]);
  if (options.length < 2) return null;
  const active = options.find((option) => option.code === current);
  const items = links.map((option) => (
    <li key={option.code}>
      <a
        href={option.href}
        hrefLang={option.code}
        lang={option.code}
        aria-current={option.code === current ? "true" : undefined}
        onClick={(event) => {
          // The page's tags are read again in case they came late.
          const href = alternates().get(option.code.toLowerCase());
          if (href && href !== option.href) {
            event.preventDefault();
            window.location.assign(href);
          }
        }}
      >
        {option.name}
      </a>
    </li>
  ));
  if (inline)
    return (
      <nav className="lang-switch-inline" aria-label={label} onFocus={update}>
        <ul role="list">{items}</ul>
      </nav>
    );
  return (
    <details
      className="lang-switch"
      onPointerEnter={update}
      onFocus={update}
    >
      <summary aria-label={`${label}: ${active?.name ?? current}`}>
        <span className="lang-switch__code">{current.toUpperCase()}</span>
        <span className="lang-switch__name">{active?.name ?? current}</span>
      </summary>
      <ul className="lang-switch__list" role="list">
        {items}
      </ul>
    </details>
  );
}
