"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { monthNames } from "@/lib/months";
import type { PlainAccount, PlainCategory } from "@/lib/serialize";

export function DashboardFilters({
  years,
  categories,
  accounts,
  selectedYear,
  selectedMonth,
  selectedCategoryIds,
  selectedAccountIds,
  defaultYear,
}: {
  years: number[];
  categories: PlainCategory[];
  accounts: PlainAccount[];
  selectedYear: number | null;
  selectedMonth: number | null;
  selectedCategoryIds: string[];
  selectedAccountIds: string[];
  defaultYear: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function navigate(next: {
    year: number | null;
    month: number | null;
    categoryIds: string[];
    accountIds: string[];
  }) {
    const params = new URLSearchParams();
    params.set("year", next.year === null ? "all" : String(next.year));
    if (next.month !== null) params.set("month", String(next.month));
    for (const id of next.categoryIds) params.append("category", id);
    for (const id of next.accountIds) params.append("account", id);

    startTransition(() => {
      router.replace(`/dashboard?${params.toString()}`, { scroll: false });
    });
  }

  function toggleId(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  const hasCustomFilters =
    selectedYear !== defaultYear ||
    selectedMonth !== null ||
    selectedCategoryIds.length > 0 ||
    selectedAccountIds.length > 0;

  return (
    <section
      aria-label="Dashboard filters"
      className={clsx("card space-y-4 p-4 sm:p-5 transition-opacity", isPending && "opacity-75")}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-4">
          <div>
            <label htmlFor="dash-year" className="mb-1 block text-xs font-medium text-slate-500">
              Year
            </label>
            <select
              id="dash-year"
              value={selectedYear === null ? "all" : String(selectedYear)}
              onChange={(e) => {
                const val = e.target.value;
                navigate({
                  year: val === "all" ? null : Number(val),
                  month: selectedMonth,
                  categoryIds: selectedCategoryIds,
                  accountIds: selectedAccountIds,
                });
              }}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm outline-none focus:border-teal-500"
            >
              <option value="all">All years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="dash-month" className="mb-1 block text-xs font-medium text-slate-500">
              Month
            </label>
            <select
              id="dash-month"
              value={selectedMonth === null ? "all" : String(selectedMonth)}
              onChange={(e) => {
                const val = e.target.value;
                navigate({
                  year: selectedYear,
                  month: val === "all" ? null : Number(val),
                  categoryIds: selectedCategoryIds,
                  accountIds: selectedAccountIds,
                });
              }}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm outline-none focus:border-teal-500"
            >
              <option value="all">All months</option>
              {monthNames().map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isPending && (
            <span className="text-xs font-medium text-teal-600 dark:text-teal-400">Updating…</span>
          )}
          {hasCustomFilters && (
            <button
              type="button"
              onClick={() =>
                startTransition(() => {
                  router.replace("/dashboard", { scroll: false });
                })
              }
              className="text-sm font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {categories.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-500">Categories</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {categories.map((c) => {
              const checked = selectedCategoryIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={checked}
                  onClick={() =>
                    navigate({
                      year: selectedYear,
                      month: selectedMonth,
                      categoryIds: toggleId(selectedCategoryIds, c.id),
                      accountIds: selectedAccountIds,
                    })
                  }
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    checked
                      ? "border-transparent bg-teal-600 text-white"
                      : "border-[var(--border)] text-slate-600 hover:bg-teal-50 dark:text-slate-300 dark:hover:bg-white/5"
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: checked ? "#ffffff" : c.color }}
                    aria-hidden="true"
                  />
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {accounts.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-500">Accounts</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by account">
            {accounts.map((a) => {
              const checked = selectedAccountIds.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={checked}
                  onClick={() =>
                    navigate({
                      year: selectedYear,
                      month: selectedMonth,
                      categoryIds: selectedCategoryIds,
                      accountIds: toggleId(selectedAccountIds, a.id),
                    })
                  }
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    checked
                      ? "border-transparent bg-teal-600 text-white"
                      : "border-[var(--border)] text-slate-600 hover:bg-teal-50 dark:text-slate-300 dark:hover:bg-white/5"
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: checked ? "#ffffff" : a.color }}
                    aria-hidden="true"
                  />
                  {a.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
