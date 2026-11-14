import { useState } from 'react'
import { downloadUrl } from '../lib/api.ts'
import { codecLabel, formatBytes, formatDuration, qualityLabel } from '../lib/format.ts'
import type { ResolveResult } from '../lib/types.ts'

interface Props {
  video: ResolveResult
  /** Link người dùng đã nhập – backend dùng lại để tải */
  sourceUrl: string
}

export function VideoCard({ video, sourceUrl }: Props) {
  const initial = video.formats.find((f) => f.recommended) ?? video.formats[0]
  const [formatId, setFormatId] = useState(initial?.formatId ?? '')
  const [thumbFailed, setThumbFailed] = useState(false)
  const [started, setStarted] = useState(false)

  const selected = video.formats.find((f) => f.formatId === formatId)
  const duration = formatDuration(video.duration)
  // Bản H.264 tốt nhất – gắn nhãn "Tương thích mọi máy" khi bản nét nhất là HEVC
  const compatibleId = initial?.codec === 'h264' ? null : video.formats.find((f) => f.codec === 'h264')?.formatId

  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
      <div className="flex gap-4 p-4">
        <div className="relative aspect-[9/16] w-24 shrink-0 overflow-hidden rounded-2xl bg-zinc-200 sm:w-28 dark:bg-zinc-800">
          {video.thumbnail && !thumbFailed ? (
            <img
              src={video.thumbnail}
              alt=""
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setThumbFailed(true)}
              className="size-full object-cover"
            />
          ) : (
            <div className="grid size-full place-items-center text-2xl text-zinc-400">▶</div>
          )}
          {duration && (
            <span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-medium text-white tabular-nums">
              {duration}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 py-0.5">
          <h2 className="line-clamp-3 text-[15px] leading-snug font-semibold break-words">{video.title}</h2>
          <p className="mt-2 truncate text-sm text-zinc-500">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">@{video.author}</span>
            {video.authorName && video.authorName !== video.author && <> · {video.authorName}</>}
          </p>
          {duration && <p className="mt-1 text-sm text-zinc-500">Thời lượng: {duration}</p>}
        </div>
      </div>

      <fieldset className="border-t border-zinc-100 px-4 pt-3 pb-1 dark:border-zinc-800">
        <legend className="sr-only">Chọn chất lượng</legend>
        <p className="mb-2 text-xs font-semibold tracking-wide text-zinc-500 uppercase">Chất lượng</p>
        <div className="space-y-2">
          {video.formats.map((f) => {
            const size = formatBytes(f.filesize)
            const active = f.formatId === formatId
            return (
              <label
                key={f.formatId}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 ring-1 transition ${
                  active
                    ? 'bg-brand/5 ring-2 ring-brand'
                    : 'ring-zinc-200 hover:bg-zinc-50 dark:ring-zinc-800 dark:hover:bg-zinc-800/50'
                }`}
              >
                <input
                  type="radio"
                  name="format"
                  value={f.formatId}
                  checked={active}
                  onChange={() => {
                    setFormatId(f.formatId)
                    setStarted(false)
                  }}
                  className="size-4 accent-brand"
                />
                <span className="flex flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold tabular-nums">{qualityLabel(f)}</span>
                  <span className="text-sm text-zinc-500">{codecLabel(f.codec)}</span>
                  {f.recommended && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                      Nét nhất
                    </span>
                  )}
                  {f.formatId === compatibleId && (
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
                      Tương thích mọi máy
                    </span>
                  )}
                </span>
                {size && <span className="text-sm text-zinc-500 tabular-nums">{size}</span>}
              </label>
            )
          })}
        </div>
        {selected?.codec === 'h265' && (
          <p className="mt-2 px-1 text-xs text-amber-700 dark:text-amber-400">
            HEVC phát tốt trên iPhone, Mac và đa số Android. Nếu không mở được trên Windows/Firefox, hãy chọn bản H.264.
          </p>
        )}
      </fieldset>

      <div className="p-4">
        {/* Dùng thẻ <a> để trình duyệt tự tải (backend trả Content-Disposition: attachment) */}
        <a
          href={formatId ? downloadUrl(sourceUrl, formatId) : undefined}
          download
          onClick={() => setStarted(true)}
          aria-disabled={!formatId}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 px-4 py-3.5 text-base font-semibold text-white transition hover:bg-zinc-800 active:scale-[0.99] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" />
          </svg>
          Tải không logo
        </a>
        {started && (
          <p className="mt-3 text-center text-sm text-zinc-500" role="status">
            Đang tải… trình duyệt sẽ tự lưu file, có thể mất vài giây để bắt đầu.
          </p>
        )}
      </div>
    </article>
  )
}
