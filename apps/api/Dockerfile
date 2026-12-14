FROM node:26-alpine AS build

WORKDIR /repo

RUN npm install --global pnpm@12.27.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./

COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm --filter @cartera-al-dia/api --prod deploy /prod/api

RUN test -f /prod/api/dist/server.js

FROM node:26-alpine AS runner

ENV NODE_ENV=production

WORKDIR /app

COPY --from=build --chown=node:node /prod/api ./

USER node

EXPOSE 3000

CMD ["node", "dist/server.js"]