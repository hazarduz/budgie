import { describe, expect, it } from "vitest";
import { checkLoginRateLimit, clearLoginRateLimit, recordFailedLogin } from "@/lib/rate-limit";
import { getEntryIcon } from "@/lib/entry-icon";

describe("login rate limiter", () => {
  it("blocks after 10 failures within 15 minutes and resets afterwards", () => {
    const key = "test-ip:alice";
    clearLoginRateLimit(key);
    const start = 1_700_000_000_000;

    for (let i = 0; i < 10; i++) {
      expect(checkLoginRateLimit(key, start + i * 1000).allowed).toBe(true);
      recordFailedLogin(key, start + i * 1000);
    }

    const blocked = checkLoginRateLimit(key, start + 11_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // After 15 minutes + 1s, allowed again.
    expect(checkLoginRateLimit(key, start + 15 * 60 * 1000 + 1000).allowed).toBe(true);
    clearLoginRateLimit(key);
  });
});

describe("getEntryIcon", () => {
  it("matches brand favicons, generic emojis, and default fallback", () => {
    expect(getEntryIcon("Netflix Premium")).toEqual({
      kind: "favicon",
      domain: "netflix.com",
      fallback: "🎬",
    });
    expect(getEntryIcon("Monthly Rent")).toEqual({ kind: "emoji", value: "🏠" });
    expect(getEntryIcon("Mystery item")).toEqual({ kind: "emoji", value: "💰" });
  });
});
