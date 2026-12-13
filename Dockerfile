ARG NODE_VERSION=26.13.1

FROM node:${NODE_VERSION}-bookworm-slim AS base

WORKDIR /workspace

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        openssl \
        ca-certificates \
    && rm -rf /var/lib/apt/lists/*


FROM base AS tooling

ARG PNPM_VERSION=10.33.0

RUN npm install --global pnpm@${PNPM_VERSION}


FROM tooling AS manifests

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

COPY apps/api/package.json ./apps/api/package.json

COPY apps/web/package.json ./apps/web/package.json


FROM manifests AS dependencies

RUN pnpm install --frozen-lockfile


FROM dependencies AS api-build

COPY apps/api ./apps/api

RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build \
    pnpm build:api

RUN test -f apps/api/dist/main.js


FROM manifests AS api-production-dependencies

RUN pnpm --filter ./apps/api... install \
    --prod \
    --frozen-lockfile


FROM base AS api-runtime

ENV NODE_ENV=production

COPY --from=api-production-dependencies \
    /workspace/node_modules \
    ./node_modules

COPY --from=api-production-dependencies \
    /workspace/apps/api/node_modules \
    ./apps/api/node_modules

COPY --from=api-build \
    /workspace/apps/api/package.json \
    ./apps/api/package.json

COPY --from=api-build \
    /workspace/apps/api/dist \
    ./apps/api/dist

WORKDIR /workspace/apps/api

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]


FROM tooling AS migration-runtime

ENV NODE_ENV=production

COPY --from=dependencies --chown=node:node \
    /workspace \
    /workspace

COPY --chown=node:node \
    apps/api/prisma \
    ./apps/api/prisma

COPY --chown=node:node \
    apps/api/prisma.config.ts \
    ./apps/api/prisma.config.ts

WORKDIR /workspace/apps/api

USER node

RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build \
    pnpm exec prisma version

CMD ["pnpm", "exec", "prisma", "migrate", "deploy"]


FROM dependencies AS web-build

COPY apps/web ./apps/web

ENV VITE_API_BASE_URL=/api

RUN pnpm build:web

RUN test -f apps/web/dist/index.html


FROM nginx/nginx-unprivileged:stable-alpine AS web-runtime

COPY infrastructure/nginx/default.conf \
    /etc/nginx/conf.d/default.conf

COPY --from=web-build \
    /workspace/apps/web/dist \
    /usr/share/nginx/html

EXPOSE 8080