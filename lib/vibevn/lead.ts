// Contact and quote leads: checked here, then sent to Payload from the server
// (Payload takes leads only from servers) with the visitor's IP for its spam
// scoring. Fields Payload knows go as they are; the business's own extra
// fields (set in the admin) go in dynamicData.
import { requestHost, resolveSite } from "./site";

export type LeadKind = "contact" | "quote";

const known: Record<LeadKind, string[]> = {
  contact: ["name", "email", "phone", "subject", "message", "company"],
  quote: ["name", "email", "phone", "company", "notes"],
};
const long = new Set(["message", "notes"]);

const text = (value: unknown, max: number) =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : "";

// The visitor's real address. The gateway sets X-Vibevn-Client-Ip itself (a
// visitor's own copy is replaced).
export function clientIp(headers: Headers): string {
  const candidates = [
    headers.get("x-vibevn-client-ip"),
    headers.get("x-real-ip")?.replace(/:\d+$/, ""),
    headers.get("x-forwarded-for")?.split(",")[0],
  ];
  return (
    candidates
      .map((value) => value?.trim() ?? "")
      .find((value) => /^[0-9a-f.:]{3,45}$/i.test(value)) ?? ""
  );
}

export type LeadResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: number; error: string };

// { values: {...}, products?: [...] }, or the older flat body.
export function buildLead(kind: LeadKind, input: unknown): LeadResult {
  const body = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  const values = (
    body.values && typeof body.values === "object" ? body.values : body
  ) as Record<string, unknown>;
  // Bots fill the hidden field; they are told it worked (status 200, no send).
  if (text(values.website, 200))
    return { ok: false, status: 200, error: "ignored" };

  const lead: Record<string, unknown> = {};
  const extra: Record<string, string> = {};
  for (const [key, value] of Object.entries(values).slice(0, 40)) {
    if (key === "website" || !/^[a-zA-Z][a-zA-Z0-9_]{0,40}$/.test(key))
      continue;
    if (typeof value !== "string" && typeof value !== "number") continue;
    const raw = String(value);
    const clean = long.has(key) ? raw.trim().slice(0, 3000) : text(raw, 300);
    if (!clean) continue;
    if (known[kind].includes(key)) lead[key] = clean;
    else extra[key] = clean;
  }
  if (!lead.name || (!lead.email && !lead.phone))
    return {
      ok: false,
      status: 400,
      error: "Name and a phone number or email are required.",
    };
  if (
    typeof lead.email === "string" &&
    !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(lead.email)
  )
    return { ok: false, status: 400, error: "The email address is not valid." };
  if (Object.keys(extra).length) lead.dynamicData = extra;

  if (kind === "quote" && Array.isArray(body.products)) {
    const products = body.products
      .slice(0, 30)
      .map((item) =>
        item && typeof item === "object"
          ? (item as Record<string, unknown>)
          : {},
      )
      .filter(
        (item) =>
          typeof item.id === "string" && /^[a-f0-9]{24}$/i.test(item.id),
      )
      .map((item) => ({
        product: item.id,
        productName: text(item.title, 200) || "Sản phẩm",
        ...(typeof item.image === "string" && /^https:\/\//.test(item.image)
          ? { productImage: item.image.slice(0, 500) }
          : {}),
        ...(typeof item.slug === "string"
          ? { productSlug: text(item.slug, 200) }
          : {}),
      }));
    if (products.length) lead.products = products;
  }
  return { ok: true, body: lead };
}

export async function sendLead(
  kind: LeadKind,
  request: Request,
): Promise<Response> {
  const site = await resolveSite(requestHost(request.headers)).catch(
    () => null,
  );
  if (!site) return Response.json({ error: "Not found" }, { status: 404 });
  let input: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 30_000)
      return Response.json({ error: "Too large" }, { status: 413 });
    input = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }
  const lead = buildLead(kind, input);
  if (!lead.ok)
    return lead.status === 200
      ? Response.json({ ok: true })
      : Response.json({ error: lead.error }, { status: lead.status });

  const ip = clientIp(request.headers);
  const response = await fetch(
    `${site.apiBase}/api/public/tenant/${encodeURIComponent(site.tenantId)}/${kind}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(ip ? { "X-Forwarded-For": ip } : {}),
      },
      body: JSON.stringify(lead.body),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    },
  ).catch(() => null);
  if (!response)
    return Response.json({ error: "Payload unavailable" }, { status: 502 });
  if (!response.ok) {
    const answer = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    return Response.json(
      { error: answer.error ?? "Not sent" },
      {
        status:
          response.status >= 500 ? 502 : response.status === 429 ? 429 : 400,
      },
    );
  }
  return Response.json({ ok: true });
}
