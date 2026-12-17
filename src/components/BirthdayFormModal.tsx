"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { createBirthday, deleteBirthday, updateBirthday } from "@/lib/actions";
import { Modal } from "@/components/Modal";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { PlainBirthday } from "@/lib/serialize";

const COMMON_RELATIONSHIPS = [
  "Mother",
  "Father",
  "Wife",
  "Husband",
  "Son",
  "Daughter",
  "Sister",
  "Brother",
  "Nephew",
  "Niece",
  "Grandmother",
  "Grandfather",
  "Aunt",
  "Uncle",
  "Cousin",
  "Friend",
];

export function BirthdayFormModal({
  birthday,
  trigger,
  triggerClassName,
}: {
  birthday?: PlainBirthday;
  trigger: ReactNode;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const idPrefix = useId();
  const isEdit = Boolean(birthday);

  function openModal() {
    setError(null);
    setOpen(true);
  }

  function submit() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const name = String(formData.get("name") ?? "").trim();
    const dateOfBirth = String(formData.get("dateOfBirth") ?? "").trim();
    const relationship = String(formData.get("relationship") ?? "").trim() || null;
    const notes = String(formData.get("notes") ?? "").trim() || null;

    if (!name || !dateOfBirth) {
      setError("Enter a name and date of birth.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result =
        isEdit && birthday
          ? await updateBirthday(birthday.id, { name, dateOfBirth, relationship, notes })
          : await createBirthday({ name, dateOfBirth, relationship, notes });

      if (!result.ok) {
        setError(result.error ?? "Couldn't save birthday.");
      } else {
        setOpen(false);
      }
    });
  }

  function handleDelete() {
    if (!birthday) return;
    setError(null);
    startTransition(async () => {
      const result = await deleteBirthday(birthday.id);
      if (!result.ok) {
        setError(result.error ?? "Couldn't delete birthday.");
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

      <Modal open={open} onClose={() => setOpen(false)} title={isEdit ? "Edit birthday" : "Add birthday"}>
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
              defaultValue={birthday?.name}
              placeholder="e.g. Mum"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-dob`} className="mb-1 block text-xs font-medium text-slate-500">
              Date of birth
            </label>
            <input
              id={`${idPrefix}-dob`}
              name="dateOfBirth"
              type="date"
              required
              defaultValue={birthday?.dateOfBirth ? birthday.dateOfBirth.slice(0, 10) : ""}
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-relationship`} className="mb-1 block text-xs font-medium text-slate-500">
              Relationship
            </label>
            <input
              id={`${idPrefix}-relationship`}
              name="relationship"
              list={`${idPrefix}-rel-suggestions`}
              defaultValue={birthday?.relationship ?? ""}
              placeholder="e.g. Mother, Friend"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
            />
            <datalist id={`${idPrefix}-rel-suggestions`}>
              {COMMON_RELATIONSHIPS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-notes`} className="mb-1 block text-xs font-medium text-slate-500">
              Notes
            </label>
            <textarea
              id={`${idPrefix}-notes`}
              name="notes"
              defaultValue={birthday?.notes ?? ""}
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

      {birthday && (
        <ConfirmDialog
          open={confirmDelete}
          title="Delete birthday?"
          description={`Delete "${birthday.name}" from your birthdays list?`}
          pending={isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
