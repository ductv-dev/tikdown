# syntax=docker/dockerfile:1
# Build context = thư mục gốc monorepo:
#   docker build -f apps/frontend/Dockerfile .

# ---------- Build: shared (types) → frontend ----------
FROM node:24-bookworm-slim AS build
RUN npm install -g pnpm@11.25.0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
RUN pnpm install --frozen-lockfile --filter "@mytiktok/frontend..."

COPY packages/shared packages/shared
COPY apps/frontend apps/frontend
# Bỏ trống = gọi /api cùng domain (nginx bên dưới sẽ proxy sang backend)
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL}
RUN pnpm --filter "@mytiktok/frontend..." build

# ---------- Serve tĩnh bằng nginx ----------
FROM nginx:stable-alpine
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
