import Link from "next/link";
import { BudgieLogo } from "@/components/BudgieLogo";
import { currentMonthKey, monthSlug } from "@/lib/months";
import { NavLinks, type NavLinkItem } from "@/components/NavLinks";
import { getCurrentUser } from "@/lib/dal";
import { LogoutButton } from "@/components/LogoutButton";

export async function NavBar() {
  const user = await getCurrentUser();
  const currentSlug = monthSlug(currentMonthKey());

  const links: NavLinkItem[] = [
    { href: `/months/${currentSlug}`, label: "This Month", exact: true },
    { href: "/master", label: "Master" },
    { href: "/dashboard", label: "Dashboard" },
    { href: "/history", label: "History" },
    { href: "/christmas", label: "Christmas" },
    { href: "/birthdays", label: "Birthdays" },
    { href: "/debts", label: "Debts" },
    { href: "/settings", label: "Settings" },
  ];

  const initial = user?.username.slice(0, 1).toUpperCase() ?? "";

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <BudgieLogo className="h-9 w-9" />
          <span className="text-lg font-semibold tracking-tight text-teal-900 dark:text-teal-100">
            Budgie
          </span>
        </Link>

        {user && (
          <NavLinks
            links={links}
            userControls={
              <div className="flex items-center gap-2.5 text-sm md:border-l md:border-[var(--border)] md:pl-4">
                <Link
                  href="/profile"
                  className="flex items-center gap-2 rounded-full pr-1 text-slate-600 transition-colors hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-300"
                  title="Profile"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-100 text-xs font-semibold text-teal-700 dark:bg-teal-900 dark:text-teal-200">
                    {user.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={user.avatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initial
                    )}
                  </span>
                  <span className="max-w-[8rem] truncate font-medium">{user.username}</span>
                </Link>
                <LogoutButton />
              </div>
            }
          />
        )}
      </div>
    </header>
  );
}
