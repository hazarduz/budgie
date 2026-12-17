"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

export interface NavLinkItem {
  href: string;
  label: string;
  exact?: boolean;
}

function isLinkActive(pathname: string | null, link: NavLinkItem): boolean {
  if (!pathname) return false;
  if (link.exact) return pathname === link.href;
  return pathname === link.href || (link.href !== "/" && pathname.startsWith(`${link.href}/`));
}

export function NavLinks({
  links,
  userControls,
}: {
  links: NavLinkItem[];
  userControls: ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      {/* Desktop navigation */}
      <div className="hidden items-center gap-3 md:flex">
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1 text-sm">
          {links.map((link) => {
            const active = isLinkActive(pathname, link);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "whitespace-nowrap rounded-full px-2.5 py-1.5 font-medium transition-colors lg:px-3",
                  active
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-teal-50 hover:text-teal-800 dark:text-slate-300 dark:hover:bg-teal-900/40 dark:hover:text-teal-100"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        {userControls}
      </div>

      {/* Mobile menu button */}
      <div className="flex items-center gap-2 md:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-panel"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] p-2 text-slate-600 hover:bg-teal-50 dark:text-slate-300 dark:hover:bg-white/5"
        >
          {menuOpen ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile collapsible drawer */}
      {menuOpen && (
        <div
          id="mobile-nav-panel"
          className="fixed inset-x-0 top-[61px] z-30 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-4 shadow-lg md:hidden"
        >
          <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5 text-sm">
            {links.map((link) => {
              const active = isLinkActive(pathname, link);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={clsx(
                    "rounded-xl px-3 py-2 font-medium transition-colors",
                    active
                      ? "bg-teal-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-teal-50 hover:text-teal-800 dark:text-slate-300 dark:hover:bg-teal-900/40 dark:hover:text-teal-100"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div
            className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3"
            onClick={() => setMenuOpen(false)}
          >
            {userControls}
          </div>
        </div>
      )}
    </>
  );
}
