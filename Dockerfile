# Daleel: runs on any OS with Docker.
# The C++ sandbox (g++ + bubblewrap) is opt-in: build with --build-arg WITH_SANDBOX=1
# (see docker-compose.sandbox.yml). The default image does not run student code.
FROM node:22-bookworm-slim

ARG WITH_SANDBOX=0
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl util-linux coreutils \
 && if [ "$WITH_SANDBOX" = "1" ]; then apt-get install -y --no-install-recommends g++ bubblewrap; fi \
 && rm -rf /var/lib/apt/lists/* \
 && corepack enable

# Shared corepack cache so the unprivileged runtime user finds pnpm without downloading it at every start.
ENV COREPACK_HOME=/opt/corepack \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0

WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack prepare pnpm@10.34.6 --activate && pnpm install --frozen-lockfile

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Production build validates SESSION_SECRET; use a throwaway one here (the runtime secret is set by the entrypoint).
RUN SESSION_SECRET=$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))") pnpm build \
 && mkdir -p data && chown -R node:node /app/data /app/.next

# Defaults: zero-key recorded demo, no sandbox. Override with -e or docker-compose.yml.
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/app/data/daleel.db \
    DEMO_REPLAY=1 \
    RUNNER_PROVIDER=none

USER node
EXPOSE 3000
# Liveness only; /api/ready also checks the database.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1
ENTRYPOINT ["sh", "scripts/docker-entrypoint.sh"]