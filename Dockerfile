# Builds this fork on top of the official 2.1.0 image, replacing only the
# compiled app; Node, runtime deps, entrypoint and cmd stay the official ones.
ARG BASE_IMAGE=docker.io/radrootllc/karaoke-eternal:2.1.0@sha256:9d108cda75f96bbbd8036176f95ffa8738a99452e89812d70904d809801226b6

# output is plain JS/CSS, so build once on the native platform
FROM --platform=$BUILDPLATFORM ${BASE_IMAGE} AS build

# shown in the app's About panel and by --version
ARG KE_VERSION=2.1.0-lang.dev

WORKDIR /src
COPY package.json package-lock.json ./
# the base image sets NODE_ENV=production, which would skip devDependencies
RUN npm ci --include=dev --no-audit --no-fund

COPY . .
RUN npm pkg set version="${KE_VERSION}" \
  && npm run build \
  && test -f build/server/main.js \
  && test -f build/server/lib/schemas/008-media-language.sql \
  && test -f build/client/index.html

FROM ${BASE_IMAGE}

ARG KE_VERSION=2.1.0-lang.dev
ARG APP_DIR=/opt/.npm-global/lib/node_modules/karaoke-eternal

RUN rm -rf "${APP_DIR}/build" "${APP_DIR}/assets"
COPY --from=build /src/build/client ${APP_DIR}/build/client
COPY --from=build /src/build/server ${APP_DIR}/build/server
COPY --from=build /src/build/shared ${APP_DIR}/build/shared
COPY --from=build /src/assets ${APP_DIR}/assets
COPY --from=build /src/package.json ${APP_DIR}/package.json
# the bin symlink in the base image points at main.js, which must stay executable
RUN chmod 755 "${APP_DIR}/build/server/main.js" \
  && karaoke-eternal-server --version

LABEL org.opencontainers.image.title="karaoke-eternal (language fork)" \
  org.opencontainers.image.description="Karaoke Eternal with per-song language metadata, filter and sort" \
  org.opencontainers.image.version="${KE_VERSION}" \
  org.opencontainers.image.licenses="ISC"
