// The payloads for the functions `track`, `identify` and `group`, and the handling of the result.
// The gateway supplies the way to invoke a declared function. This file shows the payloads and the result only.

type TrackPayload = {
  event: string;
  userId: string;
  properties?: Record<string, unknown>;
  context?: Record<string, unknown>;
  timestamp?: string; // ISO 8601
};

type IdentifyPayload = { userId: string; traits?: Record<string, unknown>; timestamp?: string };

type GroupPayload = { userId: string; groupId: string; traits?: Record<string, unknown>; timestamp?: string };

type SegmentResponse = { success: boolean; messageId?: string };

const track: TrackPayload = { event: "<event-name>", userId: "<user-id>", properties: { plan: "<plan-name>" } };
const identify: IdentifyPayload = { userId: "<user-id>", traits: { role: "<role-name>" } };
const group: GroupPayload = { userId: "<user-id>", groupId: "<group-id>", traits: { size: 12 } };

function interpret(result: SegmentResponse): void {
  if (result.success) {
    console.log("Segment accepted the call.", result.messageId ?? "");
  } else {
    console.error("Segment did not accept the call.");
  }
}

// A refusal arrives as an error with a code.
function interpretError(error: { code?: string; message?: string }): void {
  console.error(error.code, error.message);
}

console.log(JSON.stringify({ track, identify, group }));
export { interpret, interpretError };
