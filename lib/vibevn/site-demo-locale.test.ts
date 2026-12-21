import { describe, expect, it, vi } from "vitest";
import { resolveSite } from "./site";

const tenantId = "6b18bc6a069de888d2679f54";
const env = {
  VIBEVN_DEMO_TENANT_ID: tenantId,
  VIBEVN_APP_HOST: "tpl-medical-clinic.vibevn.app",
  VIBEVN_DEMO_INFOCOM_HOST: "demo-medical-clinic.infocom.vn",
} as unknown as NodeJS.ProcessEnv;

// Answers Payload's tenant lookup with the given language.
const payload = (locale: string) =>
  vi.fn(async (url: string) =>
    url.includes("/api/public/tenant?host=")
      ? Response.json({ tenantId, locale, defaultLocale: locale })
      : Response.json({}, { status: 404 }),
  );

describe("demo site language", () => {
  it("takes the demo tenant's own language", async () => {
    const site = await resolveSite(
      "tpl-medical-clinic.vibevn.app",
      env,
      payload("en") as never,
    );
    expect(site?.locale).toBe("en");
  });

  it("stays Vietnamese for a Vietnamese tenant or when Payload is down", async () => {
    const host = "tpl-medical-clinic.vibevn.app";
    expect((await resolveSite(host, env, payload("vi") as never))?.locale).toBe("vi");
    const down = vi.fn(async () => new Response("", { status: 503 }));
    expect((await resolveSite(host, env, down as never))?.locale).toBe("vi");
  });

  it("lets VIBEVN_DEMO_LOCALE decide", async () => {
    const site = await resolveSite(
      "tpl-medical-clinic.vibevn.app",
      { ...env, VIBEVN_DEMO_LOCALE: "en" } as NodeJS.ProcessEnv,
      payload("vi") as never,
    );
    expect(site?.locale).toBe("en");
  });
});
