"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface ReleaseChange {
  version: string;
  tag: string;
  name: string;
  notes: string;
  publishedAt: string | null;
  url: string;
}

interface CheckResult {
  current: string;
  latest: ReleaseChange | null;
  changes: ReleaseChange[];
  mode: "docker" | "manual";
}

export function AutoUpdateCheck({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  const isSkippedPage = pathname === "/login" || pathname === "/settings/updates";
  const [result, setResult] = useState<CheckResult | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!enabled || isSkippedPage) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/update/check");
        if (!res.ok) return;
        const data = (await res.json()) as CheckResult;
        if (!cancelled && data.latest) setResult(data);
      } catch {
        // Quiet background courtesy check — never disrupt the user on failure.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, isSkippedPage]);

  if (!result?.latest || dismissed || isSkippedPage) return null;

  return (
    <div
      role="status"
      className="card fixed right-4 bottom-4 z-40 w-80 max-w-[calc(100vw-2rem)] p-4 shadow-xl"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Budgie v{result.latest.version} is available</p>
          <p className="mt-0.5 text-xs text-slate-500">You&apos;re on v{result.current}.</p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss update notice"
          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/5 dark:hover:text-slate-200"
        >
          ✕
        </button>
      </div>
      <Link
        href="/settings/updates"
        className="mt-3 inline-block rounded-full bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-700"
      >
        View in Settings
      </Link>
    </div>
  );
}
