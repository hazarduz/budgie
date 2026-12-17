// Reference-counted stack of open modals.
// Keeps `body.style.overflow = "hidden"` while one or more modals are open,
// and restores the original overflow value only when the *last* modal closes —
// regardless of the order in which nested modals unmount (e.g. an edit modal
// and its nested ConfirmDialog both unmounting after deleting a row).

export interface ScrollTarget {
  style: { overflow: string };
}

export function createModalStack() {
  const stack: symbol[] = [];
  let savedOverflow: string | null = null;

  return {
    open(id: symbol, target: ScrollTarget | null) {
      if (stack.includes(id)) return;
      if (stack.length === 0 && target) {
        savedOverflow = target.style.overflow;
        target.style.overflow = "hidden";
      }
      stack.push(id);
    },

    close(id: symbol, target: ScrollTarget | null) {
      const idx = stack.lastIndexOf(id);
      if (idx === -1) return;
      stack.splice(idx, 1);
      if (stack.length === 0) {
        if (target) {
          target.style.overflow = savedOverflow ?? "";
        }
        savedOverflow = null;
      }
    },

    isTop(id: symbol): boolean {
      return stack.length > 0 && stack[stack.length - 1] === id;
    },

    size(): number {
      return stack.length;
    },
  };
}

export const modalStack = createModalStack();
