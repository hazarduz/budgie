"use client";

import { useOptimistic, useTransition } from "react";
import clsx from "clsx";
import { toggleChristmasPurchased } from "@/lib/actions";
import { formatGBP } from "@/lib/format";
import { ChristmasEntryFormModal } from "@/components/ChristmasEntryFormModal";
import type { PlainChristmasEntry } from "@/lib/serialize";

export function ChristmasEntryRow({ entry }: { entry: PlainChristmasEntry }) {
  const [optimisticPurchased, setOptimisticPurchased] = useOptimistic(entry.purchased);
  const [, startTransition] = useTransition();

  function handleToggle(nextPurchased: boolean) {
    startTransition(async () => {
      setOptimisticPurchased(nextPurchased);
      await toggleChristmasPurchased(entry.id, nextPurchased);
    });
  }

  return (
    <div className="flex items-center gap-3 px-1 py-2.5">
      <input
        type="checkbox"
        checked={optimisticPurchased}
        onChange={(e) => handleToggle(e.target.checked)}
        aria-label={`Mark ${entry.item} for ${entry.recipient} as bought`}
        className="h-4 w-4 shrink-0 cursor-pointer rounded accent-teal-600"
      />
      <ChristmasEntryFormModal
        entry={entry}
        triggerClassName="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1 text-left transition-colors hover:bg-teal-50/70 dark:hover:bg-white/5"
        trigger={
          <>
            <span className="min-w-0">
              <span className="flex flex-wrap items-baseline gap-2">
                <span
                  className={clsx(
                    "truncate font-medium",
                    optimisticPurchased && "text-slate-400 line-through"
                  )}
                >
                  {entry.item}
                </span>
                <span className="text-xs text-slate-500">for {entry.recipient}</span>
              </span>
              {entry.notes && (
                <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
                  {entry.notes}
                </span>
              )}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{formatGBP(entry.amount)}</span>
          </>
        }
      />
    </div>
  );
}
