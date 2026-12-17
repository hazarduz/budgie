"use client";

import { useEffect } from "react";

/**
 * Keeps the `dark` class on <html> in sync when the user's preference is
 * "system" and they switch their OS appearance while Budgie is open.
 */
export function ThemeSync() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function handleChange(e: MediaQueryListEvent) {
      if (document.documentElement.dataset.themePref === "system") {
        document.documentElement.classList.toggle("dark", e.matches);
      }
    }
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  return null;
}
