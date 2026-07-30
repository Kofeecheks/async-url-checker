# syntax=docker/dockerfile:1.7

ARG NODE_VERSION=24.18.0

FROM node:${NODE_VERSION}-alpine AS dependencies
WORKDIR /workspace

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN --mount=type=cache,id=url-checker-api-build,target=/root/.npm npm ci

FROM dependencies AS build
COPY apps/api apps/api
RUN npm run build --workspace=@url-checker/api

FROM node:${NODE_VERSION}-alpine AS production
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN --mount=type=cache,id=url-checker-api-production,target=/root/.npm \
    npm ci --omit=dev --workspace=@url-checker/api --include-workspace-root=false

COPY --from=build --chown=node:node /workspace/apps/api/dist apps/api/dist

USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/jobs').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]

WORKDIR /app/apps/api
CMD ["node", "dist/main.js"]
