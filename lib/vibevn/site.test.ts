import { describe, expect, it, vi } from "vitest";

import { sitePath } from "./host";
import { sign, verify } from "./signature";
import { cleanHost, requestHost, resolveSite } from "./site";

const secret = "p".repeat(40);
const tenantId = "6b0b9cfa71e1a9c7c6e31f1f";

describe("hosts", () => {
  it("prefers the gateway's X-Vibevn-Host", () => {
    const headers = new Headers({
      host: "tpl-payload-starter.vibevn.app",
      "x-vibevn-host": "Minh-Phat.vibevn.app",
    });
    expect(requestHost(headers)).toBe("minh-phat.vibevn.app");
    expect(requestHost(new Headers({ host: "tpl.vibevn.app:3000" }))).toBe(
      "tpl.vibevn.app",
    );
  });

  it("refuses anything that is not a host name", () => {
    for (const bad of [
      "",
      "localhost",
      "a b.vn",
      "../x.vn",
      "x.vn/evil",
      "-a.vn",
    ])
      expect(cleanHost(bad)).toBe("");
  });
});

describe("sitePath", () => {
  it("puts every path under the request's own host, once", () => {
    expect(sitePath("a.vibevn.app", "/")).toBe("/s/a.vibevn.app");
    expect(sitePath("a.vibevn.app", "/tin-tuc/x")).toBe(
      "/s/a.vibevn.app/tin-tuc/x",
    );
    // Second pass of the standalone server: no loop.
    expect(sitePath("a.vibevn.app", "/s/a.vibevn.app")).toBeUndefined();
    expect(sitePath("a.vibevn.app", "/s/a.vibevn.app/tin-tuc")).toBeUndefined();
    // Another site's path never shows that site.
    expect(sitePath("a.vibevn.app", "/s/b.vibevn.app/tin-tuc")).toBe(
      "/s/a.vibevn.app/s/b.vibevn.app/tin-tuc",
    );
    expect(sitePath("a.vibevn.app", "/s/a.vibevn.app.evil.com")).toBe(
      "/s/a.vibevn.app/s/a.vibevn.app.evil.com",
    );
  });
});

describe("resolveSite", () => {
  const env = {
    VIBEVN_API_BASE: "https://vibevn.com",
    PAYLOAD_SITES_SECRET: secret,
  } as unknown as NodeJS.ProcessEnv;

  it("asks VibeVN with the shared secret", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        tenantId,
        apiBase: "https://core.infocom.vn",
        siteUrl: "https://minh-phat.vibevn.app",
        infocomHost: "minh-phat.infocom.vn",
        locale: "vi",
      }),
    );
    expect(await resolveSite("minh-phat.vibevn.app", env, fetcher)).toEqual({
      host: "minh-phat.vibevn.app",
      tenantId,
      apiBase: "https://core.infocom.vn",
      siteUrl: "https://minh-phat.vibevn.app",
      locale: "vi",
      defaultLocale: "vi",
      locales: ["vi"],
      prefix: "",
      demo: false,
      infocomHost: "minh-phat.infocom.vn",
    });
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://vibevn.com/api/payload-sites/resolve?host=minh-phat.vibevn.app",
    );
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${secret}`,
    );
  });

  it("shows the demo tenant on the app's own address only", async () => {
    const notFound = vi.fn(async () => Response.json({}, { status: 404 }));
    expect(await resolveSite("tpl.vibevn.app", env, notFound)).toBeNull();
    const demoEnv = {
      ...env,
      VIBEVN_DEMO_TENANT_ID: tenantId,
      VIBEVN_APP_HOST: "tpl.vibevn.app",
    };
    expect(
      await resolveSite("tpl.vibevn.app", demoEnv, notFound),
    ).toMatchObject({
      tenantId,
      demo: true,
      apiBase: "https://core.infocom.vn",
    });
    // A made-up host never reaches the demo tenant (its contact form either).
    expect(
      await resolveSite("khong-co.example.com", demoEnv, notFound),
    ).toBeNull();
    expect(
      await resolveSite(
        "tpl.vibevn.app",
        { ...demoEnv, VIBEVN_APP_HOST: "" },
        notFound,
      ),
    ).toBeNull();
  });

  it("throws when VibeVN fails, so the cached page stays", async () => {
    const down = vi.fn(async () => new Response("", { status: 503 }));
    await expect(
      resolveSite("minh-phat.vibevn.app", env, down),
    ).rejects.toThrow("503");
  });
});

describe("signature", () => {
  const raw = JSON.stringify({ tenantId });
  it("accepts VibeVN's signature and refuses changes", () => {
    const header = sign(secret, raw);
    expect(verify(secret, header, raw)).toBe(true);
    expect(verify(secret, header, raw.replace("6b", "7b"))).toBe(false);
    expect(verify("q".repeat(40), header, raw)).toBe(false);
    expect(verify(secret, null, raw)).toBe(false);
    expect(verify("short", sign("short", raw), raw)).toBe(false);
  });
  it("refuses a stale timestamp", () => {
    const now = Date.now();
    expect(verify(secret, sign(secret, raw, now - 301_000), raw, now)).toBe(
      false,
    );
  });
});
