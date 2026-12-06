# syntax=docker/dockerfile:1.7
# Kedai Madya web: multi-stage build for a self-hosted server.
# Debian (glibc) on purpose: @libsql/client and the Claude Agent SDK ship native glibc binaries
# as optional dependencies, which must be installed on the build platform inside Docker.

ARG NODE_IMAGE=node:22-bookworm-slim

# ---------- deps: install every dependency (optional ones included) ----------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# No --omit=optional: the linux-x64/arm64 native packages are optional dependencies.
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# ---------- builder: next build (standalone) + bundle the maintenance scripts ----------
FROM ${NODE_IMAGE} AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# A throwaway database for anything the build touches; the real one lives in the /app/data volume.
ENV DATABASE_URL=file:/tmp/build/madya.db \
    UPLOAD_DIR=/tmp/build/uploads \
    SKIP_MIGRATE=1
RUN mkdir -p /tmp/build data && npm run build
# Bundle scripts/*.ts into plain ESM so the runner can run them with `node` (no tsx in the image).
# Only the native libSQL client stays external; it is resolved from /app/node_modules at runtime.
RUN npx esbuild scripts/seed.ts scripts/migrate.ts scripts/create-user.ts \
      --bundle --platform=node --format=esm --target=node22 \
      --outdir=dist-scripts --out-extension:.js=.mjs \
      --external:@libsql/client --external:libsql \
      "--banner:js=import { createRequire as __madyaRequire } from 'node:module'; const require = __madyaRequire(import.meta.url);"

# ---------- runner: minimal production image ----------
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/app/data/madya.db \
    UPLOAD_DIR=/app/data/uploads \
    MIGRATIONS_DIR=/app/drizzle \
    SEED_DIR=/app/seed \
    HOME=/home/node \
    AGENT_HOME=/app/data/agent

# ca-certificates for outbound HTTPS from native binaries (Claude Agent SDK, Supabase import),
# tini as PID 1 so signals reach node and zombie processes are reaped.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates tini \
 && rm -rf /var/lib/apt/lists/*

# The `node` user (uid 1000) already exists in the official image.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/drizzle ./drizzle
COPY --from=builder --chown=node:node /app/seed ./seed
COPY --from=builder --chown=node:node /app/dist-scripts ./dist-scripts
# Native and dynamically loaded packages the standalone trace can miss: copy them whole.
COPY --from=builder --chown=node:node /app/node_modules/@anthropic-ai ./node_modules/@anthropic-ai
COPY --from=builder --chown=node:node /app/node_modules/@libsql ./node_modules/@libsql
COPY --from=builder --chown=node:node /app/node_modules/libsql ./node_modules/libsql
COPY --from=builder --chown=node:node /app/node_modules/@neon-rs ./node_modules/@neon-rs
COPY --from=builder --chown=node:node /app/node_modules/detect-libc ./node_modules/detect-libc
COPY --from=builder --chown=node:node /app/node_modules/js-base64 ./node_modules/js-base64
COPY --from=builder --chown=node:node /app/node_modules/promise-limit ./node_modules/promise-limit
COPY --from=builder --chown=node:node /app/node_modules/ws ./node_modules/ws
COPY --chown=node:node docker/entrypoint.sh docker/healthcheck.mjs docker/backup.mjs ./docker/
# Strip CRLF in case the repo was checked out on Windows, then make the entrypoint executable.
RUN sed -i 's/\r$//' ./docker/entrypoint.sh && chmod +x ./docker/entrypoint.sh \
 && mkdir -p /app/data/uploads /home/node \
 && chown -R node:node /app/data /home/node

USER node
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD ["node", "/app/docker/healthcheck.mjs"]
ENTRYPOINT ["/usr/bin/tini", "--", "/app/docker/entrypoint.sh"]
CMD ["node", "server.js"]
