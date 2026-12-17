import { formatGBP } from "@/lib/format";

export interface AccountTotalItem {
  name: string;
  color: string;
  amount: number;
}

export function AccountTotalsSidebar({ totals }: { totals: AccountTotalItem[] }) {
  if (totals.length === 0) return null;

  const grandTotal = totals.reduce((sum, item) => sum + item.amount, 0);

  return (
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <section className="card p-4 sm:p-5">
        <h2 className="text-base font-semibold text-slate-700 dark:text-slate-200">
          Transfer To
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Outgoings tagged to each account this month.
        </p>
        <div className="mt-4 divide-y divide-[var(--border)]">
          {totals.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-3 py-2.5">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="truncate font-medium">{item.name}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatGBP(item.amount)}
              </span>
            </div>
          ))}
        </div>
        {totals.length > 1 && (
          <div className="mt-2 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-2.5 text-sm">
            <span className="font-semibold text-slate-500">Total</span>
            <span className="font-bold tabular-nums">{formatGBP(grandTotal)}</span>
          </div>
        )}
      </section>
    </aside>
  );
}
