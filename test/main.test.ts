import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "../manifest.ts";
import * as main from "../src/main.ts";
import { install, uninstall, isRegionCompatibleWithCustody, RETIRED_MESSAGE } from "../src/main.ts";
import { SegmentErrorCode } from "../src/error.ts";

describe("segment manifest", () => {
  test("slug + Trailblazer + Free (pricing omitted)", () => {
    expect(manifest.slug).toBe("segment");
    expect(manifest.attribution?.trailblazer).toBeUndefined();
    expect((manifest as Record<string, unknown>)["tier_gating"]).toBeUndefined(); // retired field
    expect(manifest.pricing).toBeUndefined(); // Free: pricing is omitted (PO RULED 2026-10-21)
  });

  test("requires exactly one segment-api http_basic credential on operator-endpoint, no destinationHosts", () => {
    expect(manifest.requires).toEqual([
      {
        role: "segment-api",
        issuer: "operator-endpoint",
        shape: "http_basic",
        purpose:
          "Sends track, identify and group calls to Segment. HTTP Basic, write key as username and empty password; the operator binds the US or EU origin.",
      },
    ]);
    expect(manifest.requires![0]!.purpose!.length).toBeLessThanOrEqual(200);
    expect(manifest.requires![0]).not.toHaveProperty("destinationHosts");
  });

  test("permissions are exactly the one authenticated_send grant: no documents or collections wildcard", () => {
    expect(manifest.permissions).toEqual([{ domain: "egress", action: "authenticated_send", qualifier: ["segment-api"] }]);
  });

  test("declares the track, identify and group sandbox functions on src/background.ts", () => {
    const fns = manifest.surfaces.background_logic!.functions!;
    expect(fns.map((f) => f.name)).toEqual(["track", "identify", "group"]);
    for (const fn of fns) {
      expect(fn.runtime).toBe("bun");
      expect(fn.tier).toBe("sandbox");
      expect(fn.entry_point).toBe("src/background.ts");
      expect(fn.description!.length).toBeGreaterThan(0);
    }
  });

  test("declares no hooks and no webhook ingress", () => {
    const m = manifest as Record<string, unknown>;
    expect(m["hooks"]).toBeUndefined();
    expect(m["webhookIngress"]).toBeUndefined();
  });
});

describe("isRegionCompatibleWithCustody", () => {
  test("us<->us + eu<->eu compatible; mismatches refused", () => {
    expect(isRegionCompatibleWithCustody("us", "us")).toBe(true);
    expect(isRegionCompatibleWithCustody("eu", "eu")).toBe(true);
    expect(isRegionCompatibleWithCustody("us", "eu")).toBe(false);
    expect(isRegionCompatibleWithCustody("eu", "us")).toBe(false);
  });

  test("case-insensitive on custody key", () => {
    expect(isRegionCompatibleWithCustody("US", "us")).toBe(true);
  });
});

describe("install (retired)", () => {
  test("refuses with SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE whatever it is given", async () => {
    const payload = {
      config: { SEGMENT_WRITE_KEY: "wk_live_abc123", SEGMENT_REGION: "eu", K9O_DATA_CUSTODY_ZONE: "eu" },
    };
    for (const args of [[], [payload], [{}, {}]]) {
      let err: unknown;
      try {
        await install(...args);
      } catch (e) {
        err = e;
      }
      expect((err as { code?: string }).code).toBe(SegmentErrorCode.CREDENTIAL_BROKER_UNAVAILABLE);
      expect((err as Error).message).toBe(RETIRED_MESSAGE);
      expect((err as Error).message).not.toContain("wk_live_abc123");
    }
  });

  test("uninstall is a harmless no-op", () => {
    expect(uninstall()).toBeUndefined();
  });

  test("main.ts re-exports the outbound seam", () => {
    for (const k of ["track", "identify", "group", "refusingSender", "SEGMENT_API_ROLE"]) {
      expect((main as Record<string, unknown>)[k]).toBeDefined();
    }
  });
});

describe("no vendor-credential custody in src", () => {
  const srcDir = join(import.meta.dir, "..", "src");
  const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts"));

  test("src has files to check", () => {
    expect(files).toContain("outbound.ts");
  });

  // route-sender.ts sends the frame's plugin token as a Bearer header to the platform route; it is the only file that may.
  test("no src file mentions kibo, client_secret, refresh_token, Authorization or process.env", () => {
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(join(srcDir, f), "utf8");
      for (const needle of [/kibo/i, /client_secret/i, /refresh_token/i, ...(f === "route-sender.ts" ? [] : [/authorization/i]), /process\.env/]) {
        if (needle.test(text)) offenders.push(`${f}: ${needle}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("only route-sender.ts calls fetch and only background.ts imports the runtime; no file names a host", () => {
    for (const f of files) {
      const text = readFileSync(join(srcDir, f), "utf8");
      if (f !== "background.ts") expect(text).not.toContain("@k9o/extension-runtime");
      if (f !== "route-sender.ts") expect(/\bfetch\s*\(/.test(text)).toBe(false);
      // background.ts holds only the inert boot context's loopback literal, which is never called.
      expect(text.replace('"http://127.0.0.1:0"', "")).not.toMatch(/https?:\/\//);
      expect(text).not.toMatch(/segment\.io|segmentapis\.com/);
    }
  });
});
