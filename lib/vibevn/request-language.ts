// The language of the request being rendered, for server components that do
// not get the site's data (breadcrumbs, cards, buttons). lib/data.ts loadSite
// sets it; every page and layout calls loadSite before drawing anything.
// React's cache() keeps one value per request.
import { cache } from "react";

import { withPrefix } from "./locale";
import { wordsFor, type Words } from "./words";

// Like the locale, this copy belongs only to the current server render.
export const requestHelpBox = cache(
  (): { title: string | null; text: string | null } => ({ title: null, text: null }),
);

const current = cache(() => ({ locale: "vi", prefix: "" }));

export function setRequestLanguage(locale: string, prefix: string) {
  const state = current();
  state.locale = locale;
  state.prefix = prefix;
}

export const requestLocale = () => current().locale;

// The template's fixed text in the request's language.
export const t = (): Words => wordsFor(current().locale);

// A link of the site's own in the request's language: "/" -> "/ko".
export const here = (href: string) => withPrefix(current().prefix, href);
