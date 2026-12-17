"use client";

import { useOptimistic, useTransition } from "react";
import clsx from "clsx";
import { toggleEntryPaid } from "@/lib/actions";
import { CategoryBadge } from "@/components/CategoryBadge";
import { EntryFormModal } from "@/components/EntryFormModal";
import { EntryIcon } from "@/components/EntryIcon";
import { formatGBP } from "@/lib/format";
import type { PlainAccount, PlainCategory, PlainEntry } from "@/lib/serialize";

function EntryRowBody({
  entry,
  paid,
  showIcon,
}: {
  entry: PlainEntry;
  paid: boolean;
  showIcon: boolean;
}) {
  return (
    <span className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left">
      <span className="flex min-w-0 items-center gap-2.5">
        {showIcon && <EntryIcon name={entry.name} />}
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className={clsx("truncate font-medium", paid && "text-slate-400 line-through")}>
              {entry.name}
            </span>
            {entry.category && (
              <CategoryBadge name={entry.category.name} color={entry.category.color} />
            )}
            {entry.account && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-white/10 dark:text-slate-300">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: entry.account.color }}
                  aria-hidden="true"
                />
                {entry.account.name}
              </span>
            )}
          </span>
          {entry.notes && (
            <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
              {entry.notes}
            </span>
          )}
        </span>
      </span>
      <span
        className={clsx(
          "shrink-0 font-semibold tabular-nums",
          paid && "text-slate-400 dark:text-slate-500"
        )}
      >
        {formatGBP(entry.amount)}
      </span>
    </span>
  );
}

export function EntryRow({
  entry,
  monthId,
  categories,
  accounts,
  showIcon = true,
  interactive = true,
}: {
  entry: PlainEntry;
  monthId: string;
  categories: PlainCategory[];
  accounts: PlainAccount[];
  showIcon?: boolean;
  interactive?: boolean;
}) {
  const [optimisticPaid, setOptimisticPaid] = useOptimistic(entry.paid);
  const [, startTransition] = useTransition();

  function handleTogglePaid(nextPaid: boolean) {
    startTransition(async () => {
      setOptimisticPaid(nextPaid);
      await toggleEntryPaid(entry.id, nextPaid);
    });
  }

  if (!interactive) {
    return (
      <div className="flex items-center gap-2 px-1">
        <EntryRowBody entry={entry} paid={optimisticPaid} showIcon={showIcon} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-1 py-0.5">
      <input
        type="checkbox"
        checked={optimisticPaid}
        onChange={(e) => handleTogglePaid(e.target.checked)}
        aria-label={`Mark ${entry.name} as paid`}
        title={optimisticPaid ? "Paid" : "Mark as paid"}
        className="h-4 w-4 shrink-0 cursor-pointer rounded accent-teal-600"
      />
      <EntryFormModal
        monthId={monthId}
        categories={categories}
        accounts={accounts}
        entry={entry}
        triggerClassName="flex min-w-0 flex-1 cursor-pointer rounded-lg transition-colors hover:bg-teal-50/70 dark:hover:bg-white/5"
        trigger={<EntryRowBody entry={entry} paid={optimisticPaid} showIcon={showIcon} />}
      />
    </div>
  );
}
