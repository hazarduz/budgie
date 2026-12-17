"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { DebtDirection } from "@prisma/client";
import { createDebt, deleteDebt, updateDebt } from "@/lib/actions";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { PlainDebt } from "@/lib/serialize";

export function DebtFormModal({
  defaultDirection = DebtDirection.I_OWE,
  debt,
  trigger,
  triggerClassName,
}: {
  defaultDirection?: DebtDirection;
  debt?: PlainDebt;
  trigger: ReactNode;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const idPrefix = useId();
  const isEdit = Boolean(debt);

  function openModal() {
    setError(null);
    setOpen(true);
  }

  function submit() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const name = String(formData.get("name") ?? "").trim();
    const direction = formData.get("direction") as DebtDirection;
    const category = String(formData.get("category") ?? "").trim() || null;
    const amount = Number(formData.get("amount"));
    const monthlyPaymentRaw = String(formData.get("monthlyPayment") ?? "").trim();
    const monthlyPayment = monthlyPaymentRaw ? Number(monthlyPaymentRaw) : null;
    const endDate = String(formData.get("endDate") ?? "").trim() || null;
    const notes = String(formData.get("notes") ?? "").trim() || null;

    if (!name || !Number.isFinite(amount)) {
      setError("Enter a name and valid amount.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result =
        isEdit && debt
          ? await updateDebt(debt.id, { direction, name, category, amount, monthlyPayment, endDate, notes })
          : await createDebt({ direction, name, category, amount, monthlyPayment, endDate, notes });

      if (!result.ok) {
        setError(result.error ?? "Couldn't save debt.");
      } else {
        setOpen(false);
      }
    });
  }

  function handleDelete() {
    if (!debt) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteDebt(debt.id);
      if (!result.ok) {
        setError(result.error ?? "Couldn't delete debt.");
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

      <Modal open={open} onClose={() => setOpen(false)} title={isEdit ? "Edit debt" : "Add debt"}>
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${idPrefix}-direction`} className="mb-1 block text-xs font-medium text-slate-500">
                Direction
              </label>
              <select
                id={`${idPrefix}-direction`}
                name="direction"
                defaultValue={debt?.direction ?? defaultDirection}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              >
                <option value={DebtDirection.I_OWE}>I owe this</option>
                <option value={DebtDirection.OWED_TO_ME}>Owed to me</option>
              </select>
            </div>
            <div>
              <label htmlFor={`${idPrefix}-category`} className="mb-1 block text-xs font-medium text-slate-500">
                Category
              </label>
              <input
                id={`${idPrefix}-category`}
                name="category"
                defaultValue={debt?.category ?? ""}
                placeholder="e.g. Credit card"
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-name`} className="mb-1 block text-xs font-medium text-slate-500">
              Name
            </label>
            <input
              id={`${idPrefix}-name`}
              name="name"
              required
              autoFocus
              defaultValue={debt?.name}
              placeholder="e.g. Barclaycard, EE - iPhone contract, Dave"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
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
                min="0"
                required
                defaultValue={debt?.amount}
                placeholder="0.00"
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              />
            </div>
            <div>
              <label htmlFor={`${idPrefix}-monthly`} className="mb-1 block text-xs font-medium text-slate-500">
                Monthly payment (£)
              </label>
              <input
                id={`${idPrefix}-monthly`}
                name="monthlyPayment"
                type="number"
                step="0.01"
                min="0"
                defaultValue={debt?.monthlyPayment ?? ""}
                placeholder="Optional"
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-endDate`} className="mb-1 block text-xs font-medium text-slate-500">
              Ends / paid off by
            </label>
            <input
              id={`${idPrefix}-endDate`}
              name="endDate"
              type="date"
              defaultValue={debt?.endDate ? debt.endDate.slice(0, 10) : ""}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-notes`} className="mb-1 block text-xs font-medium text-slate-500">
              Notes
            </label>
            <textarea
              id={`${idPrefix}-notes`}
              name="notes"
              defaultValue={debt?.notes ?? ""}
              rows={2}
              placeholder="Optional"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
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
            <div className="flex gap-2">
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

      {debt && (
        <ConfirmDialog
          open={confirmDelete}
          title="Delete debt?"
          description={`Delete "${debt.name}"? This can't be undone.`}
          pending={isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
