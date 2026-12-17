"use client";

import { createCategory, deleteCategory, updateCategory } from "@/lib/actions";
import { TagManager } from "@/components/TagManager";
import type { PlainCategory } from "@/lib/serialize";

export function CategoryManager({ categories }: { categories: PlainCategory[] }) {
  return (
    <TagManager
      items={categories}
      singular="category"
      emptyLabel="No categories yet."
      placeholder="New category name"
      onCreate={createCategory}
      onUpdate={updateCategory}
      onDelete={deleteCategory}
    />
  );
}
