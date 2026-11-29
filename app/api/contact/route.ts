import { requestHost, resolveSite } from "@/lib/vibevn/site";

export const dynamic = "force-dynamic";

const text = (value: unknown, max: number) =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : "";

// The visitor's real address, for Payload's spam scoring. The gateway sets
// X-Vibevn-Client-Ip itself (a visitor's own copy is replaced).
function clientIp(headers: Headers): string {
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

// The site's contact form. Payload takes leads only from servers, so the
// browser posts here and this route forwards it for the site's tenant.
export async function POST(request: Request) {
  const site = await resolveSite(requestHost(request.headers)).catch(
    () => null,
  );
  if (!site) return Response.json({ error: "Not found" }, { status: 404 });
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (raw.length > 20_000)
      return Response.json({ error: "Too large" }, { status: 413 });
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid body" }, { status: 400 });
  }
  // Bots fill the hidden field; they are told it worked.
  if (text(body.website, 200)) return Response.json({ ok: true });
  const lead = {
    name: text(body.name, 120),
    email: text(body.email, 200),
    phone: text(body.phone, 30),
    subject: text(body.subject, 200),
    message:
      typeof body.message === "string"
        ? body.message.trim().slice(0, 3000)
        : "",
    company: text(body.company, 200),
  };
  if (!lead.name || (!lead.email && !lead.phone))
    return Response.json(
      { error: "Name and a phone number or email are required." },
      { status: 400 },
    );
  if (lead.email && !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(lead.email))
    return Response.json(
      { error: "The email address is not valid." },
      { status: 400 },
    );

  const ip = clientIp(request.headers);
  const response = await fetch(
    `${site.apiBase}/api/public/tenant/${encodeURIComponent(site.tenantId)}/contact`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(ip ? { "X-Forwarded-For": ip } : {}),
      },
      body: JSON.stringify(
        Object.fromEntries(Object.entries(lead).filter(([, value]) => value)),
      ),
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
