# Self-host

Docker Compose runs Redis, the API, two workers, and the balance pulse from `ghcr.io/srejonkhan/sms-bridge`. The image sends through BulkSMSBd, GreenWeb, and sandbox. Credentials and routing live in `configs.yaml`.

A provider class in your own application is not in this image. Use the [library](./library.md) for that, or add the vendor in this repository. See [Contributing](./contributing.md).

## Start

```bash
git clone https://github.com/SrejonKhan/sms-bridge.git
cd sms-bridge
cp configs.example.yaml configs.yaml
```

Edit `configs.yaml`. Each provider has `api_key`, `sender_ids`, and `base_url`. `routing` holds the strategy weights and prefix rules. Do not commit real keys.

```bash
docker compose up -d
docker compose logs api | grep "API Key"
```

The first start creates the database and a profile. That API key is the bearer token for the [HTTP API](./http-api.md).

- API: `http://localhost:3000`
- Health: `GET /health`
- Metrics: `GET /metrics`
- Dashboard: `http://localhost:3000/portal`

`docker compose down` stops the stack. SQLite stays in the `sqlite-data` volume.

## What is running

| Service | Role |
| --- | --- |
| API | HTTP API, dashboard, and one worker in that container. Port 3000 |
| Worker | Two more queue consumers |
| Pulse | Balance sync every 5 minutes (`PULSE_INTERVAL_MINUTES`) |
| Redis | Queue, balance, and health |

Compose sets `REDIS_URL` and `DB_PATH`. Override them in `docker-compose.yml` when the defaults are wrong.
