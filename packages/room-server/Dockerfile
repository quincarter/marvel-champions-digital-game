# The self-hosted room server's image (issue #1394). Build from the repository root:
#
#   docker build -f packages/room-server/Dockerfile --build-arg VERSION=1.6.0 -t mc-room-server .
#
# Stage 1 bundles the server (packages/room-server/scripts/build.mjs) into one file; stage 2 is Node and that file.
# The release workflow builds it for linux/amd64 and linux/arm64 (a Raspberry Pi) and pushes it to GHCR.

FROM node:24-alpine AS build
WORKDIR /src
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/sync-worker/package.json packages/sync-worker/
COPY packages/ui/package.json packages/ui/
COPY packages/room-admin/package.json packages/room-admin/
COPY packages/room-server/package.json packages/room-server/
# Scripts off: the root `prepare` script points git at the repo's hooks, and there is no git here.
RUN pnpm install --frozen-lockfile --ignore-scripts --filter @mc/room-server...
COPY packages/sync-worker packages/sync-worker
COPY packages/ui packages/ui
COPY packages/room-admin packages/room-admin
COPY packages/room-server packages/room-server
# The panel's tsconfig extends the root one, which its build reads.
COPY tsconfig.base.json ./
ARG VERSION=dev
# The service that confirms players' codes and accounts (src/official-service.ts); without it, only a name can be asked for.
ARG OFFICIAL_SERVICE_URL=
# The admin panel, then the server with the panel baked in.
RUN MC_ROOM_SERVER_VERSION="$VERSION" MC_OFFICIAL_SERVICE_URL="$OFFICIAL_SERVICE_URL" pnpm --filter "@mc/room-server..." build

FROM node:24-alpine
ARG VERSION=dev
LABEL org.opencontainers.image.title="Marvel Champions room server" \
      org.opencontainers.image.description="Run your own server for the game's online rooms" \
      org.opencontainers.image.source="https://github.com/quincarter/marvel-champions-digital-game" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later" \
      org.opencontainers.image.version="$VERSION"
# The admin port stays off unless ADMIN_PORT is set. Inside a container 127.0.0.1 could not be published at all.
# IN_CONTAINER: the setup then asks for the address players use, as the one it sees leads nowhere (src/main.ts).
ENV NODE_ENV=production IN_CONTAINER=true PORT=8787 HOST=0.0.0.0 ADMIN_HOST=0.0.0.0 DATA_DIR=/data
WORKDIR /app
# The server with a password only: dist/ also holds the desktop app's LAN server, which has none.
COPY --from=build /src/packages/room-server/dist/room-server.mjs* ./
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "room-server.mjs"]
