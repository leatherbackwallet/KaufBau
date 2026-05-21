FROM node:20.18-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/shared-utils/package.json packages/shared-utils/
RUN npm install --workspaces

FROM node:20.18-alpine AS build
WORKDIR /repo
COPY --from=deps /repo /repo
COPY packages packages
COPY apps/api apps/api
RUN npm run build -w @kaufbau/api

FROM node:20.18-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/node_modules ./node_modules
EXPOSE 4000
CMD ["node", "dist/index.js"]
