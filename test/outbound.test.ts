import { describe, expect, test } from "bun:test";
import {
  track,
  identify,
  group,
  refusingSender,
  SEGMENT_API_ROLE,
  type AuthenticatedSender,
  type SenderRequest,
  type SenderResponse,
} from "../src/outbound.ts";
import { ExtensionError } from "../src/error.ts";

type Call = { role: string; request: SenderRequest };

function fakeSender(res: Partial<SenderResponse> = {}): { sender: AuthenticatedSender; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    sender: {
      async send(role, request) {
        calls.push({ role, request });
        return { status: 200, headers: {}, body: '{"success":true,"messageId":"msg-001"}', ...res };
      },
    },
  };
}

async function fail(p: Promise<unknown>): Promise<ExtensionError> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ExtensionError);
    return e as ExtensionError;
  }
  throw new Error("expected rejection");
}

function expectCredentialFree(r: SenderRequest) {
  expect(r.method).toBe("POST");
  expect(r.url.includes("://")).toBe(false);
  expect(r.url.startsWith("/")).toBe(true);
  expect(r.headers).toEqual({ "Content-Type": "application/json" });
  const names = Object.keys(r.headers!).map((h) => h.toLowerCase());
  expect(names).not.toContain("authorization");
  expect(names.some((n) => n.includes("api-key") || n.includes("write-key"))).toBe(false);
  expect(r.body).not.toMatch(/writeKey|write_key/i);
}

describe("request shape", () => {
  test("role constant", () => {
    expect(SEGMENT_API_ROLE).toBe("segment-api");
  });

  test("track: POST /v1/track with event, userId, properties, timestamp, context", async () => {
    const { sender, calls } = fakeSender();
    const out = await track(
      {
        event: "Signed Up",
        userId: "u-1",
        properties: { plan: "ascent" },
        context: { ip: "1.2.3.4" },
        timestamp: "2026-01-01T00:00:00.000Z",
      },
      sender,
    );
    expect(out).toEqual({ success: true, messageId: "msg-001" });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.role).toBe("segment-api");
    expect(calls[0]!.request.url).toBe("/v1/track");
    expectCredentialFree(calls[0]!.request);
    expect(JSON.parse(calls[0]!.request.body!)).toEqual({
      event: "Signed Up",
      userId: "u-1",
      properties: { plan: "ascent" },
      timestamp: "2026-01-01T00:00:00.000Z",
      context: { ip: "1.2.3.4" },
    });
  });

  test("track defaults: empty properties, ISO timestamp, no context key", async () => {
    const { sender, calls } = fakeSender();
    await track({ event: "X", userId: "u" }, sender);
    const body = JSON.parse(calls[0]!.request.body!);
    expect(body.properties).toEqual({});
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
    expect("context" in body).toBe(false);
  });

  test("identify: POST /v1/identify", async () => {
    const { sender, calls } = fakeSender();
    await identify({ userId: "u-1", traits: { email: "a@b.co" }, timestamp: "2026-01-01T00:00:00.000Z" }, sender);
    expect(calls[0]!.request.url).toBe("/v1/identify");
    expectCredentialFree(calls[0]!.request);
    expect(JSON.parse(calls[0]!.request.body!)).toEqual({
      userId: "u-1",
      traits: { email: "a@b.co" },
      timestamp: "2026-01-01T00:00:00.000Z",
    });
  });

  test("group: POST /v1/group", async () => {
    const { sender, calls } = fakeSender();
    await group({ userId: "u-1", groupId: "g-1", traits: { name: "Acme" }, timestamp: "t" }, sender);
    expect(calls[0]!.request.url).toBe("/v1/group");
    expectCredentialFree(calls[0]!.request);
    expect(JSON.parse(calls[0]!.request.body!)).toEqual({
      userId: "u-1",
      groupId: "g-1",
      traits: { name: "Acme" },
      timestamp: "t",
    });
  });
});

describe("validation rejects before any call", () => {
  test("track / identify / group", async () => {
    const { sender, calls } = fakeSender();
    const cases: [Promise<unknown>, string][] = [
      [track({ event: "", userId: "u" }, sender), "event name is required"],
      [track({ event: "  ", userId: "u" }, sender), "event name is required"],
      [track({ event: "X", userId: "" }, sender), "userId is required"],
      [identify({ userId: "" }, sender), "userId is required"],
      [group({ userId: "", groupId: "g" }, sender), "userId is required"],
      [group({ userId: "u", groupId: " " }, sender), "groupId is required"],
    ];
    for (const [p, msg] of cases) {
      const e = await fail(p);
      expect(e.code).toBe("SEGMENT_VALIDATION_ERROR");
      expect(e.message).toContain(msg);
    }
    expect(calls).toHaveLength(0);
  });
});

describe("response and error mapping", () => {
  test("non-2xx -> SEGMENT_API_ERROR keeping the legacy message shape", async () => {
    for (const status of [400, 401, 429, 500]) {
      const e = await fail(track({ event: "X", userId: "u" }, fakeSender({ status, body: "bad" }).sender));
      expect(e.code).toBe("SEGMENT_API_ERROR");
      expect(e.message).toBe(`Segment track error ${status}: bad`);
      expect(e.details?.["status"]).toBe(status);
    }
    expect((await fail(identify({ userId: "u" }, fakeSender({ status: 500, body: "x" }).sender))).message).toBe(
      "Segment identify error 500: x",
    );
    expect(
      (await fail(group({ userId: "u", groupId: "g" }, fakeSender({ status: 500, body: "x" }).sender))).message,
    ).toBe("Segment group error 500: x");
  });

  test("1xx and 3xx are not success", async () => {
    for (const status of [100, 199, 300, 302]) {
      expect((await fail(track({ event: "X", userId: "u" }, fakeSender({ status }).sender))).code).toBe(
        "SEGMENT_API_ERROR",
      );
    }
  });

  test("2xx with empty, non-JSON or non-object body -> success true, no messageId", async () => {
    for (const body of ["", "<html>", "[1]", "null"]) {
      const out = await track({ event: "X", userId: "u" }, fakeSender({ body }).sender);
      expect(out).toEqual({ success: true });
    }
  });

  test("explicit success:false is preserved", async () => {
    const out = await track({ event: "X", userId: "u" }, fakeSender({ body: '{"success":false}' }).sender);
    expect(out).toEqual({ success: false });
  });
});

describe("refusingSender (production default)", () => {
  test("rejects with SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE and makes no fetch", async () => {
    const realFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls++;
      return new Response("{}");
    }) as unknown as typeof fetch;
    try {
      const want = "SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE";
      const direct = await fail(refusingSender.send(SEGMENT_API_ROLE, { method: "POST", url: "/v1/track" }));
      expect(direct.code).toBe(want);
      expect(direct.message).toContain("authenticated-send");
      expect((await fail(track({ event: "X", userId: "u" }, refusingSender))).code).toBe(want);
      // Default argument is the refusing sender too.
      expect((await fail(track({ event: "X", userId: "u" }))).code).toBe(want);
      expect((await fail(identify({ userId: "u" }))).code).toBe(want);
      expect((await fail(group({ userId: "u", groupId: "g" }))).code).toBe(want);
      expect(fetchCalls).toBe(0);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
