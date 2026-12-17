"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { Modal } from "@/components/Modal";

interface ReleaseChange {
  version: string;
  tag: string;
  name: string;
  notes: string;
  publishedAt: string | null;
  url: string;
}

interface CheckResult {
  current: string;
  latest: ReleaseChange | null;
  changes: ReleaseChange[];
  mode: "docker" | "manual";
}

interface LastUpdate {
  ok: boolean | null;
  message: string;
  target?: string;
  version?: string;
  steps?: string[];
  finishedAt?: string;
}

interface StatusResult {
  mode: "docker" | "manual";
  version: string;
  running: boolean;
  last: LastUpdate | null;
  settings: {
    updateRepo: string;
    autoCheckUpdates: boolean;
    hasUpdateGithubToken: boolean;
  };
}

export function UpdatesPanel({
  initialVersion,
  initialMode,
  initialRepo,
  initialAutoCheck,
  initialHasToken,
}: {
  initialVersion: string;
  initialMode: "docker" | "manual";
  initialRepo: string;
  initialAutoCheck: boolean;
  initialHasToken: boolean;
}) {
  const [repo, setRepo] = useState(initialRepo);
  const [autoCheck, setAutoCheck] = useState(initialAutoCheck);
  const [hasToken, setHasToken] = useState(initialHasToken);
  const [tokenInput, setTokenInput] = useState("");
  const [mode, setMode] = useState<"docker" | "manual">(initialMode);
  const [version, setVersion] = useState(initialVersion);
  const [lastResult, setLastResult] = useState<LastUpdate | null>(null);
  const [msg, setMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [applying, setApplying] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch("/api/update/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: StatusResult | null) => {
        if (!d) return;
        setMode(d.mode);
        setVersion(d.version);
        setLastResult(d.last);
        if (d.settings) {
          setRepo(d.settings.updateRepo);
          setAutoCheck(d.settings.autoCheckUpdates);
          setHasToken(d.settings.hasUpdateGithubToken);
        }
        if (d.running) {
          setApplying(true);
          setProgress("An update is currently in progress…");
        }
      })
      .catch(() => {});
  }, []);

  async function save(patch: Record<string, unknown>) {
    setMsg(null);
    try {
      const res = await fetch("/api/update/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        error?: string;
        updateRepo?: string;
        autoCheckUpdates?: boolean;
        hasUpdateGithubToken?: boolean;
      };
      if (!res.ok || data.error) {
        setMsg({ text: data.error ?? "Couldn't save settings.", isError: true });
        return;
      }
      if (data.updateRepo !== undefined) setRepo(data.updateRepo);
      if (data.autoCheckUpdates !== undefined) setAutoCheck(data.autoCheckUpdates);
      if (data.hasUpdateGithubToken !== undefined) setHasToken(data.hasUpdateGithubToken);
      setTokenInput("");
      setMsg({ text: "Saved." });
    } catch {
      setMsg({ text: "Couldn't reach Budgie to save settings.", isError: true });
    }
  }

  async function runCheck() {
    setChecking(true);
    setError(null);
    setMsg(null);
    setCheck(null);
    try {
      const res = await fetch("/api/update/check");
      const data = (await res.json()) as CheckResult & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Update check failed.");
      setCheck(data);
      setMode(data.mode);
      if (!data.latest) setMsg({ text: `You're on the latest version (v${data.current}).` });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Update check failed.", isError: true });
    } finally {
      setChecking(false);
    }
  }

  // Polls /api/update/status until the version changes (the new container
  // answering) or the helper reports failure. Network errors partway through
  // are expected while the old container stops and the new one boots.
  function watchUpdate(targetVersion: string, since: number) {
    const poll = async () => {
      try {
        const res = await fetch("/api/update/status");
        if (res.ok) {
          const d = (await res.json()) as StatusResult;
          setLastResult(d.last);
          if (d.version === targetVersion) {
            setDone(true);
            setProgress("Updated — reloading…");
            setTimeout(() => window.location.reload(), 1200);
            return;
          }
          if (
            d.last &&
            d.last.ok === false &&
            d.last.finishedAt &&
            Date.parse(d.last.finishedAt) > since
          ) {
            setError(d.last.message);
            setApplying(false);
            return;
          }
        }
      } catch {
        /* restarting — keep polling */
      }
      if (Date.now() - since < 15 * 60_000) {
        setTimeout(poll, 3000);
      } else {
        setError(
          "The update is taking longer than expected. Check the Budgie container's logs."
        );
        setApplying(false);
      }
    };
    setTimeout(poll, 4000);
  }

  async function applyUpdate(targetVersion: string) {
    setApplying(true);
    setError(null);
    setDone(false);
    setProgress("Downloading and restarting…");
    const since = Date.now();
    try {
      const res = await fetch("/api/update/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: targetVersion }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Couldn't start the update.");
      setProgress(data.message ?? `Downloading v${targetVersion}…`);
      watchUpdate(targetVersion, since);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the update.");
      setApplying(false);
    }
  }

  function closeCheck() {
    if (applying && !done) return;
    setCheck(null);
    setError(null);
    setProgress(null);
    setDone(false);
  }

  return (
    <div className="space-y-6">
      {/* Status & check card */}
      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-semibold">Running v{version}</span>
              <span
                className={clsx(
                  "rounded-full px-2.5 py-0.5 text-xs font-medium",
                  mode === "docker"
                    ? "bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200"
                    : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                )}
              >
                {mode === "docker" ? "One-click Docker updates enabled" : "Manual updates"}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "docker"
                ? "Docker socket detected — Budgie can pull the new image and recreate its container automatically."
                : "Mount /var/run/docker.sock in docker-compose.yml for one-click updates, or update with docker compose pull && docker compose up -d."}
            </p>
          </div>
          <button
            type="button"
            onClick={runCheck}
            disabled={checking || applying}
            className="rounded-full bg-teal-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {checking ? "Checking…" : "Check for updates"}
          </button>
        </div>

        {lastResult && (
          <div
            className={clsx(
              "rounded-xl border px-3.5 py-2.5 text-sm",
              lastResult.ok === false
                ? "border-red-200 bg-red-50/70 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
                : "border-[var(--border)] bg-[var(--surface-muted)] text-slate-600 dark:text-slate-300"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                Last update: {lastResult.message}
              </span>
              {lastResult.finishedAt && (
                <span className="text-xs text-slate-400">
                  {new Date(lastResult.finishedAt).toLocaleString("en-GB", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              )}
            </div>
            {lastResult.steps && lastResult.steps.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs opacity-80">
                {lastResult.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Preferences card */}
      <section className="card space-y-5 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">Check for updates when I open Budgie</p>
            <p className="text-sm text-slate-500">
              Quietly checks GitHub Releases for admins and shows a dismissible banner when a newer
              version is available.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoCheck}
            aria-label="Check for updates when I open Budgie"
            onClick={() => {
              const next = !autoCheck;
              setAutoCheck(next);
              void save({ autoCheckUpdates: next });
            }}
            className={clsx(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              autoCheck ? "bg-teal-600" : "bg-slate-300 dark:bg-white/15"
            )}
          >
            <span
              className={clsx(
                "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                autoCheck && "translate-x-[20px]"
              )}
            />
          </button>
        </div>

        <div className="border-t border-[var(--border)] pt-4">
          <label htmlFor="update-repo" className="mb-1 block text-xs font-medium text-slate-500">
            GitHub repository
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="update-repo"
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="hazarduz/budgie"
              className="min-w-[14rem] flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm outline-none focus:border-teal-500"
            />
            <button
              type="button"
              onClick={() => void save({ updateRepo: repo })}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-teal-50 dark:text-slate-300 dark:hover:bg-white/5"
            >
              Save
            </button>
          </div>
        </div>

        <div className="border-t border-[var(--border)] pt-4">
          <label htmlFor="update-token" className="mb-1 block text-xs font-medium text-slate-500">
            GitHub token (optional{hasToken ? " · saved" : ""})
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="update-token"
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder={hasToken ? "•••••••••••• (enter a new token to replace)" : "ghp_…"}
              className="min-w-[14rem] flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm outline-none focus:border-teal-500"
            />
            <button
              type="button"
              onClick={() => tokenInput && void save({ updateGithubToken: tokenInput })}
              disabled={!tokenInput}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-teal-50 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-white/5"
            >
              Save
            </button>
            {hasToken && (
              <button
                type="button"
                onClick={() => void save({ updateGithubToken: null })}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                Clear
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Only needed if the repository is private or you hit GitHub&apos;s unauthenticated rate
            limit. Use a fine-grained token with read-only Contents access.
          </p>
        </div>

        {msg && (
          <p
            className={clsx(
              "text-sm font-medium",
              msg.isError ? "text-red-600" : "text-teal-600 dark:text-teal-400"
            )}
          >
            {msg.text}
          </p>
        )}
      </section>

      {/* Release modal */}
      <Modal
        open={Boolean(check)}
        onClose={closeCheck}
        title={check?.latest ? "A new Budgie is here" : "You're up to date"}
      >
        {check?.latest ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">
              v{check.current} → v{check.latest.version} · {check.changes.length} release
              {check.changes.length === 1 ? "" : "s"} since yours
            </p>
            <div className="max-h-[45vh] space-y-4 overflow-y-auto pr-1">
              {check.changes.map((c) => (
                <div key={c.tag} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
                      v{c.version}
                    </span>
                    {c.publishedAt && (
                      <span className="text-xs text-slate-400">
                        {new Date(c.publishedAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                    {c.notes || "No release notes."}
                  </p>
                </div>
              ))}
            </div>

            {(progress || error) && (
              <p
                className={clsx(
                  "text-sm font-medium",
                  error ? "text-red-600" : "text-teal-600 dark:text-teal-400"
                )}
              >
                {error || progress}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeCheck}
                disabled={applying && !done}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-white/5"
              >
                {done ? "Close" : "Update later"}
              </button>
              {mode === "docker" ? (
                <button
                  type="button"
                  onClick={() => void applyUpdate(check.latest!.version)}
                  disabled={applying}
                  className="rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  {applying ? "Updating…" : "Update now"}
                </button>
              ) : (
                <a
                  href={check.latest.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  View release
                </a>
              )}
            </div>

            {mode !== "docker" && (
              <p className="text-xs text-slate-400">
                No Docker socket mounted — update by running{" "}
                <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5">
                  docker compose pull &amp;&amp; docker compose up -d
                </code>{" "}
                on the host, or mount{" "}
                <code className="rounded bg-[var(--surface-muted)] px-1 py-0.5">
                  /var/run/docker.sock
                </code>{" "}
                for one-click updates.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">Running v{check?.current ?? version}.</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={closeCheck}
                className="rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
