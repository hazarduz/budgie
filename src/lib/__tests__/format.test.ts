import { describe, expect, it } from "vitest";
import {
  calculateAge,
  csvEscape,
  daysUntilNextBirthday,
  estimateDebtPayoff,
  formatDDMMYYYY,
  formatGBP,
  isDateInCurrentYear,
} from "@/lib/format";

describe("formatGBP", () => {
  it("formats numbers and numeric strings as GBP", () => {
    expect(formatGBP(1234.5)).toBe("£1,234.50");
    expect(formatGBP("0")).toBe("£0.00");
    expect(formatGBP(-42.1)).toBe("-£42.10");
    expect(formatGBP(Number.NaN)).toBe("£0.00");
  });
});

describe("formatDDMMYYYY", () => {
  it("formats UTC dates as DD/MM/YYYY", () => {
    expect(formatDDMMYYYY(new Date(Date.UTC(1990, 0, 5)))).toBe("05/01/1990");
    expect(formatDDMMYYYY(new Date(Date.UTC(2026, 11, 25)))).toBe("25/12/2026");
  });
});

describe("calculateAge", () => {
  it("handles before, on, and after birthday in the current year", () => {
    const dob = new Date(Date.UTC(1990, 5, 15)); // 15 Jun 1990
    expect(calculateAge(dob, new Date(Date.UTC(2026, 5, 14)))).toBe(35);
    expect(calculateAge(dob, new Date(Date.UTC(2026, 5, 15)))).toBe(36);
    expect(calculateAge(dob, new Date(Date.UTC(2026, 5, 16)))).toBe(36);
  });
});

describe("daysUntilNextBirthday", () => {
  it("returns 0 when today is the birthday", () => {
    const dob = new Date(Date.UTC(1995, 11, 17));
    expect(daysUntilNextBirthday(dob, new Date(Date.UTC(2026, 11, 17)))).toBe(0);
  });

  it("wraps to next year when birthday has already passed", () => {
    const dob = new Date(Date.UTC(1995, 0, 1));
    expect(daysUntilNextBirthday(dob, new Date(Date.UTC(2026, 11, 31)))).toBe(1);
  });

  it("handles Feb 29 birthdays on non-leap years", () => {
    const dob = new Date(Date.UTC(2000, 1, 29));
    // 2026 is not a leap year -> falls back to Feb 28
    expect(daysUntilNextBirthday(dob, new Date(Date.UTC(2026, 1, 27)))).toBe(1);
    expect(daysUntilNextBirthday(dob, new Date(Date.UTC(2026, 1, 28)))).toBe(0);
  });
});

describe("estimateDebtPayoff", () => {
  it("estimates remaining months and target month label", () => {
    const asOf = new Date(Date.UTC(2026, 11, 17)); // Dec 2026
    expect(estimateDebtPayoff(500, 100, asOf)).toEqual({ months: 5, label: "May 2027" });
    expect(estimateDebtPayoff(250, 100, asOf)).toEqual({ months: 3, label: "Mar 2027" });
  });

  it("returns null when payment or amount is missing/zero", () => {
    expect(estimateDebtPayoff(500, null)).toBeNull();
    expect(estimateDebtPayoff(500, 0)).toBeNull();
    expect(estimateDebtPayoff(0, 50)).toBeNull();
  });
});

describe("isDateInCurrentYear", () => {
  it("compares UTC year against reference date", () => {
    const asOf = new Date(Date.UTC(2026, 5, 1));
    expect(isDateInCurrentYear(new Date(Date.UTC(2026, 0, 1)), asOf)).toBe(true);
    expect(isDateInCurrentYear(new Date(Date.UTC(2027, 0, 1)), asOf)).toBe(false);
  });
});

describe("csvEscape", () => {
  it("quotes commas, quotes, and newlines", () => {
    expect(csvEscape("Rent")).toBe("Rent");
    expect(csvEscape("Food, drink")).toBe('"Food, drink"');
    expect(csvEscape('He said "hi"')).toBe('"He said ""hi"""');
    expect(csvEscape(null)).toBe("");
  });

  it("neutralizes spreadsheet formula prefixes", () => {
    expect(csvEscape("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(csvEscape("+123")).toBe("'+123");
    expect(csvEscape("-10")).toBe("'-10");
    expect(csvEscape("@cmd")).toBe("'@cmd");
  });
});
