import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { cmpVersion, formatVersion, parseVersion } from "@/lib/version";
import { demuxLogs } from "@/lib/docker-socket";

describe("version helpers", () => {
  it("parses v-prefixed, 2-part, and 3-part versions", () => {
    expect(parseVersion("v1.2.3")).toEqual([1, 2, 3]);
    expect(parseVersion("1.2")).toEqual([1, 2, 0]);
    expect(parseVersion("0.10.4-beta")).toEqual([0, 10, 4]);
    expect(parseVersion("invalid")).toBeNull();
  });

  it("compares semantic versions numerically", () => {
    expect(cmpVersion([1, 0, 0], [0, 9, 9])).toBeGreaterThan(0);
    expect(cmpVersion([1, 10, 0], [1, 2, 0])).toBeGreaterThan(0);
    expect(cmpVersion([1, 2, 3], [1, 2, 3])).toBe(0);
    expect(cmpVersion([1, 2, 3], [1, 2, 4])).toBeLessThan(0);
    expect(formatVersion([1, 2, 3])).toBe("1.2.3");
  });
});

describe("demuxLogs", () => {
  it("strips Docker multiplexed stream headers", () => {
    const payload = Buffer.from("[update] Downloading image...\nRESULT {\"ok\":true}\n", "utf8");
    const header = Buffer.alloc(8);
    header[0] = 1; // stdout
    header.writeUInt32BE(payload.length, 4);
    const frame = Buffer.concat([header, payload]);

    expect(demuxLogs(frame)).toBe(payload.toString("utf8"));
  });

  it("returns plain UTF-8 strings untouched", () => {
    expect(demuxLogs("plain output")).toBe("plain output");
  });
});

describe("release-notes script", () => {
  it("extracts the matching CHANGELOG.md section for 1.0.0", () => {
    const scriptPath = path.resolve(process.cwd(), "scripts/release-notes.js");
    const output = execFileSync(process.execPath, [scriptPath, "1.0.0"], {
      encoding: "utf8",
    });
    expect(output).toContain("One-click automatic updates");
  });
});
