"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { EntryType } from "@prisma/client";
import { createEntry, deleteEntry, updateEntry } from "@/lib/actions";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { PlainAccount, PlainCategory, PlainEntry } from "@/lib/serialize";

export function EntryFormModal({
  monthId,
  categories,
  accounts,
  defaultType = EntryType.DEBIT,
  entry,
  trigger,
  triggerClassName,
}: {
  monthId: string;
  categories: PlainCategory[];
  accounts: PlainAccount[];
  defaultType?: EntryType;
  entry?: PlainEntry;
  trigger: ReactNode;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const idPrefix = useId();
  const isEdit = Boolean(entry);

  function openModal() {
    setError(null);
    setOpen(true);
  }

  function submit() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const name = String(formData.get("name") ?? "").trim();
    const amount = Number(formData.get("amount"));
    const type = formData.get("type") as EntryType;
    const categoryId = String(formData.get("categoryId") ?? "") || null;
    const accountId = String(formData.get("accountId") ?? "") || null;
    const notes = String(formData.get("notes") ?? "").trim() || null;

    if (!name || !Number.isFinite(amount)) {
      setError("Enter a name and valid amount.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result =
        isEdit && entry
          ? await updateEntry(entry.id, { name, amount, type, categoryId, accountId, notes })
          : await createEntry({ monthId, name, amount, type, categoryId, accountId, notes });

      if (!result.ok) {
        setError(result.error ?? "Couldn't save entry.");
      } else {
        setOpen(false);
      }
    });
  }

  function handleDelete() {
    if (!entry) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await deleteEntry(entry.id);
        if (!result.ok) {
          setError(result.error ?? "Couldn't delete entry.");
          setConfirmDelete(false);
        } else {
          setConfirmDelete(false);
          setOpen(false);
        }
      } catch {
        setError("Couldn't delete entry. Please try again.");
        setConfirmDelete(false);
      }
    });
  }

  return (
    <>
      <button type="button" onClick={openModal} className={triggerClassName}>
        {trigger}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={isEdit ? "Edit entry" : "Add entry"}>
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor={`${idPrefix}-name`} className="mb-1 block text-xs font-medium text-slate-500">
              Name
            </label>
            <input
              id={`${idPrefix}-name`}
              name="name"
              required
              autoFocus
              defaultValue={entry?.name}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              placeholder="e.g. Rent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${idPrefix}-amount`} className="mb-1 block text-xs font-medium text-slate-500">
                Amount (£)
              </label>
              <input
                id={`${idPrefix}-amount`}
                name="amount"
                type="number"
                step="0.01"
                required
                defaultValue={entry?.amount}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
                placeholder="0.00"
              />
            </div>
            <div>
              <label htmlFor={`${idPrefix}-type`} className="mb-1 block text-xs font-medium text-slate-500">
                Type
              </label>
              <select
                id={`${idPrefix}-type`}
                name="type"
                defaultValue={entry?.type ?? defaultType}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              >
                <option value={EntryType.DEBIT}>Monthly debit</option>
                <option value={EntryType.PLANNED}>Planned spend</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${idPrefix}-category`} className="mb-1 block text-xs font-medium text-slate-500">
                Category
              </label>
              <select
                id={`${idPrefix}-category`}
                name="categoryId"
                defaultValue={entry?.categoryId ?? ""}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              >
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${idPrefix}-account`} className="mb-1 block text-xs font-medium text-slate-500">
                Account
              </label>
              <select
                id={`${idPrefix}-account`}
                name="accountId"
                defaultValue={entry?.accountId ?? ""}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              >
                <option value="">None</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-notes`} className="mb-1 block text-xs font-medium text-slate-500">
              Notes
            </label>
            <textarea
              id={`${idPrefix}-notes`}
              name="notes"
              defaultValue={entry?.notes ?? ""}
              rows={2}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              placeholder="e.g. 5 of 27, Hotel Exmouth"
            />
          </div>

          {error && <p className="text-sm font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-between pt-2">
            <div>
              {isEdit && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={isPending}
                  className="text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                >
                  Delete
                </button>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {isPending ? "Saving…" : isEdit ? "Save" : "Add"}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {entry && (
        <ConfirmDialog
          open={confirmDelete}
          title="Delete entry?"
          description={`Delete "${entry.name}" from this month? This can't be undone.`}
          pending={isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
