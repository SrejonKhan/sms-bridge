# HTTP API

The HTTP API is the interface of a [self-hosted](./self-host.md) server. A client that does not embed the [library](./library.md) uses these routes. `SMSBridge.send()` does not call this API.

The server listens on port `8080` unless `PORT` is set. Routes that require a profile accept:

```http
Authorization: Bearer <profile API key>
```

The API key is printed on the first start of the server. See [Self-hosting](./self-host.md).

A missing header, a header that is not a bearer token, or an unknown key returns status `401`:

```json
{ "error": "Invalid API key", "code": "UNAUTHORIZED" }
```

The message is `"Missing or invalid Authorization header"` when the header is absent or is not a bearer token.

`metadata` is not accepted on these routes. Per-message vendor fields are available only to `SMSBridge.send()`.

## POST /v1/sms/send

Enqueue a message for delivery.

### Request body

`Content-Type: application/json`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `recipient` | string | yes | Recipient number. Length 10 to 20. |
| `body` | string | yes | Message text. Length 1 to 1600. |
| `priority` | string | no | `low`, `normal`, `high`, or `critical`. Default: `normal`. |
| `routingHint` | string | no | Provider id, name, or type. The named provider has to be a candidate for the profile. |
| `isMasked` | boolean | no | When `true`, only a provider with a masked sender ID can be selected. Default: `false`. |

```bash
curl -sS -X POST http://localhost:8080/v1/sms/send \
  -H "Authorization: Bearer $SMS_BRIDGE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"recipient":"01700000000","body":"Your code is 123456"}'
```

### Response

Status `202`:

| Field | Type | Description |
| --- | --- | --- |
| `messageId` | string | Id of the stored message. |
| `status` | string | `queued`. |

```json
{ "messageId": "…", "status": "queued" }
```

### Errors

| Status | `code` | Condition |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | `recipient`, `body`, or `priority` is invalid. |
| `401` | `UNAUTHORIZED` | The profile API key is missing or unknown. |

The error body is `{ "error": string, "code": string }`.

## GET /v1/sms/:id/status

Return one stored message. `:id` is the `messageId` returned by `POST /v1/sms/send`.

### Response

Status `200`:

| Field | Type | Description |
| --- | --- | --- |
| `id` | string | Message id. |
| `status` | string | `pending`, `queued`, `sent`, `failed`, `delivered`, or `dead`. |
| `recipient` | string | Recipient passed at creation. |
| `providerId` | string or null | Provider that accepted the message, after one has been selected. |
| `retryCount` | number | Delivery attempts recorded on the message. |
| `createdAt` | string | Creation time. |
| `updatedAt` | string | Last update time. |

### Errors

| Status | `code` | Condition |
| --- | --- | --- |
| `404` | `NOT_FOUND` | No message exists with `:id`. |
| `401` | `UNAUTHORIZED` | The profile API key is missing or unknown. |

## Other routes

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | `{ "status": "ok" }`. |
| `GET` | `/metrics` | No | Prometheus exposition format. |
| `GET` | `/api/v1/providers` | No | Each configured provider: id, display name, `enabled`, `priority`, sender IDs, and balance. |
| `PATCH` | `/api/v1/providers/:id` | No | JSON body `{ "enabled": boolean, "priority": number }`. Either field may be omitted. |
| any | `/portal` | Dashboard | Dashboard UI, and the API the UI uses for stats, messages, jobs, profiles, providers, and sender IDs. |
| any | `/sandbox` | No | Helper routes for the sandbox provider when a provider base URL points at this server. |
