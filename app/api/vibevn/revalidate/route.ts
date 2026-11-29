import { revalidateTag } from "next/cache";

import { setRevision, tenantTag } from "@/lib/vibevn/payload-client";
import { verify } from "@/lib/vibevn/signature";

export const dynamic = "force-dynamic";

// VibeVN calls this when Infocom says a tenant published a change. Signed with
// PAYLOAD_SITES_SECRET over the raw body; answered at once.
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > 10_000)
    return Response.json({ error: "Too large" }, { status: 413 });
  if (
    !verify(
      process.env.PAYLOAD_SITES_SECRET ?? "",
      request.headers.get("x-vibevn-signature"),
      raw,
    )
  )
    return Response.json({ error: "Invalid signature" }, { status: 403 });
  let body: { tenantId?: unknown; sentAt?: unknown };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }
  if (
    typeof body.tenantId !== "string" ||
    !/^[a-f0-9]{24}$/i.test(body.tenantId)
  )
    return Response.json({ error: "Invalid tenant" }, { status: 400 });
  // Fresh reads skip any copy Payload's CDN made before the change.
  setRevision(
    body.tenantId,
    typeof body.sentAt === "string" ? body.sentAt : String(Date.now()),
  );
  revalidateTag(tenantTag(body.tenantId));
  return Response.json({ ok: true });
}
