/**
 * The payload-to-operation mapping for each sandbox function, kept apart from background.ts so it can be tested without
 * starting the invoke server. Each handler calls the matching operation with the sender it is given.
 */
import { group, identify, track, type AuthenticatedSender, type GroupOptions, type IdentifyOptions, type TrackOptions } from "./outbound.ts";

export type HandlerDeps = { sender: AuthenticatedSender };

function body(payload: unknown): Record<string, unknown> {
  return (payload ?? {}) as Record<string, unknown>;
}

export const handlers = {
  track: (payload: unknown, deps: HandlerDeps) => track(body(payload) as TrackOptions, deps.sender),
  identify: (payload: unknown, deps: HandlerDeps) => identify(body(payload) as IdentifyOptions, deps.sender),
  group: (payload: unknown, deps: HandlerDeps) => group(body(payload) as GroupOptions, deps.sender),
} as const;

export type FunctionName = keyof typeof handlers;
