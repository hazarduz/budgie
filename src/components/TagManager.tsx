"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/actions";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export interface TagItem {
  id: string;
  name: string;
  color: string;
}

const SWATCHES = [
  "#0d9488",
  "#2563eb",
  "#16a34a",
  "#c026d3",
  "#ea580c",
  "#dc2626",
  "#0891b2",
  "#ca8a04",
  "#64748b",
];

export function TagManager({
  items,
  singular,
  emptyLabel,
  placeholder,
  onCreate,
  onUpdate,
  onDelete,
}: {
  items: TagItem[];
  singular: string;
  emptyLabel: string;
  placeholder: string;
  onCreate: (name: string, color: string) => Promise<ActionResult>;
  onUpdate: (id: string, name: string, color: string) => Promise<ActionResult>;
  onDelete: (id: string) => Promise<ActionResult>;
}) {
  const [isPending, startTransition] = useTransition();
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(SWATCHES[0]);
  const [error, setError] = useState<string | null>(null);

  function add() {
    const name = newName.trim();
    if (!name) return;
    setError(null);
    startTransition(async () => {
      const result = await onCreate(name, newColor);
      if (!result.ok) {
        setError(result.error ?? `Couldn't add ${singular}.`);
      } else {
        setNewName("");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="card divide-y divide-[var(--border)]">
        {items.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-400">{emptyLabel}</p>
        ) : (
          items.map((item) => (
            <TagRow
              key={item.id}
              item={item}
              singular={singular}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))
        )}
      </div>

      <div className="card space-y-2 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder={placeholder}
            aria-label={`New ${singular} name`}
            className="min-w-[10rem] flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:border-teal-500"
          />
          <div className="flex gap-1.5" role="group" aria-label="Colour">
            {SWATCHES.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setNewColor(color)}
                aria-pressed={newColor === color}
                className="h-6 w-6 rounded-full ring-offset-2"
                style={{
                  backgroundColor: color,
                  outline: newColor === color ? `2px solid ${color}` : undefined,
                  outlineOffset: 2,
                }}
                aria-label={`Colour ${color}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={add}
            disabled={isPending || !newName.trim()}
            className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {isPending ? "Adding…" : `Add ${singular}`}
          </button>
        </div>
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </div>
    </div>
  );
}

function TagRow({
  item,
  singular,
  onUpdate,
  onDelete,
}: {
  item: TagItem;
  singular: string;
  onUpdate: (id: string, name: string, color: string) => Promise<ActionResult>;
  onDelete: (id: string) => Promise<ActionResult>;
}) {
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState(item.name);
  const [color, setColor] = useState(item.color);
  const [error, setError] = useState<string | null>(null);

  function cancelEdit() {
    setName(item.name);
    setColor(item.color);
    setError(null);
    setEditing(false);
  }

  function save() {
    if (!name.trim()) return;
    setError(null);
    startTransition(async () => {
      const result = await onUpdate(item.id, name.trim(), color);
      if (!result.ok) {
        setError(result.error ?? `Couldn't update ${singular}.`);
      } else {
        setEditing(false);
      }
    });
  }

  function confirmRemove() {
    setError(null);
    startTransition(async () => {
      const result = await onDelete(item.id);
      if (!result.ok) {
        setError(result.error ?? `Couldn't delete ${singular}.`);
      }
      setConfirmDelete(false);
    });
  }

  if (editing) {
    return (
      <div className="space-y-2 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={name}
            autoFocus
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") cancelEdit();
            }}
            aria-label={`Edit ${singular} name`}
            className="min-w-[8rem] flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm outline-none focus:border-teal-500"
          />
          <div className="flex gap-1.5" role="group" aria-label="Colour">
            {SWATCHES.map((sw) => (
              <button
                key={sw}
                type="button"
                onClick={() => setColor(sw)}
                aria-pressed={color === sw}
                className="h-6 w-6 rounded-full"
                style={{
                  backgroundColor: sw,
                  outline: color === sw ? `2px solid ${sw}` : undefined,
                  outlineOffset: 2,
                }}
                aria-label={`Colour ${sw}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={save}
            disabled={isPending || !name.trim()}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {isPending ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={cancelEdit}
            className="text-sm font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
          >
            Cancel
          </button>
        </div>
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: item.color }} />
          <span className="font-medium">{item.name}</span>
        </div>
        <div className="flex gap-3 text-sm">
          <button
            type="button"
            onClick={() => {
              setName(item.name);
              setColor(item.color);
              setError(null);
              setEditing(true);
            }}
            className="font-medium text-teal-700 hover:underline dark:text-teal-300"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            disabled={isPending}
            className="font-medium text-red-600 hover:underline disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      </div>
      {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${singular}?`}
        description={`Delete ${singular} "${item.name}"? Entries keep their amounts but lose this tag.`}
        pending={isPending}
        onConfirm={confirmRemove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
