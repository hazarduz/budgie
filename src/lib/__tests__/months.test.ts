import { describe, expect, it } from "vitest";
import { addMonths, monthLabel, monthSlug, parseMonthSlug, shortMonthLabel } from "@/lib/months";

describe("months utilities", () => {
  it("builds and parses valid month slugs", () => {
    expect(monthSlug({ year: 2026, month: 3 })).toBe("2026-03");
    expect(parseMonthSlug("2026-03")).toEqual({ year: 2026, month: 3 });
    expect(parseMonthSlug("2026-12")).toEqual({ year: 2026, month: 12 });
  });

  it("rejects out-of-range or malformed slugs", () => {
    expect(parseMonthSlug("2026-00")).toBeNull();
    expect(parseMonthSlug("2026-13")).toBeNull();
    expect(parseMonthSlug("1800-01")).toBeNull();
    expect(parseMonthSlug("2500-01")).toBeNull();
    expect(parseMonthSlug("not-a-month")).toBeNull();
  });

  it("adds and subtracts months across year boundaries", () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(addMonths({ year: 2026, month: 6 }, -18)).toEqual({ year: 2024, month: 12 });
  });

  it("formats full and short month labels", () => {
    expect(monthLabel({ year: 2026, month: 9 })).toBe("September 2026");
    expect(shortMonthLabel({ year: 2026, month: 9 })).toBe("Sep");
  });
});
