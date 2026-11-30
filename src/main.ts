/**
 * k9o-segment: install handling RETIRED.
 *
 * No extension holds a vendor credential, at install, at rest or at use. The
 * Segment write key is bound by the platform and attached to outbound calls
 * inside the platform boundary; that authenticated-send verb is not
 * extension-callable yet. Until it is, install refuses rather than store a
 * secret, and track / identify / group (outbound.ts) refuse for the same
 * reason. The US/EU region host is a destination the platform binds at
 * install; it is no longer an install input of this package.
 *
 * What remains here is credential-free: the region/custody compatibility
 * check, which the platform-side binding can reuse.
 */

import { ExtensionError, SegmentErrorCode } from "./error.ts";

/** Why every credential-handling entry point refuses. */
export const RETIRED_MESSAGE =
  "Segment install is retired until the platform's credential service is available. An extension may not hold a vendor write key, so the key is bound and attached by the platform, which does not offer authenticated send to extensions yet (ruling 2026-10-10).";

export type SegmentRegion = "us" | "eu";

// Outbound operations (behind the authenticated-send seam; refuse by default).
export {
  track,
  identify,
  group,
  refusingSender,
  SEGMENT_API_ROLE,
  type TrackOptions,
  type IdentifyOptions,
  type GroupOptions,
  type SegmentResponse,
  type AuthenticatedSender,
  type SenderRequest,
  type SenderResponse,
} from "./outbound.ts";

export function isRegionCompatibleWithCustody(custody: string, region: SegmentRegion): boolean {
  const norm = custody.trim().toLowerCase();
  if (region === "us" && norm === "us") return true;
  if (region === "eu" && norm === "eu") return true;
  return false;
}

/** Retired: refuses. See RETIRED_MESSAGE. */
export async function install(..._args: unknown[]): Promise<never> {
  throw new ExtensionError(SegmentErrorCode.CREDENTIAL_BROKER_UNAVAILABLE, RETIRED_MESSAGE);
}

/** Retired: nothing is held, so there is nothing to clear. */
export function uninstall(): void {}
