# Segment

Sends track, identify and group calls to Segment.

## What it does

Each function builds a JSON `POST` to the Segment HTTP Tracking API (`/v1/track`, `/v1/identify`, `/v1/group`) and sends it through the platform's authenticated-send route. Segment takes the write key as the HTTP Basic username with an empty password. The platform builds that header. The extension never holds or sees the write key.

## What you need

- A credential role named `segment-api` (shape `http_basic`). You bind your Segment write key and the origin for your region, US or EU.

## Functions

| Function | What it does |
|---|---|
| `track` | Sends an event for a user (`event`, `userId`, optional `properties`, `context`, `timestamp`). |
| `identify` | Sends user traits (`userId`, optional `traits`, `timestamp`). |
| `group` | Associates a user with an account (`userId`, `groupId`, optional `traits`, `timestamp`). |

## Example

This builds the payloads for `track`, `identify` and `group` and reads the result. The gateway supplies the way to invoke a function.

```ts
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
```

For tasks in order, read the [usage guide](usage-guide.md). For ready-to-adapt code, see the [snippets](snippets/illustrative/).

## Data stored

None. The extension declares no tables and keeps no copy of what it sends.

## Settings

None.

## Permissions

`egress authenticated_send` on the `segment-api` role only.

## Where to go next

- [Usage guide](usage-guide.md): the tasks in order, with the checks and the errors.
- [snippets/illustrative](snippets/illustrative/): code for each function, with placeholders for your own values.
