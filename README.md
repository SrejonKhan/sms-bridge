# sms-bridge

SMS gateway for applications that send through more than one provider. It accepts a message, chooses a provider, sends it, retries on failure, and keeps a record of what happened.

Run it as a service, or embed the `sms-bridge` package and register a provider with that vendor's own credentials and HTTP API. Runtime is [Bun](https://bun.sh).

## Docs

The guide lives in [`docs/`](docs/index.md). GitHub Pages publishes it at <https://srejonkhan.github.io/sms-bridge/>. `bun run docs` previews the site locally.

| Guide | |
| --- | --- |
| Self-host | [docs/self-host.md](docs/self-host.md) |
| Library | [docs/library.md](docs/library.md) |
| Custom providers | [docs/providers.md](docs/providers.md) |
| HTTP API | [docs/http-api.md](docs/http-api.md) |
| Contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Run it

**Self-host.** Pull `ghcr.io/srejonkhan/sms-bridge` and run `docker compose up -d`, or from a checkout use Bun 1.x and Redis. That process sends through BulkSMSBd, GreenWeb, and the sandbox provider.

**Library.** Install with npm, pnpm, yarn, or bun, then call `SMSBridge.send()` from a Bun process. A provider class in your application is registered on that instance. The stock server does not load it.

Source: <https://github.com/SrejonKhan/sms-bridge>
