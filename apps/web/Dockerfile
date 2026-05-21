FROM node:20.18-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/shared-utils/package.json packages/shared-utils/
RUN npm install --workspaces

FROM node:20.18-alpine AS build
WORKDIR /repo
COPY --from=deps /repo /repo
COPY packages packages
COPY apps/web apps/web
RUN npm run build -w @kaufbau/web

FROM nginx:1.27-alpine AS runtime
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
COPY infra/docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
