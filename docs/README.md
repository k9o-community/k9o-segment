# Segment

Segment sends track, identify and group calls to the Segment HTTP Tracking API.

For: evaluators (sections 2 and 3), integrators (sections 1 and 4 and the usage guide), operators (sections 5 to 7).

## Contents

1. [Quick start](#1-quick-start)
2. [What it does and does not do](#2-what-it-does-and-does-not-do)
3. [Requirements](#3-requirements)
4. [Install and configure](#4-install-and-configure)
5. [Troubleshooting](#5-troubleshooting)
6. [What it stores and where it sends data](#6-what-it-stores-and-where-it-sends-data)
7. [Limits](#7-limits)
8. [Placeholders](#8-placeholders)
9. [Where to go next](#9-where-to-go-next)

## 1. Quick start

The extension has no quick start that runs from a clean project, because every call needs an installed extension, a bound credential role and a gateway.

Before you start, you need:

1. The extension installed in a project, with the role `segment-api` bound to your Segment write key and the origin for your region (US or EU).
2. A user id from your own system.

### Example

Send one event for a user. The gateway supplies the way to invoke the function. The full code with error handling is in `snippets/illustrative/track-identify-group.ts`.

Illustrative: shows the shape of the call. Replace the placeholders for your project.

```ts
// payload for track
{ event: "<event-name>", userId: "<user-id>", properties: { plan: "<plan-name>" } }

// answer
{ success: true }
```

For tasks in order, read the [usage guide](usage-guide.md). For more code, see the [snippets](snippets/illustrative/).

## 2. What it does and does not do

It does:

- Declare three functions: `track`, `identify` and `group`.
- Build a JSON `POST` to `/v1/track`, `/v1/identify` or `/v1/group` and send it through the platform's authenticated-send route.
- Report the Segment answer as `{ success, messageId }`.
- Refuse a payload that fails validation with `SEGMENT_VALIDATION_ERROR` and send nothing.

| Function | What it does |
|---|---|
| `track` | Sends an event for a user (`event`, `userId`, optional `properties`, `context`, `timestamp`). |
| `identify` | Sends user traits (`userId`, optional `traits`, `timestamp`). |
| `group` | Associates a user with an account (`userId`, `groupId`, optional `traits`, `timestamp`). |

It does not:

- Hold or see the write key. Segment takes it as the HTTP Basic username with an empty password, and the platform builds that header.
- Send `page`, `screen`, `alias` or batch calls. The three functions above are the whole surface.
- Create tables or keep a copy of what it sends.

## 3. Requirements

- A credential role named `segment-api` (shape `http_basic`), bound to your Segment write key and the origin for your region.

## 4. Install and configure

The extension has no settings. At install, an operator binds the role `segment-api` to the write key and chooses the origin for the region (US or EU). The extension's permission is `egress authenticated_send` on that role, and nothing else.

## 5. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `SEGMENT_VALIDATION_ERROR` | The payload failed a check before any call was made: `event`, `userId` or `groupId` is missing or blank. | Read the message, which names the field, and correct the payload. |
| `SEGMENT_API_ERROR` | Segment answered with a refusal. | Check the write key and the region origin bound to the role. |
| `SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE` | The platform could not send for the role. | Check that the role `segment-api` is bound. |

## 6. What it stores and where it sends data

**Stored.** Nothing. The extension declares no tables and keeps no copy of what it sends.

**Sent.** Each call sends one HTTPS `POST` to the Segment origin you bound for the role, through the platform's authenticated-send route. The body holds the fields you passed. The platform adds the Basic header. The extension grants no other host.

## 7. Limits

The extension sets no limit of its own beyond the payload checks in section 5. Segment's own limits on request size and rate apply.

## 8. Placeholders

| Placeholder | Meaning |
|---|---|
| `<event-name>` | The name of an event to record. |
| `<user-id>` | A user's id in your own system. |
| `<group-id>` | An account's id in your own system. |
| `<plan-name>` | A value for an event property. |
| `<role-name>` | A value for a user trait. |

## 9. Where to go next

- [usage-guide.md](usage-guide.md): send an event, send user traits, link a user to an account, and handle a refusal.
- [snippets/illustrative](snippets/illustrative/): code for each function, with placeholders for your own values.
