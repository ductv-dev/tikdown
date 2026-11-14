# TikTok Downloader

Tải video TikTok **không logo** cho mục đích cá nhân. Monorepo dùng **pnpm workspaces**:

| Package | Thư mục | Công nghệ | Vai trò |
| --- | --- | --- | --- |
| `@mytiktok/backend` | [`apps/backend/`](apps/backend/) | NestJS 12 · TypeScript · yt-dlp | API lấy thông tin video và stream file mp4 |
| `@mytiktok/frontend` | [`apps/frontend/`](apps/frontend/) | React 19 · Vite 8 · Tailwind CSS 4 | Giao diện 1 trang, mobile-first, tiếng Việt |
| `@mytiktok/shared` | [`packages/shared/`](packages/shared/) | TypeScript | Type dùng chung (hợp đồng API) giữa backend và frontend |

```
mytiktok/
├── apps/
│   ├── backend/          # NestJS API (+ Dockerfile)
│   └── frontend/         # React SPA (+ Dockerfile, nginx.conf, vercel.json)
├── packages/
│   └── shared/           # ResolveResult, VideoFormat, HealthResponse, ApiErrorResponse…
├── package.json          # script chung cho cả workspace
├── pnpm-workspace.yaml
├── pnpm-lock.yaml        # 1 lockfile duy nhất
├── docker-compose.yml
└── render.yaml
```

> ⚠️ Chỉ dùng cho mục đích cá nhân. Tôn trọng bản quyền của tác giả và Điều khoản sử dụng của TikTok.

## Mục lục

- [Cách hoạt động](#cách-hoạt-động)
- [Chạy local (không Docker)](#chạy-local-không-docker)
- [Chạy bằng Docker](#chạy-bằng-docker)
- [API](#api)
- [Biến môi trường](#biến-môi-trường)
- [Deploy: Render (backend) + Vercel (frontend)](#deploy-render-backend--vercel-frontend)
- [Cập nhật yt-dlp](#cập-nhật-yt-dlp)
- [Khi TikTok chặn IP: cookies / proxy](#khi-tiktok-chặn-ip-cookies--proxy)
- [Ghi chú kỹ thuật](#ghi-chú-kỹ-thuật)

## Cách hoạt động

```
Trình duyệt ──POST /api/resolve──▶ NestJS ──execFile──▶ yt-dlp -J --no-warnings --no-playlist <url>
           ◀── thông tin + danh sách chất lượng ──┘

Trình duyệt ──<a href="/api/download?url=…&formatId=…">──▶ NestJS ──spawn──▶ yt-dlp -f <id> -o - <url>
           ◀──────────── stream mp4 (stdout → response, không ghi ra đĩa) ────────────┘
```

- Bản video lấy từ web TikTok vốn **không có logo**. Backend vẫn lọc bỏ mọi format có chữ `watermark` cho chắc.
- Mặc định chọn **bản nét nhất**. Với video mới, TikTok thường chỉ có 1080p ở dạng **HEVC (H.265)**, còn H.264 tối đa 720p. File HEVC có tag `hvc1` nên phát được trên iPhone, Mac và đa số Android. Bản **H.264** tốt nhất được gắn nhãn "Tương thích mọi máy" cho Windows chưa cài HEVC Video Extension, Firefox hoặc Android đời cũ.
- Kết quả resolve được cache 10 phút theo video id. Link rút gọn `vm.`/`vt.` cũng trúng cache.

## Chạy local (không Docker)

### Yêu cầu

- Node.js **22+** (khuyến nghị 24 LTS)
- **pnpm 11**: `npm install -g pnpm@11` (hoặc `corepack enable`, phiên bản được ghim trong `packageManager` ở `package.json` gốc)
- Python 3.10+ và **yt-dlp**. ffmpeg không bắt buộc vì video TikTok là file mp4 liền (có sẵn tiếng), không cần ghép.

Cài yt-dlp (chọn 1 cách):

```bash
# macOS
brew install yt-dlp

# Mọi hệ điều hành (khuyên dùng – có kèm curl-cffi cho tính năng giả lập trình duyệt)
pipx install "yt-dlp[default,curl-cffi]"
# hoặc
python3 -m pip install -U "yt-dlp[default,curl-cffi]"

yt-dlp --version
```

### Chạy dev

Mọi lệnh chạy từ **thư mục gốc**:

```bash
pnpm install                                      # cài cho cả workspace (1 lần)
cp apps/backend/.env.example apps/backend/.env    # chỉnh nếu cần
cp apps/frontend/.env.example apps/frontend/.env  # VITE_API_URL để trống khi dev

pnpm dev        # build shared rồi chạy song song backend (:3000) + frontend (:5173) + shared --watch
```

Hoặc chạy riêng từng app: `pnpm dev:backend`, `pnpm dev:frontend`.

Frontend dev: <http://localhost:5173> (Vite proxy `/api` → `http://localhost:3000`).

### Script ở thư mục gốc

| Lệnh | Việc làm |
| --- | --- |
| `pnpm dev` | Chạy cả backend, frontend và shared ở chế độ watch |
| `pnpm build` | Build theo thứ tự phụ thuộc: shared → backend, frontend |
| `pnpm test` | Unit test (vitest) |
| `pnpm typecheck` | Kiểm tra type toàn bộ workspace |
| `pnpm docker:up` / `pnpm docker:down` | Chạy / tắt bằng Docker Compose |

Chạy lệnh cho 1 package: `pnpm --filter @mytiktok/backend <lệnh>`. Thêm thư viện: `pnpm --filter @mytiktok/frontend add <tên>`.

### Package `@mytiktok/shared`

- Chứa **type của API**. Khi đổi response thì chỉ sửa ở [`packages/shared/src/index.ts`](packages/shared/src/index.ts), backend và frontend báo lỗi type ngay nếu lệch nhau.
- Backend và frontend import bằng `import type`, nên code chạy thật không phụ thuộc vào package này (nó là `devDependency`, không có trong image production).
- Package được build ra `dist/` (`.d.ts`). `pnpm dev`, `pnpm build` và `pnpm typecheck` tự build nó trước.

## Chạy bằng Docker

```bash
docker compose up -d --build      # hoặc: pnpm docker:up
```

- Frontend (nginx): <http://localhost> (nginx proxy `/api` → backend)
- Backend: <http://localhost:3000/api/health>

Cả 2 Dockerfile dùng **thư mục gốc làm build context** để thấy được `packages/shared`. Khi build tay:

```bash
docker build -f apps/backend/Dockerfile -t mytiktok-backend .
docker build -f apps/frontend/Dockerfile -t mytiktok-frontend .
```

Image backend dùng Node 24 + python3 + ffmpeg, và cài **yt-dlp bản mới nhất lúc build** (`pip install -U "yt-dlp[default,curl-cffi]" --break-system-packages`). Image chỉ chứa dependency production của backend.

Truyền biến môi trường cho backend qua file `.env` ở thư mục gốc (Docker Compose tự đọc):

```bash
# ./.env
YTDLP_PROXY=http://user:pass@host:port
```

## API

### `POST /api/resolve`

```bash
curl -X POST http://localhost:3000/api/resolve \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://www.tiktok.com/@scout2015/video/6718335390845095173"}'
```

```jsonc
{
  "id": "6718335390845095173",
  "title": "Scramble up ur name & I’ll try to guess it😍❤️ …",
  "author": "scout2015",               // @username – dùng cho tên file
  "authorName": "Scout, Suki & Stella", // tên hiển thị
  "thumbnail": "https://p19-common-sign.tiktokcdn.com/…",
  "duration": 10,
  "webpageUrl": "https://www.tiktok.com/@scout2015/video/6718335390845095173",
  "formats": [
    { "formatId": "bytevc1_720p_1504834-0", "quality": 720, "height": 1280, "width": 720,
      "codec": "h265", "filesize": 2004627, "bitrate": 1504, "recommended": true },
    { "formatId": "h264_540p_2240963-0", "quality": 540, "height": 1024, "width": 576,
      "codec": "h264", "filesize": 2953029, "bitrate": 2240, "recommended": false }
  ]
}
```

`height` là chiều cao thực (video dọc "540p" có height 1024), còn `quality` là nhãn chất lượng để hiển thị.

Link được chấp nhận (kiểm tra bằng `new URL()`; link dán nguyên đoạn chia sẻ từ app cũng được):

- `https://www.tiktok.com/@user/video/<id>` (cả `tiktok.com`, `m.tiktok.com`)
- `https://vm.tiktok.com/<code>`, `https://vt.tiktok.com/<code>`, `https://www.tiktok.com/t/<code>`

### `GET /api/download?url=<tiktokUrl>&formatId=<id>`

Trả về `Content-Type: video/mp4` và `Content-Disposition: attachment; filename="<author>_<id>.mp4"`. File được stream trực tiếp từ stdout của yt-dlp, không lưu ra đĩa.

- Nếu `formatId` không còn tồn tại (TikTok đổi danh sách giữa 2 lần gọi), backend tự chuyển sang bản H.264 tốt nhất.
- Header chỉ được gửi khi đã nhận byte đầu tiên, nên nếu yt-dlp lỗi sớm client vẫn nhận JSON lỗi.
- Client ngắt kết nối thì tiến trình yt-dlp bị kill ngay.

### `GET /api/health`

```json
{ "status": "ok", "ytdlp": "2026.10.26" }
```

### Lỗi

Mọi lỗi trả về JSON `{ "message": "…" }` bằng tiếng Việt:

| HTTP | Ví dụ |
| --- | --- |
| 400 | Link sai, không phải tiktok.com, link trang cá nhân, bài đăng ảnh |
| 403 | Video riêng tư / cần đăng nhập |
| 404 | Video không tồn tại, đã xoá hoặc bị chặn theo vùng |
| 429 | Quá 10 request/phút/IP (đếm riêng cho từng endpoint) |
| 502 | TikTok chặn máy chủ, yt-dlp lỗi |
| 503 | Máy chủ bận (quá số tiến trình yt-dlp đồng thời), chưa cài yt-dlp |
| 504 | yt-dlp quá 30 giây |

## Biến môi trường

### Backend (`apps/backend/.env`)

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` | `3000` | Cổng HTTP |
| `CORS_ORIGIN` | _(trống = tắt CORS)_ | Origin frontend, ngăn cách bằng dấu phẩy, `*` = tất cả |
| `TRUST_PROXY` | `loopback` | Số proxy phía trước (`1` khi sau nginx/Render), để rate limit lấy đúng IP |
| `YTDLP_COOKIES_FILE` | | Đường dẫn file cookies → thêm `--cookies` |
| `YTDLP_PROXY` | | Proxy → thêm `--proxy` |
| `YTDLP_PATH` | `yt-dlp` | Đường dẫn binary yt-dlp |
| `YTDLP_RESOLVE_TIMEOUT_MS` | `30000` | Timeout resolve |
| `YTDLP_DOWNLOAD_START_TIMEOUT_MS` | `30000` | Thời gian chờ byte đầu tiên khi tải |
| `YTDLP_MAX_CONCURRENT` | `3` | Số tiến trình yt-dlp chạy cùng lúc |

### Frontend (`apps/frontend/.env`)

| Biến | Ý nghĩa |
| --- | --- |
| `VITE_API_URL` | Origin backend (**không** kèm `/api`), vd. `https://tiktok-downloader-api.onrender.com`. Bỏ trống = cùng domain |
| `VITE_PROXY_TARGET` | Chỉ dùng khi dev: nơi Vite proxy `/api` tới (mặc định `http://localhost:3000`) |

## Deploy: Render (backend) + Vercel (frontend)

### 1. Backend lên Render (free)

1. Đẩy repo lên GitHub/GitLab.
2. Render Dashboard → **New → Blueprint** → chọn repo. Render đọc [`render.yaml`](render.yaml) và tạo web service Docker `tiktok-downloader-api` (Dockerfile `apps/backend/Dockerfile`, context là gốc repo). Render chỉ deploy lại khi `apps/backend/`, `packages/shared/` hoặc lockfile thay đổi.
3. Điền `CORS_ORIGIN` (domain Vercel ở bước 2, có thể điền sau). `YTDLP_PROXY` và `YTDLP_COOKIES_FILE` để trống nếu chưa cần.
4. Đợi build xong, mở `https://<tên-service>.onrender.com/api/health`.

Lưu ý về gói free:

- Service **ngủ sau 15 phút** không có truy cập. Lần gọi đầu tiên sau đó mất khoảng 1 phút để khởi động (frontend đã có thông báo cho trường hợp này).
- RAM 512MB, nên mặc định chỉ chạy tối đa 2 tiến trình yt-dlp cùng lúc.
- Toàn bộ video đi qua server, nên tính vào băng thông của Render.
- IP datacenter của Render dễ bị TikTok chặn hơn IP nhà mạng. Xem [mục cookies/proxy](#khi-tiktok-chặn-ip-cookies--proxy).
- `TRUST_PROXY=1` dựa trên giả định có 1 proxy trước app. Render không công bố con số chính thức. Nếu thấy mọi người dùng bị rate limit chung, hãy log header `X-Forwarded-For` để kiểm tra và chỉnh lại.

### 2. Frontend lên Vercel

1. Vercel → **Add New → Project** → import repo.
2. **Root Directory**: `apps/frontend`. Lệnh cài và build đã khai báo sẵn trong [`apps/frontend/vercel.json`](apps/frontend/vercel.json): `pnpm install` cho cả workspace, rồi `pnpm --filter "@mytiktok/frontend..." build` (build shared trước, sau đó frontend). Không cần chỉnh gì thêm.
3. **Environment Variables**: `VITE_API_URL=https://<tên-service>.onrender.com`
4. Deploy. Sau đó quay lại Render đặt `CORS_ORIGIN=https://<tên-project>.vercel.app` (Render tự redeploy).

Nếu Vercel báo lỗi khi cài dependency do khác phiên bản pnpm, thêm biến môi trường `ENABLE_EXPERIMENTAL_COREPACK=1` để Vercel dùng đúng `pnpm@11.25.0` ghim trong `package.json` gốc.

Nút "Tải không logo" là thẻ `<a href>` trỏ thẳng sang domain Render. Trình duyệt vẫn tự tải nhờ header `Content-Disposition`, nên không cần CORS cho việc tải. CORS chỉ cần cho `POST /api/resolve`.

## Cập nhật yt-dlp

TikTok thay đổi thường xuyên. Khi tải bắt đầu lỗi hàng loạt, việc đầu tiên nên làm là **cập nhật yt-dlp**.

| Môi trường | Cách cập nhật |
| --- | --- |
| Local (pip/pipx) | `python3 -m pip install -U "yt-dlp[default,curl-cffi]"` hoặc `pipx upgrade yt-dlp` |
| Local (brew) | `brew upgrade yt-dlp` |
| Docker | `docker compose build --build-arg YTDLP_REFRESH=$(date +%s) backend && docker compose up -d` |
| Render | Dashboard → service → **Manual Deploy → Clear build cache & deploy** |

Kiểm tra version: `GET /api/health`.

Nếu bản stable chưa sửa lỗi, có thể thử bản nightly: `pip install -U --pre "yt-dlp[default,curl-cffi]"`. Trong Dockerfile thì thêm `--pre` vào lệnh `pip3 install`.

## Khi TikTok chặn IP: cookies / proxy

Dấu hiệu: API trả *"TikTok đang chặn máy chủ…"* hoặc *"TikTok đang giới hạn truy cập…"*, hoặc video công khai nào cũng báo không tồn tại.

Thử lần lượt:

1. **Cập nhật yt-dlp** (xem trên).
2. **Dùng cookies** của một tài khoản TikTok (nên dùng tài khoản phụ):
   - Đăng nhập tiktok.com trên trình duyệt, dùng extension xuất cookies dạng Netscape (vd. "Get cookies.txt LOCALLY"), lưu thành `cookies.txt`.
   - Hoặc: `yt-dlp --cookies-from-browser chrome --cookies cookies.txt --skip-download "https://www.tiktok.com/@scout2015/video/6718335390845095173"`
   - **Local**: `YTDLP_COOKIES_FILE=/đường/dẫn/cookies.txt`
   - **Docker**: đặt file vào `apps/backend/cookies.txt`, bỏ comment phần `volumes` trong `docker-compose.yml`, rồi đặt `YTDLP_COOKIES_FILE=/run/secrets/cookies.txt` trong `.env` ở thư mục gốc.
   - **Render**: service → **Environment → Secret Files** → thêm file `cookies.txt`, rồi đặt `YTDLP_COOKIES_FILE=/etc/secrets/cookies.txt`.
   - Backend copy cookies ra file tạm cho mỗi lần chạy, nên file gốc chỉ-đọc (như `/etc/secrets`) vẫn dùng được.
   - Cookies hết hạn sau một thời gian, khi đó cần xuất lại. **Không commit cookies vào git** (đã có trong `.gitignore`).
3. **Dùng proxy** (ưu tiên proxy residential, cùng quốc gia với nội dung muốn tải):
   `YTDLP_PROXY=http://user:pass@host:port` hoặc `socks5://host:1080`.
4. Lỗi *"Video không tồn tại, đã bị xoá hoặc bị chặn ở khu vực của máy chủ"* ứng với mã TikTok 10204, mà yt-dlp in là *"Your IP address is blocked from accessing this post"*. Thường là video thật sự không còn hoặc bị giới hạn theo quốc gia. Proxy ở quốc gia khác có thể giúp.

## Ghi chú kỹ thuật

- **An toàn khi gọi yt-dlp**: chỉ dùng `execFile` cho resolve và health, `spawn` cho download, đều với `shell: false` và mảng tham số. Không ghép chuỗi lệnh shell. URL luôn đứng sau `--`, chỉ nhận URL đã chuẩn hoá. `formatId` phải khớp `^[\w.-]{1,64}$`.
  Download dùng `spawn` thay vì `execFile` vì `execFile` gom toàn bộ stdout vào bộ nhớ (và kill tiến trình khi vượt `maxBuffer`), nên không stream được.
- **Rate limit**: `@nestjs/throttler`, 10 request/phút/IP, đếm riêng `/resolve` và `/download`. `/health` không bị giới hạn.
- **Tên file**: `Content-Disposition` có cả `filename="…"` (ASCII) và `filename*=UTF-8''…` (RFC 5987) cho tên có dấu hoặc emoji.
- **pnpm 11 `minimumReleaseAge`**: mặc định pnpm 11 không cài các bản vừa phát hành (để giảm rủi ro chuỗi cung ứng). Những bản được cho phép ngoại lệ nằm ở `minimumReleaseAgeExclude` trong `pnpm-workspace.yaml`.
- Cấu trúc backend:

```
apps/backend/src
├── main.ts / app.module.ts / config.ts / env.ts
├── common/        # AppException, filter lỗi → { message }, TtlCache
├── ytdlp/         # YtdlpService: execFile/spawn, cookies/proxy, phân loại lỗi
├── tiktok/        # TiktokModule: controller + service, kiểm tra URL, chọn format, tên file
└── health/        # GET /api/health
```
