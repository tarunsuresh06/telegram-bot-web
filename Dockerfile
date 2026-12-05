# The admin panel only. PostgreSQL and the bot run as separate services.
FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /src

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /src/node_modules ./node_modules
COPY . .
# Every page is rendered per request, so the build needs no database.
RUN pnpm build

FROM node:24-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    FILES_ROOT=/app \
    DATA_DIR=/app/data
WORKDIR /app

# The standalone server, its traced dependencies, and the static assets it serves.
COPY --from=build --chown=node:node /src/.next/standalone ./
COPY --from=build --chown=node:node /src/.next/static ./.next/static

# data/ is the bot's shared folder, mounted over this one. The node user has
# uid 1000, the same as the bot's app user, so both can write there.
# The process starts as root only long enough to give a mounted data volume to
# uid 1000. The entrypoint then runs the server as that user.
COPY scripts/docker-entrypoint.mjs /usr/local/bin/docker-entrypoint.mjs
RUN mkdir -p /app/data/qr /app/data/proofs && chown -R node:node /app/data

USER root
EXPOSE 3000
ENTRYPOINT ["node", "/usr/local/bin/docker-entrypoint.mjs"]
CMD ["server.js"]
