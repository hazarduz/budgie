export function formatGBP(value: number | string): string {
  const num = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(Number.isFinite(num) ? num : 0);
}

// Dates stored as SQL DATE (no time zone) come back as a JS Date at UTC
// midnight, so formatting/comparing with local getters can shift the day
// depending on server time zone — use the UTC getters throughout.
export function formatDDMMYYYY(date: Date): string {
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = date.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function calculateAge(dateOfBirth: Date, asOf: Date = new Date()): number {
  let age = asOf.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const hasHadBirthdayThisYear =
    asOf.getUTCMonth() > dateOfBirth.getUTCMonth() ||
    (asOf.getUTCMonth() === dateOfBirth.getUTCMonth() &&
      asOf.getUTCDate() >= dateOfBirth.getUTCDate());
  if (!hasHadBirthdayThisYear) age--;
  return age;
}

/**
 * Number of whole calendar days from `asOf` (UTC date) until the next
 * occurrence of `dateOfBirth`. Returns 0 if today is their birthday.
 */
export function daysUntilNextBirthday(dateOfBirth: Date, asOf: Date = new Date()): number {
  const todayUtc = Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate());
  const birthMonth = dateOfBirth.getUTCMonth();
  const birthDay = dateOfBirth.getUTCDate();

  let targetYear = asOf.getUTCFullYear();
  let nextUtc = birthdayUtcForYear(targetYear, birthMonth, birthDay);
  if (nextUtc < todayUtc) {
    targetYear += 1;
    nextUtc = birthdayUtcForYear(targetYear, birthMonth, birthDay);
  }
  return Math.round((nextUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

function birthdayUtcForYear(year: number, month: number, day: number): number {
  // Handle Feb 29 on non-leap years by falling back to Feb 28.
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const clampedDay = month === 1 && day === 29 && !isLeap ? 28 : day;
  return Date.UTC(year, month, clampedDay);
}

/**
 * Estimates months remaining and projected payoff month/year for a debt.
 * Returns null if `amount <= 0` or `monthlyPayment <= 0`.
 */
export function estimateDebtPayoff(
  amount: number,
  monthlyPayment: number | null,
  asOf: Date = new Date()
): { months: number; label: string } | null {
  if (!monthlyPayment || monthlyPayment <= 0 || amount <= 0) return null;
  const months = Math.ceil(amount / monthlyPayment);
  const totalMonths = asOf.getUTCFullYear() * 12 + asOf.getUTCMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12;
  const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return {
    months,
    label: `${shortMonths[targetMonthIndex]} ${targetYear}`,
  };
}

export function isDateInCurrentYear(date: Date, asOf: Date = new Date()): boolean {
  return date.getUTCFullYear() === asOf.getUTCFullYear();
}

export function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value) || 0;
  // Prisma Decimal has a toNumber() method
  if (value && typeof (value as { toNumber?: () => number }).toNumber === "function") {
    return (value as { toNumber: () => number }).toNumber();
  }
  return 0;
}

/**
 * Escapes a single CSV cell value per RFC 4180 and neutralizes spreadsheet
 * formula injection (=, +, -, @, tab, CR) on untrusted text fields.
 */
export function csvEscape(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
