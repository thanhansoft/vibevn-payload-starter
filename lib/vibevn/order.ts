// Orders from the cart page: checked here, then sent from the server to
// Payload's POST /api/public/tenant/{id}/order with the visitor's IP (for its
// spam scoring). Only product ids, variant names and quantities go: Payload
// works out every price, the VAT and the shipping itself.
import { clientIp } from "./lead";
import { requestHost, resolveSite } from "./site";

const text = (value: unknown, max: number) =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, max)
    : "";

export type OrderResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export function buildOrder(input: unknown): OrderResult {
  const body = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  // Bots fill the hidden field; they are told it worked.
  if (text(body.website, 200))
    return { ok: false, status: 200, error: "ignored" };
  const customerName = text(body.customerName, 120);
  const customerPhone = text(body.customerPhone, 20);
  if (!customerName)
    return { ok: false, status: 400, error: "Vui lòng nhập họ tên." };
  if (!/^\+?[\d\s.()-]{8,20}$/.test(customerPhone))
    return { ok: false, status: 400, error: "Số điện thoại chưa đúng." };
  const items = (Array.isArray(body.items) ? body.items : [])
    .slice(0, 50)
    .map((item) =>
      item && typeof item === "object" ? (item as Record<string, unknown>) : {},
    )
    .filter(
      (item) =>
        typeof item.product === "string" &&
        /^[a-f0-9]{24}$/i.test(item.product),
    )
    .map((item) => {
      const variant = text(item.variant, 200);
      const quantity = Math.round(Number(item.quantity));
      return {
        product: item.product as string,
        ...(variant ? { variant } : {}),
        quantity: Number.isFinite(quantity)
          ? Math.min(999, Math.max(1, quantity))
          : 1,
      };
    });
  if (!items.length)
    return { ok: false, status: 400, error: "Giỏ hàng đang trống." };
  const customerAddress = text(body.customerAddress, 500);
  const note =
    typeof body.note === "string" ? body.note.trim().slice(0, 2000) : "";
  return {
    ok: true,
    body: {
      customerName,
      customerPhone,
      ...(customerAddress ? { customerAddress } : {}),
      ...(note ? { note } : {}),
      items,
    },
  };
}

const numberOf = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export async function sendOrder(request: Request): Promise<Response> {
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
  const order = buildOrder(input);
  if (!order.ok)
    return order.status === 200
      ? Response.json({ ok: true })
      : Response.json({ error: order.error }, { status: order.status });

  const ip = clientIp(request.headers);
  const response = await fetch(
    `${site.apiBase}/api/public/tenant/${encodeURIComponent(site.tenantId)}/order`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(ip ? { "X-Forwarded-For": ip } : {}),
      },
      body: JSON.stringify(order.body),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    },
  ).catch(() => null);
  if (!response)
    return Response.json({ error: "Payload unavailable" }, { status: 502 });
  const answer = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok) {
    // Payload's reasons are written for the buyer ("… chưa có giá (Liên hệ)").
    const errors = (Array.isArray(answer.errors) ? answer.errors : [])
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.replace(/^items\[\d+\]:\s*/, "").slice(0, 300))
      .slice(0, 10);
    return Response.json(
      {
        error:
          response.status === 404
            ? "Web chưa bật bán hàng."
            : response.status === 429
              ? "Bạn gửi quá nhanh, vui lòng thử lại sau ít phút."
              : text(answer.message, 300) || "Chưa gửi được đơn hàng.",
        ...(errors.length ? { errors } : {}),
      },
      {
        status:
          response.status >= 500 ? 502 : response.status === 429 ? 429 : 400,
      },
    );
  }
  return Response.json({
    ok: true,
    code: text(answer.code, 40),
    total: numberOf(answer.total),
    subtotal: numberOf(answer.subtotal),
    vatAmount: numberOf(answer.vatAmount),
    vatRate: numberOf(answer.vatRate),
    shippingFee: numberOf(answer.shippingFee),
  });
}
