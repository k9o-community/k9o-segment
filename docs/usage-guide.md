# Segment usage guide

Tasks in order. Each names its goal, what you need first, the steps, how to check the result and what to do when it fails. The code is in [snippets/illustrative](snippets/illustrative/).

## Contents

1. [Send an event](#1-send-an-event)
2. [Send user traits](#2-send-user-traits)
3. [Associate a user with an account](#3-associate-a-user-with-an-account)
4. [Read the result and handle a refusal](#4-read-the-result-and-handle-a-refusal)

## 1. Send an event

**Goal**: Record one named event for a user in Segment.

**Before you start**:

- The extension is installed in the project, with the role `segment-api` bound to your Segment write key and the origin for your region.

**Steps**:

1. Build the payload for `track`: `event`, `userId`, and optionally `properties`, `context` and `timestamp` (ISO 8601).
2. Invoke `track` the way your gateway gives for a declared function.

**Check**: The answer is `{ "success": true }`, and the event appears in the Segment source's debugger.

Code: [track-identify-group.ts](snippets/illustrative/track-identify-group.ts).

## 2. Send user traits

**Goal**: Set traits on a user.

**Steps**: Invoke `identify` with `userId` and optionally `traits` and `timestamp`.

**Check**: The traits show on the user in Segment.

## 3. Associate a user with an account

**Goal**: Link a user to a group such as a company.

**Steps**: Invoke `group` with `userId`, `groupId` and optionally `traits` and `timestamp`.

**Check**: The group shows on the user in Segment.

## 4. Read the result and handle a refusal

**Steps**: Read `success`. A refusal arrives as an error with a code:

- `SEGMENT_VALIDATION_ERROR`: the payload was refused and nothing was sent. The message names the field.
- `SEGMENT_API_ERROR`: Segment answered with a refusal. Check the write key and the region origin bound to the role.
- `SEGMENT_CREDENTIAL_BROKER_UNAVAILABLE`: the platform could not send for the role. Check that the role is bound.
