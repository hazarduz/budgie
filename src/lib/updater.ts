import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  SOCKET,
  demuxLogs,
  dockerRequest,
  hasDocker,
  type DockerError,
} from "@/lib/docker-socket";
import { cmpVersion, formatVersion as fmt, parseVersion } from "@/lib/version";

export { cmpVersion, parseVersion };

export const DEFAULT_UPDATE_REPO = "hazarduz/budgie";

export const CURRENT_VERSION: string = (() => {
  try {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")
    ) as { version?: string };
    return pkg.version || "0.0.0";
  } catch {
    return "0.0.0";
  }
})();

export type UpdateMode = "docker" | "manual";

export function updateMode(): UpdateMode {
  return hasDocker() ? "docker" : "manual";
}

export interface ReleaseChange {
  version: string;
  tag: string;
  name: string;
  notes: string;
  publishedAt: string | null;
  url: string;
}

export interface CheckResult {
  current: string;
  latest: ReleaseChange | null;
  changes: ReleaseChange[];
  mode: UpdateMode;
}

export interface LastUpdateResult {
  ok: boolean | null;
  message: string;
  target?: string;
  version?: string;
  steps?: string[];
  startedAt?: string;
  finishedAt?: string;
}

const updateSettingsPatchSchema = z.object({
  updateRepo: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, "Repository must look like owner/repo.")
    .optional(),
  autoCheckUpdates: z.boolean().optional(),
  updateGithubToken: z.string().trim().max(255).nullable().optional(),
});

export async function getAppSettings() {
  return prisma.appSettings.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      updateRepo: DEFAULT_UPDATE_REPO,
      autoCheckUpdates: true,
    },
  });
}

export async function updateAppSettings(patch: unknown) {
  const parsed = updateSettingsPatchSchema.safeParse(patch);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid settings.");
  }
  await getAppSettings();
  const data: {
    updateRepo?: string;
    autoCheckUpdates?: boolean;
    updateGithubToken?: string | null;
  } = {};

  if (parsed.data.updateRepo !== undefined) {
    data.updateRepo = parsed.data.updateRepo;
  }
  if (parsed.data.autoCheckUpdates !== undefined) {
    data.autoCheckUpdates = parsed.data.autoCheckUpdates;
  }
  if (parsed.data.updateGithubToken !== undefined) {
    data.updateGithubToken = parsed.data.updateGithubToken || null;
  }

  return prisma.appSettings.update({
    where: { id: "singleton" },
    data,
  });
}

interface GitHubRelease {
  draft?: boolean;
  prerelease?: boolean;
  tag_name?: string;
  name?: string | null;
  body?: string | null;
  published_at?: string | null;
  html_url?: string;
}

/**
 * Queries GitHub Releases for `repo` and returns every published release
 * newer than `CURRENT_VERSION`, sorted newest first.
 */
export async function checkForUpdate(
  repo: string,
  token?: string | null
): Promise<CheckResult> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Budgie-Updater",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const releases: (ReleaseChange & { v: [number, number, number] })[] = [];
  for (let page = 1; page <= 5; page++) {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`,
      {
        headers,
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      }
    );
    if (res.status === 404) {
      throw new Error(
        `Release repo "${repo}" not found. If it's private, add a GitHub token below.`
      );
    }
    if (
      (res.status === 403 || res.status === 429) &&
      res.headers.get("x-ratelimit-remaining") === "0"
    ) {
      const resetHeader = res.headers.get("x-ratelimit-reset");
      const reset = new Date(Number(resetHeader) * 1000);
      const when = Number.isNaN(reset.getTime())
        ? "within the hour"
        : `after ${reset.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
      throw new Error(
        `GitHub's limit on update checks from your network was reached. Try again ${when}, or add a GitHub token below.`
      );
    }
    if (!res.ok) throw new Error(`GitHub returned ${res.status}.`);

    const list = (await res.json()) as GitHubRelease[];
    for (const r of list) {
      if (r.draft || r.prerelease || !r.tag_name) continue;
      const v = parseVersion(r.tag_name);
      if (v) {
        releases.push({
          version: fmt(v),
          v,
          tag: r.tag_name,
          name: r.name || r.tag_name,
          notes: (r.body || "").trim(),
          publishedAt: r.published_at ?? null,
          url: r.html_url ?? `https://github.com/${repo}/releases`,
        });
      }
    }
    if (list.length < 100) break;
  }

  const cur = parseVersion(CURRENT_VERSION) || [0, 0, 0];
  releases.sort((a, b) => cmpVersion(b.v, a.v));
  const newer = releases
    .filter((r) => cmpVersion(r.v, cur) > 0)
    .map(({ v: _ignored, ...rest }) => {
      void _ignored;
      return rest;
    });

  return { current: fmt(cur), latest: newer[0] || null, changes: newer, mode: updateMode() };
}

const HELPER_LABEL = "budgie.update-helper";

interface DockerMount {
  Source?: string;
  Destination?: string;
}

interface DockerInspect {
  Id: string;
  Image: string;
  Config: { Image: string };
  Mounts?: DockerMount[];
}

interface DockerListEntry {
  Id: string;
  State: string;
  Created: number;
}

async function ownContainer(): Promise<DockerInspect> {
  const candidates = [
    os.hostname(),
    process.env.BUDGIE_CONTAINER,
    "budgie",
    "budgie-app-1",
  ].filter((v): v is string => Boolean(v));

  for (const id of candidates) {
    try {
      return await dockerRequest<DockerInspect>("GET", `/containers/${encodeURIComponent(id)}/json`);
    } catch {
      // try the next candidate
    }
  }
  throw new Error(
    "Budgie couldn't find its own container in Docker. If you gave it a custom hostname, set BUDGIE_CONTAINER to the container's name."
  );
}

async function saveLastUpdateResult(result: LastUpdateResult) {
  await getAppSettings();
  await prisma.appSettings.update({
    where: { id: "singleton" },
    data: { lastUpdateResult: JSON.stringify(result) },
  });
}

export async function getLastUpdateResult(): Promise<LastUpdateResult | null> {
  const settings = await getAppSettings();
  if (!settings.lastUpdateResult) return null;
  try {
    return JSON.parse(settings.lastUpdateResult) as LastUpdateResult;
  } catch {
    return null;
  }
}

/**
 * Inspects any update helper containers, captures results from finished ones,
 * removes them, and reports whether an update is currently running.
 */
export async function collectUpdateHelpers(): Promise<{ running: boolean }> {
  if (updateMode() !== "docker") return { running: false };

  let running = false;
  const list = await dockerRequest<DockerListEntry[]>(
    "GET",
    `/containers/json?all=true&filters=${encodeURIComponent(JSON.stringify({ label: [HELPER_LABEL] }))}`
  ).catch(() => [] as DockerListEntry[]);

  for (const c of list || []) {
    const justCreated = c.State === "created" && Date.now() / 1000 - c.Created < 60;
    if (c.State === "running" || justCreated) {
      running = true;
      continue;
    }

    const rawLogs = await dockerRequest<Buffer | string>(
      "GET",
      `/containers/${c.Id}/logs?stdout=true&stderr=true&tail=200`
    ).catch(() => "");
    const logs = demuxLogs(rawLogs);
    const line = logs
      .split("\n")
      .reverse()
      .find((l) => l.startsWith("RESULT "));

    let result: { ok: boolean; message: string } = {
      ok: false,
      message: "The update helper stopped without saying why.",
    };
    try {
      if (line) result = JSON.parse(line.slice(7)) as { ok: boolean; message: string };
    } catch {
      /* keep default */
    }
    const steps = logs
      .split("\n")
      .filter((l) => l.startsWith("[update] "))
      .map((l) => l.slice(9));

    await saveLastUpdateResult({
      ...result,
      steps,
      version: CURRENT_VERSION,
      finishedAt: new Date().toISOString(),
    });
    await dockerRequest("DELETE", `/containers/${c.Id}?force=true`).catch(() => {});
  }
  return { running };
}

export async function applyUpdate(targetVersion: string): Promise<{ message: string }> {
  if (updateMode() !== "docker") {
    throw new Error(
      "One-click updates need the Docker socket mounted — see the README, or update by running `docker compose pull && docker compose up -d`."
    );
  }
  const { running } = await collectUpdateHelpers();
  if (running) throw new Error("An update is already in progress.");

  const self = await ownContainer();
  const socketOnHost =
    self.Mounts?.find((m) => m.Destination === SOCKET)?.Source || SOCKET;

  const env = [`TARGET_CONTAINER=${self.Id}`, `DOCKER_SOCKET=${SOCKET}`];
  for (const k of ["REGISTRY_USERNAME", "REGISTRY_TOKEN"]) {
    if (process.env[k]) env.push(`${k}=${process.env[k]}`);
  }

  const helperBody = (image: string) => ({
    Image: image,
    Cmd: ["node", "scripts/self-update.js"],
    Env: env,
    Labels: { [HELPER_LABEL]: "true" },
    Healthcheck: { Test: ["NONE"] },
    HostConfig: {
      Binds: [`${socketOnHost}:${SOCKET}`],
      NetworkMode: "none",
      RestartPolicy: { Name: "no" },
    },
  });

  const name = `budgie-update-${Date.now()}`;
  let helper: { Id: string };
  try {
    helper = await dockerRequest<{ Id: string }>(
      "POST",
      `/containers/create?name=${name}`,
      helperBody(self.Image)
    );
  } catch (e) {
    const err = e as DockerError;
    if (err.status !== 404) throw e;
    helper = await dockerRequest<{ Id: string }>(
      "POST",
      `/containers/create?name=${name}`,
      helperBody(self.Config.Image)
    );
  }

  await saveLastUpdateResult({
    ok: null,
    message: "Updating…",
    target: targetVersion,
    startedAt: new Date().toISOString(),
  });
  await dockerRequest("POST", `/containers/${helper.Id}/start`);
  return { message: `Downloading v${targetVersion}. Budgie will restart in a moment.` };
}
