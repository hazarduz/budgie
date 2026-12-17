"use client";

import { useState, useTransition } from "react";
import { updateMonthStartWith, updateMasterStartWith } from "@/lib/actions";
import { formatGBP } from "@/lib/format";

export function StartWithEditor({
  value,
  monthId,
}: {
  value: number;
  monthId?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(value.toString());
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function cancel() {
    setAmount(value.toString());
    setError(null);
    setEditing(false);
  }

  function save() {
    const num = Number(amount);
    if (!Number.isFinite(num)) {
      setError("Enter a valid number.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = monthId
        ? await updateMonthStartWith(monthId, num)
        : await updateMasterStartWith(num);
      if (!result.ok) {
        setError(result.error ?? "Couldn't save.");
      } else {
        setEditing(false);
      }
    });
  }

  if (editing) {
    return (
      <div className="flex flex-col items-end gap-1">
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            step="0.01"
            autoFocus
            aria-label="Start With amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") cancel();
            }}
            className="w-32 rounded-lg border border-white/40 bg-white/20 px-2 py-1 text-lg font-bold text-white outline-none placeholder:text-white/60"
          />
          <button
            type="button"
            onClick={save}
            disabled={isPending}
            className="rounded-lg bg-white/20 px-2.5 py-1 text-sm font-semibold text-white hover:bg-white/30 disabled:opacity-50"
          >
            {isPending ? "…" : "Save"}
          </button>
          <button
            type="button"
            onClick={cancel}
            disabled={isPending}
            className="rounded-lg px-2 py-1 text-sm font-medium text-white/80 hover:bg-white/15 hover:text-white"
          >
            Cancel
          </button>
        </div>
        {error && <span className="text-xs font-medium text-red-100">{error}</span>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setAmount(value.toString());
        setError(null);
        setEditing(true);
      }}
      className="text-lg font-bold tabular-nums underline decoration-white/40 decoration-dashed underline-offset-4 hover:decoration-white"
      title="Click to edit"
    >
      {formatGBP(value)}
    </button>
  );
}
