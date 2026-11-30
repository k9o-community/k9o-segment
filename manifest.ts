/**
 * k9o-segment — Segment event analytics connector (Pattern C).
 *
 * This package holds NO vendor credential. It
 * declares the `segment-api` http_basic credential it needs under `requires`
 * (write key as username, empty password); the platform binds it, builds the
 * Authorization header and attaches it. The US/EU region origin is the
 * operator's binding (`operator-endpoint`; no destinationHosts). Operations (src/outbound.ts)
 * build path-relative JSON POSTs and hand them to an injected
 * AuthenticatedSender, and refuse with SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE
 * until the platform's authenticated-send verb is extension-callable. Install
 * handling is retired.
 *
 * Operations:
 *   - track(event, userId, properties): POST /v1/track
 *   - identify(userId, traits):         POST /v1/identify
 *   - group(userId, groupId, traits):   POST /v1/group
 *
 * No `hooks` declared: the validator refuses hooks without
 * surfaces.runtime_api.function, which this package does not have. The
 * enable/purge handlers it used to name had no implementation in src/.
 *
 * URL grammar note: manifest description URL
 * refs stay generic.
 *
 */

import type { Manifest } from "@k9o/extension-manifest";
import { MANIFEST_VERSION_V2_LAUNCH } from "@k9o/extension-manifest";

export const manifest: Manifest = {
  manifest_version: MANIFEST_VERSION_V2_LAUNCH,
  slug: "segment",
  name: "Segment",
  version: "1.0.0",
  publisher: { name: "Kilimanjaro", url: "https://kilimanjaro.dev" },
  description:
    "Segment event analytics in Pathmaker Workflows: track events + identify users + group accounts. Write key Kibo-encrypted; US/EU region routing for GDPR-aligned data residency.",
  permissions: [
    { domain: "egress", action: "authenticated_send", qualifier: ["segment-api"] },
  ],
  requires: [
    {
      role: "segment-api",
      issuer: "operator-endpoint",
      shape: "http_basic",
      purpose:
        "Sends track, identify and group calls to Segment. HTTP Basic, write key as username and empty password; the operator binds the US or EU origin.",
    },
  ],
  surfaces: {
    console: null,
    runtime_api: { spec: "./openapi.yaml" },
    background_logic: {
      runtime_tier: "wasm",
      functions: [
        { name: "track", runtime: "bun", tier: "sandbox", entry_point: "src/background.ts", description: "Sends a track event for a user to Segment." },
        { name: "identify", runtime: "bun", tier: "sandbox", entry_point: "src/background.ts", description: "Sends an identify call with user traits to Segment." },
        { name: "group", runtime: "bun", tier: "sandbox", entry_point: "src/background.ts", description: "Sends a group call associating a user with an account to Segment." },
      ],
    },
  },
  attribution: { built_by: "Kilimanjaro", function_category: "analytics-bi" },
};
