# Telegram payment bot: admin panel

Staff use this panel to set up and run the shop that the Telegram bot sells from. It covers the welcome and status messages, plans and their groups, UPI accounts and QR images, proof images, support tickets, and staff accounts.

It is a Next.js app (App Router, Server Actions) with Tailwind and shadcn/ui.

## Services

The shop runs as separate services:

- **Bot**: the `telegram-bot` repo.
- **Admin panel**: this repo.
- **Private API**: the `telegram-backend` repo. The panel uses it for authentication and all shop operations.
- **PostgreSQL**: runs on its own, for example as a managed database or its own container. Only the backend and its administration commands connect to it.

The [private backend](../telegram-backend/README.md) owns PostgreSQL and media. The panel uses its authenticated API and exposes `/health/ready` for compatibility and dependency checks.

The panel manages UPI accounts and uploads QR and proof images through the backend. Existing staff-authenticated preview URLs retrieve media through that API. Configure MinIO and the optional legacy data mount on the [backend](../telegram-backend/README.md#media).

## Setup

Use [pnpm](https://pnpm.io). The version is pinned in `package.json`.

```sh
pnpm install
cp .env.example .env.local
```

Edit `.env.local`:

- `BACKEND_API_URL` and `PANEL_API_TOKEN`: the private API origin and its panel service credential. Staff and shop operations require the API.
- `SESSION_SECRET`: at least 32 characters, for example from `openssl rand -hex 32`. It signs the login cookie, so changing it signs everyone out.
- `BOT_USERNAME` (optional): shown in the `/groupid@<username>` hints. Defaults to `weekndsupport_bot`.
- `INSECURE_COOKIES` (optional): in production the login cookie is Secure, so browsers only send it over HTTPS or to `localhost`. Set `1` only to serve the panel over plain http on another address.

Apply the backend migrations and runtime grants, start the backend API, then:

```sh
pnpm dev
```

Open http://localhost:3000. The first visit asks for the first staff account. Setup then walks through messages, UPI, the first plan and proof images. Buyers are told the shop is not open until setup is finished.

## Docker

`docker-compose.yml` runs only the panel. Put the same variables in `.env`. Set `BACKEND_API_URL` and `PANEL_API_TOKEN` to reach the API over the private network. For a private backend listener on the Docker host, use `host.docker.internal` in the API origin.

```sh
docker compose up -d --build
```

- The panel listens on port 8080. Set `WEB_PORT` to change it.

## Data rules shared with the bot

The bot is written in Python. The panel writes data the way the bot does:

- Timestamps are text in Python's `isoformat()` form, for example `2026-12-05T09:30:15.123000+00:00`. Use `pyIsoNow()` from `src/lib/py.ts`, not `toISOString()`.
- Flags such as `is_active` are the integers 0 and 1.
- Text limits count characters the way Python does (code points), and trimming follows Python's `str.strip()`.
- Staff passwords use the same `pbkdf2_sha256$200000$<salt>$<digest>` format as the old panel, so existing accounts keep working.

## Tests

Run `pnpm test:unit`, `pnpm typecheck` and `pnpm build`.

For browser E2E, provision an empty loopback PostgreSQL database named
`*_e2e` and a disposable MinIO bucket. Set `E2E_DATABASE_URL` to the fixture
owner URL and `TEST_MIGRATION_PYTHON` to the installed backend interpreter.
Run `node test/e2e/prepare.mjs` to migrate it through `0005`. Start the
backend against that fixture with its own runtime login and MinIO settings.
Set `BACKEND_API_URL` and the matching `PANEL_API_TOKEN` for Playwright. Run
`pnpm exec playwright install chromium` and `pnpm test:e2e`. The tests build
and launch the standalone panel and validate stored object references and
authenticated image bytes. Set `E2E_BROWSER_CHANNEL=chrome` to use installed
Chrome. Use a fresh database for each run.

## Layout

- `src/app/`: pages and their Server Actions. `(console)/` holds the signed-in pages, `onboarding/` the setup wizard, and `media/` the gated image routes.
- `src/lib/data/`: private API calls, one file per area.
- `src/lib/auth/`: session cookies and `gate()`. Every page, action and image route calls `gate()` to decide who may see it.
- `src/lib/forms.ts`: form parsing and the error messages staff see.
- `src/lib/uploads.ts`: image validation and backend media requests.
- `src/components/`: shared UI. `ui/` holds the shadcn/ui components.
