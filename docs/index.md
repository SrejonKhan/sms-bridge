# Overview

sms-bridge accepts a message, chooses a provider, sends it, and keeps a record of what happened. Built-in providers are BulkSMSBd, GreenWeb, and a sandbox gateway.

There are two ways to use it.

**Library.** A JavaScript or TypeScript application on [Bun](https://bun.sh) installs the package and calls `SMSBridge.send()`. That process can register a provider class for a vendor this repository does not ship.

**Self-host.** Run the container and call the HTTP API. This is the integration for every other language. Self-hosting is that API: the server accepts `POST /v1/sms/send`, and clients that are not the Bun library use those routes.

## Which guide

- [Library](./library.md) for a Bun application.
- [Self-host](./self-host.md) to run the server. The [HTTP API](./http-api.md) is how clients talk to it.
- [Custom providers](./providers.md) for a vendor you implement inside a Bun application. The image does not load that class.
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
   - `priority_failover` and `health_aware` — highest `optimisticBalance * healthScore`. Health is the success ratio over the last 50 attempts. The `health_aware` block in the provider config records a window and failure threshold; the tracker does not read that block yet.

A failed send removes that candidate and asks the engine again.
