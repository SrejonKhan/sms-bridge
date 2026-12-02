# sms-bridge

SMS gateway for applications that send through more than one provider. It accepts a message, chooses a provider, sends it, retries on failure, and keeps a record of what happened.

Two ways:

- **Library.** JavaScript or TypeScript on [Bun](https://bun.sh). Install the package and call `SMSBridge.send()`.
- **Self-host.** Run the HTTP API for every other language. Pull `ghcr.io/srejonkhan/sms-bridge`, mount a config file, and call `POST /v1/sms/send`.

## Docs

The guide lives in [`docs/`](docs/index.md). GitHub Pages publishes it at <https://srejonkhan.github.io/sms-bridge/>. `bun run docs` previews the site locally.

| Guide | |
| --- | --- |
| Self-host | [docs/self-host.md](docs/self-host.md) |
| HTTP API | [docs/http-api.md](docs/http-api.md) |
| Library | [docs/library.md](docs/library.md) |
| Custom providers | [docs/providers.md](docs/providers.md) |
| Contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |

Source: <https://github.com/SrejonKhan/sms-bridge>
