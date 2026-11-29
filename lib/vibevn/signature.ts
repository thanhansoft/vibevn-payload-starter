// VibeVN signs "refresh the cache" calls like Infocom signs its webhooks:
// X-VibeVN-Signature: t=<unix seconds>,v1=HMAC-SHA256(secret, "<t>.<raw body>").
import { createHmac, timingSafeEqual } from "node:crypto";

export function sign(secret: string, raw: string, now = Date.now()): string {
  const t = Math.floor(now / 1000);
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex")}`;
}

export function verify(
  secret: string,
  header: string | null,
  raw: string,
  now = Date.now(),
): boolean {
  if (secret.length < 32 || !header) return false;
  const parts = new Map(
    header.split(",").map((part) => {
      const index = part.indexOf("=");
      return [
        part.slice(0, index).trim(),
        part.slice(index + 1).trim(),
      ] as const;
    }),
  );
  const t = Number(parts.get("t"));
  const v1 = parts.get("v1") ?? "";
  if (!Number.isInteger(t) || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  if (Math.abs(now / 1000 - t) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${raw}`).digest();
  const given = Buffer.from(v1, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
