# Overview

sms-bridge accepts a message, chooses a provider, sends it, and keeps a record of what happened. Built-in providers are BulkSMSBd, GreenWeb, and a sandbox gateway. You can register another vendor from your own application.

Runtime is [Bun](https://bun.sh). SQLite goes through `bun:sqlite`. The HTTP server uses `Bun.serve`. Redis and BullMQ are used when sends are queued.

## Which guide

- [Self-host](./self-host.md) the API, worker, dashboard, and balance sync. Pull `ghcr.io/srejonkhan/sms-bridge`, or run the checkout with Bun. That process sends through the three built-in providers configured in `configs.yaml`.
- [Library](./library.md) embeds `SMSBridge` in your process. `send()` can return immediately (`queued`) or wait for the provider (`sent` or `failed`).
- [Custom providers](./providers.md) is how a vendor with its own credentials and HTTP shape gets registered.
- [HTTP API](./http-api.md) is the contract for any language that is not calling the package directly.
- [Contributing](./contributing.md) covers local setup, pull requests, and shipping a built-in provider in this repository.

## How a message moves

1. A caller hits `POST /v1/sms/send` with a profile API key, or calls `SMSBridge.send()`.
2. The message is stored as `pending`, then `queued` when a queue is in use.
3. Queued mode hands the job to a worker. Direct mode sends in the same call.
4. Routing picks a candidate: priority and health, a weight, a number prefix, or a fixed provider.
5. The gateway for that provider performs the vendor call. `metadata` on a library send is forwarded to that gateway and is not interpreted here.
6. Success marks the message `sent` and raises that provider's health. Failure lowers health and tries the next candidate. If every candidate fails, the message is `failed` and a queued job is thrown so BullMQ can retry it.

A profile is a tenant. It has an API key, a routing strategy, and the providers it may use.

## Routing

`RoutingEngine` filters, then applies the profile strategy:

1. Drop candidates that cannot satisfy a masked sender ID, when the request asks for one.
2. Honor `routingHint` when it names an allowed provider.
3. Apply the strategy:
   - `rule_based` — first matching recipient prefix, then the rule marked `default`.
   - `weighted_distribution` — random pick from configured weights.
   - `fixed` — first remaining candidate.
   - `priority_failover` and `health_aware` — highest `optimisticBalance * healthScore`. Health is the success ratio over the last 50 attempts. The `health_aware` block in `configs.yaml` records a window and failure threshold; the tracker does not read that block yet.

A failed send removes that candidate and asks the engine again.
