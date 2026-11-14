interface Props {
  message: string
  onRetry?: () => void
}

export function ErrorAlert({ message, onRetry }: Props) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-900"
    >
      <span aria-hidden className="mt-0.5 text-base leading-none">⚠️</span>
      <div className="flex-1 space-y-2">
        <p>{message}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">
            Thử lại
          </button>
        )}
      </div>
    </div>
  )
}
