import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="card w-full max-w-md space-y-4 p-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-400">
          404
        </p>
        <h1 className="text-xl font-bold tracking-tight">Page not found</h1>
        <p className="text-sm text-slate-500">
          That page doesn&apos;t exist, or the month URL isn&apos;t valid.
        </p>
        <div className="pt-1">
          <Link
            href="/"
            className="inline-block rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Back to This Month
          </Link>
        </div>
      </div>
    </div>
  );
}
