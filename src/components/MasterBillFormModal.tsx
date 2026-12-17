"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { createMasterBill, deleteMasterBill, updateMasterBill } from "@/lib/actions";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { PlainAccount, PlainCategory, PlainMasterBill } from "@/lib/serialize";

export function MasterBillFormModal({
  categories,
  accounts,
  bill,
  trigger,
  triggerClassName,
}: {
  categories: PlainCategory[];
  accounts: PlainAccount[];
  bill?: PlainMasterBill;
  trigger: ReactNode;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const idPrefix = useId();
  const isEdit = Boolean(bill);

  function openModal() {
    setError(null);
    setOpen(true);
  }

  function submit() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const name = String(formData.get("name") ?? "").trim();
    const amount = Number(formData.get("amount"));
    const categoryId = String(formData.get("categoryId") ?? "") || null;
    const accountId = String(formData.get("accountId") ?? "") || null;
    const notes = String(formData.get("notes") ?? "").trim() || null;
    const active = formData.get("active") === "on";

    if (!name || !Number.isFinite(amount)) {
      setError("Enter a name and valid amount.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result =
        isEdit && bill
          ? await updateMasterBill(bill.id, { name, amount, categoryId, accountId, notes, active })
          : await createMasterBill({ name, amount, categoryId, accountId, notes });

      if (!result.ok) {
        setError(result.error ?? "Couldn't save bill.");
      } else {
        setOpen(false);
      }
    });
  }

  function handleDelete() {
    if (!bill) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteMasterBill(bill.id);
      if (!result.ok) {
        setError(result.error ?? "Couldn't delete bill.");
        setConfirmDelete(false);
      } else {
        setConfirmDelete(false);
        setOpen(false);
      }
    });
  }

  return (
    <>
      <button type="button" onClick={openModal} className={triggerClassName}>
        {trigger}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={isEdit ? "Edit bill" : "Add bill"}>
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
              defaultValue={bill?.name}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              placeholder="e.g. Rent"
            />
          </div>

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
              defaultValue={bill?.amount}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              placeholder="0.00"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${idPrefix}-category`} className="mb-1 block text-xs font-medium text-slate-500">
                Category
              </label>
              <select
                id={`${idPrefix}-category`}
                name="categoryId"
                defaultValue={bill?.categoryId ?? ""}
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
                defaultValue={bill?.accountId ?? ""}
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
              defaultValue={bill?.notes ?? ""}
              rows={2}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
            />
          </div>

          {isEdit && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" defaultChecked={bill?.active ?? true} />
              Include in new months
            </label>
          )}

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

      {bill && (
        <ConfirmDialog
          open={confirmDelete}
          title="Delete recurring bill?"
          description={`Delete "${bill.name}" from your Master bills? Months already created keep their own copy.`}
          pending={isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
