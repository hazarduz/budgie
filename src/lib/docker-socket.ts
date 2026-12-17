// Minimal Docker Engine API client over the unix socket. Used by the main
// app only to inspect its own container, spawn the one-shot update helper,
// and read that helper's logs back — never to touch a running container
// directly (see scripts/self-update.js for the actual recreate, which runs
// detached inside the helper so it can safely stop/replace this one).
import http from "node:http";
import fs from "node:fs";

export const SOCKET = process.env.DOCKER_SOCKET || "/var/run/docker.sock";

export interface DockerError extends Error {
  status?: number;
  code?: string;
}

export function hasDocker(): boolean {
  try {
    return fs.statSync(/*turbopackIgnore: true*/ SOCKET).isSocket();
  } catch {
    return false;
  }
}

export function dockerRequest<T = unknown>(
  method: string,
  reqPath: string,
  body?: unknown
): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        socketPath: SOCKET,
        path: reqPath,
        method,
        headers: { "Content-Type": "application/json" },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          const buf = Buffer.concat(chunks);
          const text = buf.toString("utf8");
          if ((res.statusCode ?? 0) >= 400) {
            let msg = text.trim();
            try {
              const parsed = JSON.parse(text) as { message?: string };
              if (parsed.message) msg = parsed.message;
            } catch {
              /* not JSON */
            }
            const err: DockerError = new Error(
              `Docker: ${msg} (${method} ${reqPath.split("?")[0]} → ${res.statusCode})`
            );
            err.status = res.statusCode;
            return reject(err);
          }
          if (/logs/.test(reqPath)) return resolve(buf as unknown as T);
          try {
            resolve((text ? JSON.parse(text) : null) as T);
          } catch {
            resolve(text as unknown as T);
          }
        });
      }
    );
    req.on("error", (e: NodeJS.ErrnoException) =>
      reject(
        e.code === "EACCES"
          ? new Error(`Budgie isn't allowed to use ${SOCKET}. Check the socket is mounted.`)
          : e
      )
    );
    req.setTimeout(60_000, () => req.destroy(new Error("Docker took too long to answer.")));
    if (body !== undefined) req.write(JSON.stringify(body));
    req.end();
  });
}

// Turns a non-TTY container log stream (8-byte frame headers) into plain text.
export function demuxLogs(buf: Buffer | string): string {
  if (!Buffer.isBuffer(buf)) return String(buf || "");
  let out = "";
  let i = 0;
  while (i + 8 <= buf.length && (buf[i] === 1 || buf[i] === 2) && buf[i + 1] === 0) {
    const len = buf.readUInt32BE(i + 4);
    out += buf.subarray(i + 8, i + 8 + len).toString("utf8");
    i += 8 + len;
  }
  return i === 0 ? buf.toString("utf8") : out;
}
