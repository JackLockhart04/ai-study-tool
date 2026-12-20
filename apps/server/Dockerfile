FROM node:24-alpine AS build

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@9.4.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile

COPY apps/server apps/server
COPY packages/shared packages/shared

RUN pnpm --filter @ai-study-tool/server... build
RUN pnpm --filter @ai-study-tool/server deploy --prod /app

FROM node:24-alpine AS runtime

ARG RENDER_GIT_COMMIT=unknown

LABEL org.opencontainers.image.revision="${RENDER_GIT_COMMIT}"
LABEL org.opencontainers.image.source="https://github.com/JackLockhart04/ai-study-tool"

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

WORKDIR /app

COPY --from=build --chown=node:node /app ./

RUN mkdir -p /data/attachments && chown -R node:node /data

USER node

EXPOSE 3000

CMD ["node", "dist/server.js"]
