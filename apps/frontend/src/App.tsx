import { useRef, useState } from 'react'
import { ErrorAlert } from './components/ErrorAlert.tsx'
import { LoadingCard } from './components/LoadingCard.tsx'
import { UrlForm } from './components/UrlForm.tsx'
import { VideoCard } from './components/VideoCard.tsx'
import { ApiError, resolveVideo } from './lib/api.ts'
import type { ResolveResult } from './lib/types.ts'

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; video: ResolveResult; sourceUrl: string }
  | { status: 'error'; message: string }

export default function App() {
  const [url, setUrl] = useState('')
  const [state, setState] = useState<State>({ status: 'idle' })
  const abortRef = useRef<AbortController | null>(null)

  const handleSubmit = async (value: string) => {
    const input = value.trim()
    if (!input) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setState({ status: 'loading' })

    try {
      const video = await resolveVideo(input, controller.signal)
      setState({ status: 'success', video, sourceUrl: video.webpageUrl || input })
    } catch (err) {
      if (controller.signal.aborted) return
      setState({
        status: 'error',
        message: err instanceof ApiError ? err.message : 'Đã có lỗi không mong muốn, vui lòng thử lại.',
      })
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mb-6 text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-zinc-900 shadow-lg dark:bg-zinc-800">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" className="text-brand" stroke="currentColor" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Tải video TikTok</h1>
        <p className="mt-1 text-sm text-zinc-500">Không logo · Chất lượng gốc · Miễn phí</p>
      </header>

      <main className="flex-1 space-y-4">
        <UrlForm value={url} loading={state.status === 'loading'} onChange={setUrl} onSubmit={handleSubmit} />

        {state.status === 'loading' && <LoadingCard />}
        {state.status === 'error' && <ErrorAlert message={state.message} onRetry={() => handleSubmit(url)} />}
        {state.status === 'success' && (
          <VideoCard key={state.video.id} video={state.video} sourceUrl={state.sourceUrl} />
        )}

        {state.status === 'idle' && (
          <ol className="space-y-2 rounded-3xl bg-white/60 p-4 text-sm text-zinc-600 ring-1 ring-zinc-200 dark:bg-zinc-900/60 dark:text-zinc-400 dark:ring-zinc-800">
            <li><b className="text-zinc-900 dark:text-zinc-100">1.</b> Mở TikTok, bấm <b>Chia sẻ</b> → <b>Sao chép liên kết</b>.</li>
            <li><b className="text-zinc-900 dark:text-zinc-100">2.</b> Bấm <b>Dán</b> ở trên (hoặc dán thủ công) rồi <b>Lấy video</b>.</li>
            <li><b className="text-zinc-900 dark:text-zinc-100">3.</b> Chọn chất lượng và bấm <b>Tải không logo</b>.</li>
          </ol>
        )}
      </main>

      <footer className="mt-8 text-center text-xs text-zinc-400">
        Chỉ dùng cho mục đích cá nhân. Hãy tôn trọng bản quyền của tác giả.
      </footer>
    </div>
  )
}
