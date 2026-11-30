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

## Data stored

None. The extension declares no tables and keeps no copy of what it sends.

## Settings

None.

## Permissions

`egress authenticated_send` on the `segment-api` role only.
