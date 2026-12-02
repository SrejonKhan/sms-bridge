# HTTP API

This is the interface of a self-hosted sms-bridge. Running the server and calling this API are the same choice: clients outside a Bun application use these routes, and a Bun application that embeds the [library](./library.md) calls `SMSBridge.send()` instead.

Start the server with the [self-host](./self-host.md) Compose file. It listens on the `port` in `sms-bridge.yaml` (8080 in the example). The first start prints a profile API key. Profile routes require `Authorization: Bearer <profile api key>`.

`metadata` on a library `send()` is not a field on these routes. Vendor-specific per-message data is only available when your process calls `SMSBridge.send()`.

## `POST /v1/sms/send`

```json
{
  "recipient": "01700000000",
  "body": "Your code is 123456",
  "priority": "normal",
  "routingHint": "bulksmsbd",
  "isMasked": false
}
```

`recipient` is 10–20 characters. `body` is 1–1600 characters. `priority` is `low`, `normal`, `high`, or `critical`. `routingHint` and `isMasked` are optional.

The standalone API enqueues the message and responds `202`:

```json
{ "messageId": "…", "status": "queued" }
```

A validation failure is `400` with `{ "error", "code": "VALIDATION_ERROR" }`.

## `GET /v1/sms/:id/status`

```json
{
  "id": "…",
  "status": "sent",
  "recipient": "01700000000",
  "providerId": "…",
  "retryCount": 0,
  "createdAt": "…",
  "updatedAt": "…"
}
```

Statuses: `pending`, `queued`, `sent`, `failed`, `delivered`, `dead`.

An unknown id is `404` with `{ "error", "code": "NOT_FOUND" }`.

## Other routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness. `{ "status": "ok" }` |
| `GET` | `/metrics` | Prometheus text |
| `GET` | `/api/v1/providers` | Provider enablement, priority, sender ids, and balance |
| `PATCH` | `/api/v1/providers/:id` | Body `{ "enabled": true, "priority": 1 }`. Either field may be sent alone |
| `*` | `/portal` | Dashboard UI and the dashboard API |
| `*` | `/sandbox` | Sandbox helper routes |

The dashboard API under `/portal` serves stats, messages, queue jobs, profiles, providers, and sender IDs for the UI.
