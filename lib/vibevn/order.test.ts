import { describe, expect, it } from "vitest";

import { buildOrder } from "./order";

const id = "6b1a00000000000000000001";

describe("buildOrder", () => {
  it("sends only ids, variant names and quantities (Payload prices them)", () => {
    const result = buildOrder({
      customerName: "  Nguyễn   Văn A ",
      customerPhone: "0901 234 567",
      customerAddress: "12 Lê Lợi",
      note: "Giao giờ hành chính",
      items: [
        { product: id, variant: "1kg", quantity: 2, price: 1, title: "x" },
        { product: id, quantity: 5000 },
        { product: "not-an-id", quantity: 1 },
      ],
      total: 1,
    });
    expect(result).toEqual({
      ok: true,
      body: {
        customerName: "Nguyễn Văn A",
        customerPhone: "0901 234 567",
        customerAddress: "12 Lê Lợi",
        note: "Giao giờ hành chính",
        items: [
          { product: id, variant: "1kg", quantity: 2 },
          { product: id, quantity: 999 },
        ],
      },
    });
  });

  it("asks for a name, a phone number and something to buy", () => {
    const items = [{ product: id, quantity: 1 }];
    expect(buildOrder({ customerPhone: "0901234567", items }).ok).toBe(false);
    expect(
      buildOrder({ customerName: "A", customerPhone: "12", items }).ok,
    ).toBe(false);
    expect(
      buildOrder({ customerName: "A", customerPhone: "0901234567", items: [] })
        .ok,
    ).toBe(false);
  });

  it("quietly drops what bots send", () => {
    expect(buildOrder({ website: "http://spam" })).toEqual({
      ok: false,
      status: 200,
      error: "ignored",
    });
  });
});
