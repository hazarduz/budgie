export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="flex items-center justify-between">
        <div className="h-8 w-44 rounded-lg bg-[var(--surface-muted)]" />
        <div className="h-8 w-28 rounded-full bg-[var(--surface-muted)]" />
      </div>
      <div className="h-12 w-full rounded-xl bg-[var(--surface-muted)]" />
      <div className="card space-y-3 p-5">
        <div className="h-5 w-36 rounded bg-[var(--surface-muted)]" />
        <div className="h-10 w-full rounded-lg bg-[var(--surface-muted)]" />
        <div className="h-10 w-full rounded-lg bg-[var(--surface-muted)]" />
        <div className="h-10 w-full rounded-lg bg-[var(--surface-muted)]" />
      </div>
    </div>
  );
}
