import { useRef, useState, type FormEvent } from 'react'

interface Props {
  value: string
  loading: boolean
  onChange: (value: string) => void
  onSubmit: (value: string) => void
}

export function UrlForm({ value, loading, onChange, onSubmit }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [pasteHint, setPasteHint] = useState<string | null>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit(value)
  }

  const handlePaste = async () => {
    setPasteHint(null)
    try {
      if (!navigator.clipboard?.readText) throw new Error('unsupported')
      const text = (await navigator.clipboard.readText()).trim()
      if (!text) {
        setPasteHint('Bộ nhớ tạm đang trống.')
        return
      }
      onChange(text)
      // Dán link TikTok → tự lấy video luôn
      if (/tiktok\.com/i.test(text)) onSubmit(text)
    } catch {
      setPasteHint('Trình duyệt không cho đọc bộ nhớ tạm. Hãy nhấn giữ vào ô nhập và chọn "Dán".')
      inputRef.current?.focus()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label htmlFor="tiktok-url" className="sr-only">
        Link video TikTok
      </label>
      <div className="flex items-center gap-2 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-zinc-200 focus-within:ring-2 focus-within:ring-brand dark:bg-zinc-900 dark:ring-zinc-800">
        <input
          ref={inputRef}
          id="tiktok-url"
          type="text"
          inputMode="url"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Dán link video TikTok vào đây"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-zinc-400"
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange('')
              inputRef.current?.focus()
            }}
            className="rounded-xl px-2.5 py-2 text-sm text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Xoá link"
          >
            ✕
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePaste}
            className="shrink-0 rounded-xl bg-zinc-100 px-3.5 py-2.5 text-sm font-medium hover:bg-zinc-200 active:scale-95 dark:bg-zinc-800 dark:hover:bg-zinc-700"
          >
            Dán
          </button>
        )}
      </div>

      {pasteHint && <p className="px-1 text-sm text-zinc-500">{pasteHint}</p>}

      <button
        type="submit"
        disabled={loading || !value.trim()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 py-3.5 text-base font-semibold text-white shadow-lg shadow-brand/25 transition hover:bg-brand-strong active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
      >
        {loading && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {loading ? 'Đang lấy video…' : 'Lấy video'}
      </button>
    </form>
  )
}
