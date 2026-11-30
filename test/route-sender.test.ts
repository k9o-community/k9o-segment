import { describe, expect, test } from "bun:test";
import { createRouteSender } from "../src/route-sender.ts";
import { handlers } from "../src/handlers.ts";
import { track, SEGMENT_API_ROLE } from "../src/outbound.ts";

const CTX = { baseUrl: "https://gw.example.test", projectSlug: "proj", extensionSlug: "segment", pluginToken: "tok-plugin-abc" };

function fakeFetch(reply: { ok?: boolean; status?: number; body: unknown }) {
  const calls: { url: string; init: { method: string; headers: Record<string, string>; body: string } }[] = [];
  const f = async (url: string, init: { method: string; headers: Record<string, string>; body: string }) => {
    calls.push({ url, init });
    return { ok: reply.ok ?? true, status: reply.status ?? 200, text: async () => (typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body)) };
  };
  return { f, calls };
}
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

describe("createRouteSender", () => {
  test("posts a path only to the credential route for segment-api with the plugin token, and decodes the reply", async () => {
    const { f, calls } = fakeFetch({ body: { data: { status: 200, headers: {}, body: b64('{"success":true}'), bodyEncoding: "base64" } } });
    const out = await track({ event: "Signed Up", userId: "u1" }, createRouteSender(CTX, f));
    expect(out).toEqual({ success: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`https://gw.example.test/@proj/extensions/segment/credentials/${SEGMENT_API_ROLE}/send`);
    expect(calls[0]!.url).toContain("/credentials/segment-api/send");
    expect(calls[0]!.init.headers.authorization).toBe("Bearer tok-plugin-abc");
    const sent = JSON.parse(calls[0]!.init.body);
    expect(sent).toMatchObject({ method: "POST", path: "/v1/track" });
    expect(sent.path).toMatch(/^\/(?!\/)/);
    expect(sent).not.toHaveProperty("url");
    expect(JSON.stringify(sent)).not.toMatch(/https?:\/\//);
    expect(JSON.stringify(sent.headers ?? {}).toLowerCase()).not.toContain("authorization");
  });

  test("a payload host or region field never reaches the request target", async () => {
    const { f, calls } = fakeFetch({ body: { data: { status: 200, headers: {}, body: "{}" } } });
    await handlers.identify({ userId: "u1", traits: { a: 1 }, host: "evil.test", region: "eu", url: "https://evil.test/x" }, { sender: createRouteSender(CTX, f) });
    const sent = JSON.parse(calls[0]!.init.body);
    expect(sent.path).toBe("/v1/identify");
    expect(JSON.stringify(sent.path)).not.toContain("evil");
  });

  test.each([
    ["track", { event: "E", userId: "u" }, "/v1/track"],
    ["identify", { userId: "u" }, "/v1/identify"],
    ["group", { userId: "u", groupId: "g" }, "/v1/group"],
  ] as const)("handler %s posts %s", async (name, payload, path) => {
    const { f, calls } = fakeFetch({ body: { data: { status: 200, headers: {}, body: "{}" } } });
    await handlers[name](payload, { sender: createRouteSender(CTX, f) });
    expect(JSON.parse(calls[0]!.init.body)).toMatchObject({ method: "POST", path });
  });

  test.each(["https://evil.test/v1/track", "//evil.test/x", "v1/track", "/a/../b", "/a/./b", "/a\\b", "/a\nb", ""])("refuses target %j before any call", async (target) => {
    const { f, calls } = fakeFetch({ body: {} });
    await expect(createRouteSender(CTX, f).send(SEGMENT_API_ROLE, { method: "POST", url: target })).rejects.toMatchObject({ code: "SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE" });
    expect(calls).toHaveLength(0);
  });

  test("a platform refusal carries its status and code only, not its message", async () => {
    const { f } = fakeFetch({ ok: false, status: 403, body: { error: { code: "K9O_DESTINATION_REFUSED", message: "leaks tok-plugin-abc" } } });
    const err = await createRouteSender(CTX, f).send(SEGMENT_API_ROLE, { method: "POST", url: "/v1/track" }).catch((e) => e);
    expect(err.code).toBe("SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE");
    expect(err.details).toEqual({ platformStatus: 403, platformCode: "K9O_DESTINATION_REFUSED" });
    expect(JSON.stringify(err.details) + err.message).not.toContain("tok-plugin-abc");
  });

  test("an unreadable reply is refused", async () => {
    const { f } = fakeFetch({ body: "<html>" });
    await expect(createRouteSender(CTX, f).send(SEGMENT_API_ROLE, { method: "POST", url: "/v1/track" })).rejects.toMatchObject({ code: "SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE" });
  });

  test("an upstream 401 reaches the operation's own error mapping", async () => {
    const { f } = fakeFetch({ body: { data: { status: 401, headers: {}, body: b64("bad key"), bodyEncoding: "base64" } } });
    await expect(track({ event: "E", userId: "u" }, createRouteSender(CTX, f))).rejects.toMatchObject({ code: "SEGMENT_API_ERROR", details: { status: 401 } });
  });
});
