# Dispatch Center
Queue notifications with durable retry state, idempotency and optional webhook delivery.

## Run locally
Requires Node.js 22.13+ (24 recommended). The standalone HTTP service uses Node's SQLite and does not require npm dependencies.
1. Copy `.env.example` to `.env`.
2. Run `npm start`, then open http://127.0.0.1:3000.
3. Run `npm test` to exercise the domain and HTTP routes.



Set `APP_API_KEY` for bearer authentication before sharing the service. It binds to localhost by default. Configure an OpenAI-compatible provider using the server-side AI variables only where applicable. No provider keys are embedded. Keep the SQLite file on a persistent volume; do not commit it.

## API
- `POST /api/enqueue` — Queue notification. Example: `{"recipient": "sample@example.com", "channel": "email", "message": "Your report is ready.", "key": "notification-001"}`
- `POST /api/process` — Process batch. Example: `{"limit": 10}`
- `GET /api/queue` — Queue status. Example: `{}`
- `POST /api/requeue` — Retry failed notification. Example: `{"id": "paste-notification-id"}`

## Architecture
The domain module owns schema setup, input validation and workflows; the HTTP adapter handles JSON transport, authentication and safe errors. SQLite persists application state. The browser console exposes every documented workflow. Tests use isolated in-memory databases. Container configuration is included.

## Scope and deployment notes
SQLite queue with atomic claims; no Redis cluster. Default delivery is explicitly simulated. A configured webhook dispatches actual channel requests to your delivery adapter. At-least-once delivery requires downstream deduplication. Interrupted claims can be reset manually.
The standalone service is intended for local development and demonstration; public deployment requires TLS, individual authentication and authorization, monitoring, backups, rate limiting and environment-specific security review. Optional React/NestJS builds require package installation.


Run `npm run worker` in a second terminal to poll the service for due work. Stop it with Ctrl+C.

## Redis / BullMQ mode
Run `npm install`, `docker compose -f compose.redis.yaml up -d`, `npm run start:redis` and `npm run worker:redis` in separate terminals. This API uses BullMQ queues, concurrent distributed workers and exponential retries. The Redis API exposes the documented enqueue/schedule and queue/history operations; workers automatically claim due jobs, so there is no manual process/tick call. Use an API client; the standalone browser console is for SQLite mode. Redis mode requires separately installed dependencies and running Redis; no live Redis integration test was run here. Configure authenticated Redis and downstream idempotency for deployed use.
