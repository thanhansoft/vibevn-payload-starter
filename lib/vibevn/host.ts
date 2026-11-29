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
export function sitePath(host: string, path: string): string | undefined {
  const own = `/s/${host}`;
  // The standalone server runs the middleware again on the rewritten path.
  if (path === own || path.startsWith(`${own}/`)) return undefined;
  return `${own}${path === "/" ? "" : path}`;
}
