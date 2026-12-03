FROM node:24.15.0-bookworm-slim AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG SOURCE_REVISION
ENV GITHUB_SHA=$SOURCE_REVISION
RUN pnpm build:hosted && pnpm build:server

FROM node:24.15.0-bookworm-slim
ARG SOURCE_REVISION
LABEL org.opencontainers.image.source="https://github.com/lapismd/lapis-maintenance" \
      org.opencontainers.image.revision=$SOURCE_REVISION
RUN apt-get update && apt-get install -y --no-install-recommends age ca-certificates rclone tini \
    && rm -rf /var/lib/apt/lists/* && install -d -o node -g node /data
WORKDIR /app
COPY --from=build /app/dist-hosted ./dist-hosted
COPY --from=build /app/dist-server ./dist-server
COPY LICENSE.md THIRD_PARTY.md ./
USER node
ENV NODE_ENV=production
EXPOSE 3005
ENTRYPOINT ["/usr/bin/tini", "--", "node", "--no-warnings"]
CMD ["/app/dist-server/app.mjs"]
