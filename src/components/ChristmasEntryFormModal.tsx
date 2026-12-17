"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import {
  createChristmasEntry,
  deleteChristmasEntry,
  updateChristmasEntry,
} from "@/lib/actions";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { PlainChristmasEntry } from "@/lib/serialize";

export function ChristmasEntryFormModal({
  entry,
  trigger,
  triggerClassName,
}: {
  entry?: PlainChristmasEntry;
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
    const recipient = String(formData.get("recipient") ?? "").trim();
    const item = String(formData.get("item") ?? "").trim();
    const amount = Number(formData.get("amount"));
    const notes = String(formData.get("notes") ?? "").trim() || null;

    if (!recipient || !item || !Number.isFinite(amount)) {
      setError("Enter recipient, gift, and valid amount.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result =
        isEdit && entry
          ? await updateChristmasEntry(entry.id, { recipient, item, amount, notes })
          : await createChristmasEntry({ recipient, item, amount, notes });

      if (!result.ok) {
        setError(result.error ?? "Couldn't save gift.");
      } else {
        setOpen(false);
      }
    });
  }

  function handleDelete() {
    if (!entry) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteChristmasEntry(entry.id);
      if (!result.ok) {
        setError(result.error ?? "Couldn't delete gift.");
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

      <Modal open={open} onClose={() => setOpen(false)} title={isEdit ? "Edit gift" : "Add gift"}>
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor={`${idPrefix}-recipient`} className="mb-1 block text-xs font-medium text-slate-500">
              Recipient
            </label>
            <input
              id={`${idPrefix}-recipient`}
              name="recipient"
              required
              autoFocus
              defaultValue={entry?.recipient}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              placeholder="e.g. Mum"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-item`} className="mb-1 block text-xs font-medium text-slate-500">
              Gift
            </label>
            <input
              id={`${idPrefix}-item`}
              name="item"
              required
              defaultValue={entry?.item}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              placeholder="e.g. Scarf"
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
              min="0"
              required
              defaultValue={entry?.amount}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
              placeholder="0.00"
            />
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
              placeholder="Optional"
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

      {entry && (
        <ConfirmDialog
          open={confirmDelete}
          title="Delete gift?"
          description={`Delete "${entry.item}" for ${entry.recipient}?`}
          pending={isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
