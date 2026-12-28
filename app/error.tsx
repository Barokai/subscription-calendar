'use client'
 
import { useEffect } from 'react'
import { getErrorText } from '@/lib/error-text'
import { useI18n } from '@/lib/i18n'
 
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useI18n()
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.error('Application error:', error)
    }
  }, [error])
 
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[60vh]">
      <h2 className="text-2xl font-bold mb-4">{t.errorPage.title}</h2>
      <p className="text-red-800 mb-6 p-4 bg-red-100 rounded-lg">
        {getErrorText(error, t, t.errorPage.unknown)}
      </p>
      <button
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        onClick={() => reset()}
      >
        {t.errorPage.retryButton}
      </button>
      <div className="mt-8 text-sm text-gray-600 dark:text-gray-400">
        <p>{t.errorPage.hintsTitle}</p>
        <ul className="list-disc ml-6 mt-2">
          <li>{t.errorPage.hintRefresh}</li>
          <li>{t.errorPage.hintClearCache}</li>
        </ul>
      </div>
    </div>
  )
}
