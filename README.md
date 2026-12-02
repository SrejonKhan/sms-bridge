# sms-bridge

[![Docs](https://github.com/SrejonKhan/sms-bridge/actions/workflows/docs.yml/badge.svg)](https://github.com/SrejonKhan/sms-bridge/actions/workflows/docs.yml)

<img src="assets/banner.jpg" alt="sms-bridge">

sms-bridge is a client library for sending SMS through more than one provider. It selects a provider, delivers the message, retries a failed send, and records the result. Built-in providers are BulkSMSBd, GreenWeb, and a sandbox provider that does not call a vendor.

Call `SMSBridge.send()` from Node.js or Bun. For any other language, run the HTTP server and call `POST /v1/sms/send`.

## Install

Node.js 24 and Bun run the package directly. Node.js 22 requires `--experimental-sqlite`.

```sh
npm install sms-bridge
```

pnpm, yarn, and bun install the same package.

## Quickstart

### Library

```js
import { SMSBridge } from "sms-bridge";

const sms = new SMSBridge({
  providers: {
    bulksmsbd: {
      apiKey: process.env.BULKSMSBD_API_KEY,
      senderIds: ["BRAND"],
    },
  },
});

await sms.init();

const result = await sms.send({
  recipient: "01700000000",
  body: "Your code is 123456",
});
```

`result.success` is the provider result. Set `redis.url` and `redis.useQueue` to queue the send instead. A provider with its own credentials is registered on this instance. See the [library guide](https://srejonkhan.github.io/sms-bridge/library).

### Self Host

Create `.env` with `BULKSMSBD_API_KEY` and `BULKSMSBD_SENDER_IDS`. Then:

```yaml
services:
  redis:
    image: redis:7-alpine

  sms-bridge:
    image: ghcr.io/srejonkhan/sms-bridge:latest
    ports:
      - "8080:8080"
    environment:
      REDIS_URL: redis://redis:6379
      BULKSMSBD_API_KEY: ${BULKSMSBD_API_KEY}
      BULKSMSBD_SENDER_IDS: ${BULKSMSBD_SENDER_IDS}
```

```sh
docker compose up -d
```

The server listens on port 8080. The first start prints the profile API key. Pass it as `Authorization: Bearer <key>`. The full Compose file, including GreenWeb and routing, is in the [self-hosting guide](https://srejonkhan.github.io/sms-bridge/self-host).

## Documentation

Reference: <https://srejonkhan.github.io/sms-bridge/>

* [Library](https://srejonkhan.github.io/sms-bridge/library) for `SMSBridge.send()`
* [Agents](https://srejonkhan.github.io/sms-bridge/agents) for a coding agent integrating this package
* [Self-hosting](https://srejonkhan.github.io/sms-bridge/self-host) for the container and environment variables
* [HTTP API](https://srejonkhan.github.io/sms-bridge/http-api) for every route on the server
* [Better Auth](https://srejonkhan.github.io/sms-bridge/better-auth) for phone and two-factor OTP delivery
* [Custom providers](https://srejonkhan.github.io/sms-bridge/providers) for a vendor implemented in your process
* [Contributing](https://srejonkhan.github.io/sms-bridge/contributing)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
