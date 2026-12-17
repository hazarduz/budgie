import { describe, expect, it } from "vitest";
import { createModalStack } from "@/lib/modal-stack";

describe("createModalStack", () => {
  it("restores original overflow even when nested modals unmount parent-first", () => {
    const stack = createModalStack();
    const body = { style: { overflow: "" } };
    const editModal = Symbol("edit");
    const confirmModal = Symbol("confirm");

    // Edit modal opens, then nested ConfirmDialog opens on top.
    stack.open(editModal, body);
    expect(body.style.overflow).toBe("hidden");
    expect(stack.isTop(editModal)).toBe(true);

    stack.open(confirmModal, body);
    expect(body.style.overflow).toBe("hidden");
    expect(stack.isTop(editModal)).toBe(false);
    expect(stack.isTop(confirmModal)).toBe(true);

    // Deleting the row unmounts the edit modal first, then the confirm dialog.
    stack.close(editModal, body);
    expect(body.style.overflow).toBe("hidden");
    expect(stack.size()).toBe(1);

    stack.close(confirmModal, body);
    expect(body.style.overflow).toBe("");
    expect(stack.size()).toBe(0);
  });

  it("preserves a non-empty pre-existing body overflow value", () => {
    const stack = createModalStack();
    const body = { style: { overflow: "auto" } };
    const modal = Symbol("m");

    stack.open(modal, body);
    expect(body.style.overflow).toBe("hidden");

    stack.close(modal, body);
    expect(body.style.overflow).toBe("auto");
  });
});
