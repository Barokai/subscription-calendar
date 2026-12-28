"use client";

import { useI18n } from "@/lib/i18n";

export default function UnauthorizedPage() {
  const { t } = useI18n();
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-950">
      <div className="bg-gray-900 rounded-2xl p-10 flex flex-col items-center gap-4 shadow-xl w-full max-w-sm text-center">
        <div className="text-4xl">🔒</div>
        <h1 className="text-xl font-bold text-white">{t.unauthorized.title}</h1>
        <p className="text-gray-400 text-sm">
          {t.unauthorized.message}
        </p>
        {/* Full page load on purpose: it starts a fresh sign-in. */}
        {/* oxlint-disable-next-line nextjs/no-html-link-for-pages */}
        <a
          href="/login"
          className="mt-2 text-sm text-blue-400 hover:text-blue-300 underline"
        >
          {t.unauthorized.retryLink}
        </a>
      </div>
    </main>
  );
}
