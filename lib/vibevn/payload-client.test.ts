import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createPayloadClient,
  forgetCache,
  getTenantLookup,
  setRevision,
  tenantWhere,
} from "./payload-client";

const tenantId = "6b0b9cfa71e1a9c7c6e31f1f";
const apiBase = "https://core.infocom.vn/";

type Call = [
  string,
  RequestInit & { next?: { revalidate?: number; tags?: string[] } },
];

function fetcherOf(
  ...answers: Array<Response | Error | (() => Promise<Response>)>
) {
  return vi.fn(async () => {
    const next = answers.shift();
    if (!next) throw new Error("no more answers");
    if (next instanceof Error) throw next;
    return typeof next === "function" ? next() : next;
  });
}

beforeEach(() => forgetCache());

describe("payload client", () => {
  it("isolates custom data by locale and invalidates all translations together", async () => {
    const base = { data: { title: "Default" }, locale: null };
    const ko = { data: { title: "Korean" }, locale: "ko" };
    const fetcher = fetcherOf(
      Response.json(base),
      Response.json(ko),
      ...Array.from({ length: 4 }, () => new Response("", { status: 503 })),
    );
    const client = createPayloadClient({ apiBase, tenantId, fetcher });
    await client.getCustomData();
    await client.getCustomData("ko");
    const calls = fetcher.mock.calls as unknown as Call[];
    const url = `${apiBase}api/public/tenant/${tenantId}/custom-data`;
    expect(calls[0]![0]).toBe(url);
    expect(calls[1]![0]).toBe(`${url}?locale=ko`);
    for (const [, init] of calls)
      expect(init.next?.tags).toEqual([`tenant:${tenantId}`]);
    expect(await client.getCustomData()).toEqual(base);
    expect(await client.getCustomData("ko")).toEqual(ko);
    setRevision(tenantId, "updated");
    await expect(client.getCustomData()).rejects.toThrow("503");
    await expect(client.getCustomData("ko")).rejects.toThrow("503");
  });

  it("reads the shell with the tenant tag, 60 s ISR and a timeout", async () => {
    const shell = { tenantId, branding: { shortName: "VIBEVN DEMO" } };
    const fetcher = fetcherOf(Response.json(shell));
    const client = createPayloadClient({ apiBase, tenantId, fetcher });
    expect(await client.getShell()).toEqual(shell);
    const [url, init] = fetcher.mock.calls[0] as unknown as Call;
    expect(url).toBe(
      `https://core.infocom.vn/api/public/tenant/${tenantId}/shell?locale=vi`,
    );
    expect(init.next).toEqual({ revalidate: 60, tags: [`tenant:${tenantId}`] });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("always limits find() to the tenant", async () => {
    const fetcher = fetcherOf(
      Response.json({ docs: [], totalDocs: 0 }),
      Response.json({ docs: [] }),
    );
    const client = createPayloadClient({ apiBase, tenantId, fetcher });
    await client.find("news-posts", {
      where: { slug: { equals: "a" } },
      sort: "-publishedDate",
      limit: 3,
    });
    await client.find("services");
    const first = new URL((fetcher.mock.calls[0] as unknown as Call)[0]);
    expect(first.pathname).toBe("/api/public/find");
    expect(first.searchParams.get("collection")).toBe("news-posts");
    expect(JSON.parse(first.searchParams.get("where")!)).toEqual({
      and: [{ tenant: { equals: tenantId } }, { slug: { equals: "a" } }],
    });
    expect(first.searchParams.get("sort")).toBe("-publishedDate");
    expect(first.searchParams.get("limit")).toBe("3");
    const second = new URL((fetcher.mock.calls[1] as unknown as Call)[0]);
    expect(JSON.parse(second.searchParams.get("where")!)).toEqual(
      tenantWhere(tenantId),
    );
  });

  it("answers with the last good copy on a 5xx", async () => {
    const data = { tenantId, data: { heroTitle: "A" } };
    const fetcher = fetcherOf(
      Response.json(data),
      new Response("", { status: 503 }),
    );
    const client = createPayloadClient({ apiBase, tenantId, fetcher });
    expect(await client.getCustomData()).toEqual(data);
    expect(await client.getCustomData()).toEqual(data);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("answers with the last good copy on a timeout", async () => {
    const data = { tenantId, data: { heroTitle: "A" } };
    const slow = () =>
      new Promise<Response>((_, reject) =>
        setTimeout(
          () => reject(new DOMException("timed out", "TimeoutError")),
          5,
        ),
      );
    const fetcher = fetcherOf(Response.json(data), slow);
    const client = createPayloadClient({
      apiBase,
      tenantId,
      fetcher,
      timeoutMs: 1,
    });
    await client.getCustomData();
    expect(await client.getCustomData()).toEqual(data);
  });

  it("throws on a failure it has no copy for", async () => {
    const client = createPayloadClient({
      apiBase,
      tenantId,
      fetcher: fetcherOf(new Response("", { status: 500 })),
    });
    await expect(client.getShell()).rejects.toMatchObject({ status: 500 });
    const offline = createPayloadClient({
      apiBase,
      tenantId,
      fetcher: fetcherOf(new TypeError("fetch failed")),
    });
    await expect(offline.getShell()).rejects.toThrow("fetch failed");
  });

  it("returns null for a tenant that does not exist", async () => {
    const client = createPayloadClient({
      apiBase,
      tenantId: "000000000000000000000000",
      fetcher: fetcherOf(
        Response.json({ error: "Tenant not found" }, { status: 404 }),
      ),
    });
    expect(await client.getCustomData()).toBeNull();
  });

  it("asks past Payload's CDN after a webhook, keeping the same last-good copy", async () => {
    const fetcher = fetcherOf(
      Response.json({ v: 1 }),
      new Response("", { status: 502 }),
    );
    const client = createPayloadClient({ apiBase, tenantId, fetcher });
    await client.getPage("home");
    setRevision(tenantId, "2026-11-29T05:00:00.000Z");
    expect(await client.getPage("home")).toEqual({ v: 1 });
    const url = new URL((fetcher.mock.calls[1] as unknown as Call)[0]);
    expect(url.searchParams.get("rev")).toBe("2026-11-29T05:00:00.000Z");
    expect(url.searchParams.get("slug")).toBe("home");
  });
});

describe("tenant lookup", () => {
  it("returns the module routes, tagged with the tenant", async () => {
    const lookup = {
      tenantId,
      status: "active",
      routes: { news: "tin-tuc", services: "dich-vu" },
    };
    const fetcher = fetcherOf(Response.json(lookup));
    expect(
      await getTenantLookup(apiBase, "vibevn-demo.infocom.vn", {
        tenantId,
        fetcher,
      }),
    ).toEqual(lookup);
    const [url, init] = fetcher.mock.calls[0] as unknown as Call;
    expect(url).toBe(
      "https://core.infocom.vn/api/public/tenant?host=vibevn-demo.infocom.vn",
    );
    expect(init.next?.tags).toEqual([
      "infocom-host:vibevn-demo.infocom.vn",
      `tenant:${tenantId}`,
    ]);
  });

  it("returns null for an unknown host", async () => {
    expect(
      await getTenantLookup(apiBase, "x.infocom.vn", {
        fetcher: fetcherOf(Response.json({ tenantId: null }, { status: 404 })),
      }),
    ).toBeNull();
    expect(
      await getTenantLookup(apiBase, "y.infocom.vn", {
        fetcher: fetcherOf(Response.json({ tenantId: null })),
      }),
    ).toBeNull();
  });
});
