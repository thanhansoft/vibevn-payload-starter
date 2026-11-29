import { describe, expect, it } from "vitest";

import { buildLead, clientIp } from "./lead";

const productId = "6b0bf7f2f47cb400015c6a6c";

describe("buildLead", () => {
  it("sends Payload's own fields as they are and the rest as dynamicData", () => {
    const lead = buildLead("contact", {
      values: {
        name: " Nguyễn  Văn A ",
        phone: "0900 000 000",
        message: "Cần tư vấn\\ncho văn phòng",
        budget: "50 triệu",
        "bad key": "x",
        website: "",
      },
    });
    expect(lead).toEqual({
      ok: true,
      body: {
        name: "Nguyễn Văn A",
        phone: "0900 000 000",
        message: "Cần tư vấn\\ncho văn phòng",
        dynamicData: { budget: "50 triệu" },
      },
    });
  });

  it("adds the picked products to a quote", () => {
    const lead = buildLead("quote", {
      values: { name: "A", email: "a@b.vn", notes: "Gấp" },
      products: [
        {
          id: productId,
          title: "Máy lạnh",
          slug: "may-lanh",
          image: "https://cdn.infocom.vn/x.jpg",
        },
        { id: "not-an-id", title: "Bị bỏ" },
        {
          id: productId.replace("6b", "7c"),
          title: "Ảnh lạ",
          image: "javascript:x",
        },
      ],
    });
    expect(lead.ok && lead.body.products).toEqual([
      {
        product: productId,
        productName: "Máy lạnh",
        productImage: "https://cdn.infocom.vn/x.jpg",
        productSlug: "may-lanh",
      },
      { product: productId.replace("6b", "7c"), productName: "Ảnh lạ" },
    ]);
    // A contact form never carries products.
    const contact = buildLead("contact", {
      values: { name: "A", phone: "1" },
      products: [{ id: productId, title: "x" }],
    });
    expect(contact.ok && contact.body.products).toBeUndefined();
  });

  it("needs a name and a phone number or email", () => {
    expect(buildLead("contact", { values: { name: "A" } })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(buildLead("contact", { values: { phone: "0900" } })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(
      buildLead("contact", { values: { name: "A", email: "sai" } }),
    ).toMatchObject({ ok: false, status: 400 });
  });

  it("tells bots it worked without sending", () => {
    expect(
      buildLead("contact", {
        values: { name: "Bot", phone: "1", website: "spam.example" },
      }),
    ).toEqual({ ok: false, status: 200, error: "ignored" });
  });

  it("still takes the older flat body", () => {
    expect(buildLead("contact", { name: "A", phone: "1" })).toMatchObject({
      ok: true,
      body: { name: "A", phone: "1" },
    });
  });
});

describe("clientIp", () => {
  it("prefers the gateway's header and ignores junk", () => {
    expect(
      clientIp(
        new Headers({
          "x-vibevn-client-ip": "203.0.113.9",
          "x-forwarded-for": "10.0.0.1",
        }),
      ),
    ).toBe("203.0.113.9");
    expect(
      clientIp(new Headers({ "x-forwarded-for": "198.51.100.2, 10.0.0.1" })),
    ).toBe("198.51.100.2");
    expect(clientIp(new Headers({ "x-vibevn-client-ip": "<script>" }))).toBe(
      "",
    );
  });
});
