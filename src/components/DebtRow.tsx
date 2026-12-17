"use client";

import { useOptimistic, useTransition } from "react";
import clsx from "clsx";
import { toggleDebtSettled } from "@/lib/actions";
import { formatGBP } from "@/lib/format";
import { DebtFormModal } from "@/components/DebtFormModal";
import { EntryIcon } from "@/components/EntryIcon";
import type { PlainDebt } from "@/lib/serialize";

export function DebtRow({ debt }: { debt: PlainDebt }) {
  const [optimisticSettled, setOptimisticSettled] = useOptimistic(debt.settled);
  const [, startTransition] = useTransition();

  function handleToggle(nextSettled: boolean) {
    startTransition(async () => {
      setOptimisticSettled(nextSettled);
      await toggleDebtSettled(debt.id, nextSettled);
    });
  }

  return (
    <div className="flex items-center gap-3 px-1 py-2.5">
      <input
        type="checkbox"
        checked={optimisticSettled}
        onChange={(e) => handleToggle(e.target.checked)}
        aria-label={`Mark ${debt.name} as ${debt.direction === "I_OWE" ? "paid off" : "repaid"}`}
        className="h-4 w-4 shrink-0 cursor-pointer rounded accent-teal-600"
        title={debt.direction === "I_OWE" ? "Paid off" : "Repaid"}
      />
      <DebtFormModal
        debt={debt}
        triggerClassName="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1 text-left transition-colors hover:bg-teal-50/70 dark:hover:bg-white/5"
        trigger={
          <>
            <span className="flex min-w-0 items-center gap-2.5">
              <EntryIcon name={debt.name} />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    className={clsx(
                      "truncate font-medium",
                      optimisticSettled && "text-slate-400 line-through"
                    )}
                  >
                    {debt.name}
                  </span>
                  {debt.category && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-white/10 dark:text-slate-300">
                      {debt.category}
                    </span>
                  )}
                  {!optimisticSettled && debt.endingThisYear && (
                    <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                      This year!
                    </span>
                  )}
                </span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500 dark:text-slate-400">
                  {debt.monthlyPayment !== null && <span>{formatGBP(debt.monthlyPayment)}/mo</span>}
                  {debt.formattedEndDate && <span>Ends {debt.formattedEndDate}</span>}
                  {!optimisticSettled && debt.estimatedPayoff && (
                    <span className="text-teal-700 dark:text-teal-300">
                      ~{debt.estimatedPayoff.months} mo (est. {debt.estimatedPayoff.label})
                    </span>
                  )}
                  {debt.notes && <span className="truncate">{debt.notes}</span>}
                </span>
              </span>
            </span>
            <span
              className={clsx(
                "shrink-0 font-semibold tabular-nums",
                debt.direction === "OWED_TO_ME"
                  ? "text-emerald-600"
                  : "text-slate-900 dark:text-slate-100",
                optimisticSettled && "opacity-50"
              )}
            >
              {formatGBP(debt.amount)}
            </span>
          </>
        }
      />
    </div>
  );
}
