# sms-bridge

![sms-bridge — Open-source hexagonal SMS library](assets/banner.jpg)

`sms-bridge` accepts an SMS message, selects a provider, delivers the message, and records the result.

There are two integrations:

* **Library.** A Node.js or [Bun](https://bun.sh) application calls `SMSBridge.send()`.
* **Self-hosting.** Every other application runs the HTTP server and calls `POST /v1/sms/send`. Configuration is environment variables, usually supplied from a `.env` file next to the Compose file.

## Documentation

The guide is in [`docs/`](docs/index.md). GitHub Pages publishes it at <https://srejonkhan.github.io/sms-bridge/>. `bun run docs` serves it locally.

| Guide | |
| --- | --- |
| Self-hosting | [docs/self-host.md](docs/self-host.md) |
| HTTP API | [docs/http-api.md](docs/http-api.md) |
| Library | [docs/library.md](docs/library.md) |
| Better Auth | [docs/better-auth.md](docs/better-auth.md) |
| Custom providers | [docs/providers.md](docs/providers.md) |
| Contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |

Source: <https://github.com/SrejonKhan/sms-bridge>
