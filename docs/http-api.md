# HTTP API

Profile routes require `Authorization: Bearer <profile api key>`. The seed command prints that key for a self-hosted server. See [Self-host](./self-host.md).

Any HTTP client can send. There is no Python package in this repository yet.

`metadata` from the [library](./library.md) is not a field on these routes. Vendor-specific per-message data is only available when your process calls `SMSBridge.send()`.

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
