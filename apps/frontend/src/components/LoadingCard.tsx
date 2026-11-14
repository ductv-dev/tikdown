import { useEffect, useState } from 'react'

export function LoadingCard() {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800" aria-busy="true">
      <div className="flex animate-pulse gap-4">
        <div className="aspect-[9/16] w-24 shrink-0 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        <div className="flex-1 space-y-3 py-1">
          <div className="h-4 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-4/5 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-3 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-zinc-500" role="status">
        {slow
          ? 'Máy chủ có thể đang khởi động (bản miễn phí mất tới ~1 phút cho lần đầu)…'
          : 'Đang lấy thông tin video…'}
      </p>
    </div>
  )
}
