// Kept apart from the rest so the middleware bundle stays small.
const hostPattern =
  /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

// "Minh-Phat.vibevn.app:443" -> "minh-phat.vibevn.app"; anything odd -> "".
export function cleanHost(value: string | null | undefined): string {
  const host = (value ?? "")
    .split(",")[0]!
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  return hostPattern.test(host) ? host : "";
}

// The gateway sends the visitor's host in X-Vibevn-Host; the request itself
// is addressed to this app's own name.
export function requestHost(headers: Pick<Headers, "get">): string {
  return (
    cleanHost(headers.get("x-vibevn-host")) || cleanHost(headers.get("host"))
  );
}

// Where the middleware sends a request: undefined = on as it is.
// A first segment that looks like a language code goes into the site
// segment (/ko/products -> /s/<host>~ko/products), so the layout knows the
// language too; the page decides whether the site has that language.
export function sitePath(host: string, path: string): string | undefined {
  const own = `/s/${host}`;
  // The standalone server runs the middleware again on the rewritten path.
  if (path === own || path.startsWith(`${own}/`)) return undefined;
  if (path.startsWith(`${own}~`)) {
    const lang = path.slice(own.length + 1).split("/", 1)[0]!;
    if (languageCode.test(lang)) return undefined;
  }
  const first = path.match(/^\/([^/]+)(\/.*)?$/);
  if (first && languageCode.test(first[1]!))
    return `${own}~${first[1]}${first[2] ?? ""}`;
  return `${own}${path === "/" ? "" : path}`;
}

// Same rule as isLocaleCode in ./locale (kept here: tiny middleware bundle).
const languageCode = /^[a-z]{2}(?:-(?:[a-z]{2}|[a-z]{4}|\d{3}))?$/i;
