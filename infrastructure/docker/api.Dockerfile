FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@11.21.0 --activate
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/ui/package.json packages/ui/package.json
COPY packages/config/package.json packages/config/package.json
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY tsconfig.base.json ./
COPY apps/api apps/api
COPY apps/web apps/web
COPY apps/worker apps/worker
COPY packages packages
RUN pnpm --filter @stockflow/shared build && pnpm --filter @stockflow/ui build
RUN pnpm --filter @stockflow/api exec prisma generate
RUN pnpm -r build

FROM node:22-alpine
RUN corepack enable && corepack prepare pnpm@11.21.0 --activate
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app ./
EXPOSE 4004
CMD ["node", "apps/api/dist/index.js"]