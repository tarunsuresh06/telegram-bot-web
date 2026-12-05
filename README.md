# Telegram payment bot: admin panel

Staff use this panel to set up and run the shop that the Telegram bot sells from. It covers the welcome and status messages, plans and their groups, UPI accounts and QR images, proof images, support tickets, and staff accounts.

It is a Next.js app (App Router, Server Actions) with Tailwind and shadcn/ui, and it reaches PostgreSQL through Drizzle ORM.

## Services

The shop runs as three separate services:

- **Bot**: the `telegram-bot` repo.
- **Admin panel**: this repo.
- **PostgreSQL**: runs on its own, for example as a managed database or its own container. The bot and the panel share one database.

The bot repo owns the database schema. The bot applies its Alembic migrations every time it starts. This panel never creates or changes tables. When the panel starts, it reads `alembic_version` and compares it with `EXPECTED_SCHEMA_REVISION` in `src/lib/db/revision.ts`. If they differ, the panel exits with a message, so start the bot first on a new database.

The two services also share the bot's `data/` folder. The panel saves UPI QR images in `data/qr/` and proof images in `data/proofs/`. The bot reads them from there and saves payment screenshots next to them. Paths are stored in the database relative to the bot's project folder, for example `data/qr/upi-1.png`. `FILES_ROOT` tells the panel where that folder is.

## Setup

Use [pnpm](https://pnpm.io). The version is pinned in `package.json`.

```sh
pnpm install
cp .env.example .env.local
```

Edit `.env.local`:

- `DATABASE_URL`: the bot's PostgreSQL database.
- `SESSION_SECRET`: at least 32 characters, for example from `openssl rand -hex 32`. It signs the login cookie, so changing it signs everyone out.
- `FILES_ROOT`: the bot's project folder, for example `../telegram-bot`. Images go in `$FILES_ROOT/data` unless `DATA_DIR` says otherwise.
- `BOT_TOKEN` (optional): the bot's token. Support replies and close notices are then sent the moment staff press the button. Without it they wait in the database and the bot sends them within about a minute.
- `BOT_USERNAME` (optional): shown in the `/groupid@<username>` hints. Defaults to `weekndsupport_bot`.
- `INSECURE_COOKIES` (optional): in production the login cookie is Secure, so browsers only send it over HTTPS or to `localhost`. Set `1` only to serve the panel over plain http on another address.

Start the bot once so the database is migrated, then:

```sh
pnpm dev
```

Open http://localhost:3000. The first visit asks for the first staff account. Setup then walks through messages, UPI, the first plan and proof images. Buyers are told the shop is not open until setup is finished.

## Docker

`docker-compose.yml` runs only the panel. Put the same variables in `.env`. If PostgreSQL runs on the same machine, use `host.docker.internal` as the host.

```sh
docker compose up -d --build
```

- The panel listens on port 8080. Set `WEB_PORT` to change it.
- The bot's `data/` folder is mounted at `/app/data`. The default is `../telegram-bot/data`. Set `BOT_DATA_DIR` if the bot's folder is elsewhere. The bot's container mounts the same folder.
- Both images run as uid 1000, so both can write to that folder.

The image sets `FILES_ROOT=/app`, the same as the bot's image, so stored paths resolve the same way in both containers.

## After the bot changes the schema

When the bot repo adds an Alembic revision:

1. Run the bot, or `uv run alembic upgrade head` in the bot repo, against a development database.
2. Run `pnpm db:pull`. It writes the introspected schema to `.drizzle-pull/`, which is not committed.
3. Copy the changes into `src/lib/db/schema.ts` by hand and update the data functions in `src/lib/data/`.
4. Set `EXPECTED_SCHEMA_REVISION` in `src/lib/db/revision.ts` to the new revision.
5. Rebuild `test/schema.sql` with `scripts/dump-test-schema.sh` (usage is in the script).

Deploy the bot first. Until the panel is updated it refuses to start against the new revision.

## Data rules shared with the bot

The bot is written in Python. The panel writes data the way the bot does:

- Timestamps are text in Python's `isoformat()` form, for example `2026-12-05T09:30:15.123000+00:00`. Use `pyIsoNow()` from `src/lib/py.ts`, not `toISOString()`.
- Flags such as `is_active` are the integers 0 and 1.
- Text limits count characters the way Python does (code points), and trimming follows Python's `str.strip()`.
- Staff passwords use the same `pbkdf2_sha256$200000$<salt>$<digest>` format as the old panel, so existing accounts keep working.

## Tests

```sh
pnpm lint
pnpm typecheck
pnpm test:unit
TEST_DATABASE_URL=postgresql://postgres:<password>@127.0.0.1:5432/telegram_bot_test pnpm test:db
pnpm test:e2e
```

- **Unit tests** need nothing else.
- **Database tests** create the database in `TEST_DATABASE_URL` if it is missing. Each test gets its own schema, loaded from `test/schema.sql`.
- **The end-to-end test** builds the app, starts the standalone server and drives a browser through setup and every page. It resets the database in `E2E_DATABASE_URL`, which defaults to `postgresql://postgres:pw@127.0.0.1:55432/telegram_bot_e2e`, and the name must end in `_e2e`. It needs Playwright's Chromium: `pnpm exec playwright install chromium`.

## Layout

- `src/app/`: pages and their Server Actions. `(console)/` holds the signed-in pages, `onboarding/` the setup wizard, and `media/` the gated image routes.
- `src/lib/data/`: database reads and writes, one file per area.
- `src/lib/auth/`: password hashing, the session cookie, and `gate()`. Every page, action and image route calls `gate()` to decide who may see it.
- `src/lib/forms.ts`: form parsing and the error messages staff see.
- `src/lib/uploads.ts`: image checks and the shared `data/` folder.
- `src/lib/telegram.ts`: sends support replies directly when `BOT_TOKEN` is set.
- `src/components/`: shared UI. `ui/` holds the shadcn/ui components.
