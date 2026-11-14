# syntax=docker/dockerfile:1
# Build context = thư mục gốc monorepo:
#   docker build -f apps/backend/Dockerfile .

# ---------- Base: pnpm + manifest của workspace ----------
FROM node:24-bookworm-slim AS base
RUN npm install -g pnpm@11.25.0
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/

# ---------- Build: shared (types) → backend ----------
FROM base AS build
RUN pnpm install --frozen-lockfile --filter "@mytiktok/backend..."
COPY packages/shared packages/shared
COPY apps/backend apps/backend
RUN pnpm --filter "@mytiktok/backend..." build

# ---------- Chỉ dependencies production ----------
# @mytiktok/shared là devDependency chỉ chứa type nên không có trong image chạy thật.
FROM base AS prod-deps
RUN pnpm install --frozen-lockfile --prod --filter "@mytiktok/backend"

# ---------- Runtime: Node 24 + python3 + yt-dlp + ffmpeg ----------
FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    PORT=3000 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-pip ffmpeg ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# Luôn cài yt-dlp mới nhất lúc build. TikTok đổi API thường xuyên → rebuild để cập nhật:
#   docker compose build --build-arg YTDLP_REFRESH=$(date +%s) backend
# curl-cffi cần cho tính năng giả lập trình duyệt (--impersonate) mà extractor TikTok sử dụng.
ARG YTDLP_REFRESH=0
RUN echo "yt-dlp refresh: ${YTDLP_REFRESH}" \
 && pip3 install -U "yt-dlp[default,curl-cffi]" --break-system-packages \
 && yt-dlp --version

# Giữ nguyên cấu trúc workspace để symlink của pnpm (apps/backend/node_modules → ../../node_modules/.pnpm) hoạt động
WORKDIR /app
COPY --from=prod-deps /repo/node_modules ./node_modules
COPY --from=prod-deps /repo/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=build /repo/apps/backend/package.json ./apps/backend/
COPY --from=build /repo/apps/backend/dist ./apps/backend/dist

WORKDIR /app/apps/backend
USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
