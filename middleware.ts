import { NextResponse, type NextRequest } from "next/server";

import { requestHost, sitePath } from "@/lib/vibevn/host";

// Every page is served as /s/<host>/<path>, so Next caches each site apart.
// A path already under this request's own host goes on as it is; any other
// /s/ path is put under this host too, to a page that does not exist, so one
// host can never be shown through another host's address.
export function middleware(request: NextRequest) {
  const host = requestHost(request.headers);
  if (!host) return new NextResponse("Unknown host", { status: 400 });
  const target = sitePath(host, request.nextUrl.pathname);
  if (!target) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = target;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!api/|_next/|images/|favicon\\.ico).*)"],
};
