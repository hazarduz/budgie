"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="card w-full max-w-md space-y-4 p-6 text-center">
        <h1 className="text-xl font-bold tracking-tight">Something went wrong</h1>
        <p className="text-sm text-slate-500">
          An unexpected error occurred while loading this page.
        </p>
        {error.digest && (
          <p className="font-mono text-xs text-slate-400">Reference: {error.digest}</p>
        )}
        <div className="flex justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-slate-600 hover:bg-teal-50 dark:text-slate-300 dark:hover:bg-white/5"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
