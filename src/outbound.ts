/**
 * k9o-segment — outbound Segment HTTP Tracking API operations behind the
 * credential seam.
 *
 * No code in this file reads, stores, decrypts or forwards a vendor
 * credential, and none builds a credential header. Every request is handed to
 * an injected `AuthenticatedSender` which mirrors the platform oracle verb
 * `authenticated_send(role, request)`: the extension builds the canonical
 * request (method, path-relative url, non-secret headers, body); the platform
 * attaches the `http_basic` credential (write key as username, empty
 * password) inside its own boundary, sends the request to the destination the
 * install binds (the US or EU region host; never one the extension names) and
 * returns only the downstream response.
 *
 * That verb is not extension-callable yet, so the production default
 * (`refusingSender`) refuses every call with
 * SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE. It performs no network I/O.
 *
 * Operations: track (POST /v1/track), identify (POST /v1/identify),
 * group (POST /v1/group).
 */

import { ExtensionError, SegmentErrorCode } from "./error.ts";

// ---------------------------------------------------------------------------
// Seam
// ---------------------------------------------------------------------------

/** Credential role name the install descriptor binds for Segment API calls. */
export const SEGMENT_API_ROLE = "segment-api";

export type SenderRequest = {
  method: string;
  /**
   * Path-relative request target (e.g. `/v1/track`). The destination host
   * (US/EU region) is bound by the install; a sender must ignore any host.
   */
  url: string;
  headers?: Record<string, string>;
  body?: string;
};

export type SenderResponse = {
  status: number;
  headers: Record<string, string>;
  body: string;
};

/** Mirrors the oracle verb `authenticated_send(role, request)`. */
export interface AuthenticatedSender {
  send(role: string, request: SenderRequest): Promise<SenderResponse>;
}

/** Production default: refuses until the platform verb exists. */
export const refusingSender: AuthenticatedSender = {
  async send(): Promise<SenderResponse> {
    throw new ExtensionError(
      SegmentErrorCode.CREDENTIAL_BROKER_UNAVAILABLE,
      "Segment calls require the platform's authenticated-send verb, which is not available yet. " +
        "No request was made.",
    );
  },
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TrackOptions = {
  event: string;
  userId: string;
  properties?: Record<string, unknown>;
  context?: Record<string, unknown>;
  timestamp?: string;
};

export type IdentifyOptions = {
  userId: string;
  traits?: Record<string, unknown>;
  timestamp?: string;
};

export type GroupOptions = {
  userId: string;
  groupId: string;
  traits?: Record<string, unknown>;
  timestamp?: string;
};

export type SegmentResponse = {
  success: boolean;
  messageId?: string;
};

// ---------------------------------------------------------------------------
// Shared POST
// ---------------------------------------------------------------------------

function invalid(message: string): ExtensionError {
  return new ExtensionError(SegmentErrorCode.VALIDATION_ERROR, message);
}

function blank(value: unknown): boolean {
  return typeof value !== "string" || value.trim() === "";
}

async function postSegment(
  sender: AuthenticatedSender,
  path: "track" | "identify" | "group",
  payload: Record<string, unknown>,
): Promise<SegmentResponse> {
  const res = await sender.send(SEGMENT_API_ROLE, {
    method: "POST",
    url: `/v1/${path}`,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (res.status < 200 || res.status >= 300) {
    throw new ExtensionError(
      SegmentErrorCode.API_ERROR,
      `Segment ${path} error ${res.status}: ${res.body || "(unreadable)"}`,
      { status: res.status, path },
    );
  }

  let json: { success?: boolean; messageId?: string } = {};
  try {
    const parsed: unknown = JSON.parse(res.body);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      json = parsed as typeof json;
    }
  } catch {
    // Non-JSON 2xx body: treated as success, as before the seam.
  }
  const result: SegmentResponse = { success: json.success ?? true };
  if (json.messageId !== undefined) result.messageId = json.messageId;
  return result;
}

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

export async function track(
  opts: TrackOptions,
  sender: AuthenticatedSender = refusingSender,
): Promise<SegmentResponse> {
  if (blank(opts.event)) throw invalid("track: event name is required.");
  if (blank(opts.userId)) throw invalid("track: userId is required.");
  const payload: Record<string, unknown> = {
    event: opts.event,
    userId: opts.userId,
    properties: opts.properties ?? {},
    timestamp: opts.timestamp ?? new Date().toISOString(),
  };
  if (opts.context) payload["context"] = opts.context;
  return postSegment(sender, "track", payload);
}

export async function identify(
  opts: IdentifyOptions,
  sender: AuthenticatedSender = refusingSender,
): Promise<SegmentResponse> {
  if (blank(opts.userId)) throw invalid("identify: userId is required.");
  const payload: Record<string, unknown> = {
    userId: opts.userId,
    traits: opts.traits ?? {},
    timestamp: opts.timestamp ?? new Date().toISOString(),
  };
  return postSegment(sender, "identify", payload);
}

export async function group(
  opts: GroupOptions,
  sender: AuthenticatedSender = refusingSender,
): Promise<SegmentResponse> {
  if (blank(opts.userId)) throw invalid("group: userId is required.");
  if (blank(opts.groupId)) throw invalid("group: groupId is required.");
  const payload: Record<string, unknown> = {
    userId: opts.userId,
    groupId: opts.groupId,
    traits: opts.traits ?? {},
    timestamp: opts.timestamp ?? new Date().toISOString(),
  };
  return postSegment(sender, "group", payload);
}
