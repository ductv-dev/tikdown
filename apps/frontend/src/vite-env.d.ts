/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin của backend, vd. https://tiktok-api.onrender.com (không có /api). Bỏ trống = cùng domain. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
