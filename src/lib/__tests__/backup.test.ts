import { describe, expect, it } from "vitest";
import { BACKUP_VERSION, parseBackup } from "@/lib/backup";

function makeBaseBackup(version: 3 | 4) {
  return {
    app: "budgie" as const,
    version,
    exportedAt: "2026-12-17T00:00:00.000Z",
    users: [
      {
        id: "u1",
        username: "admin",
        passwordHash: "$2b$10$hash",
        role: "ADMIN" as const,
        showEntryIcons: true,
        theme: "SYSTEM" as const,
        avatar: null,
        masterStartWith: 2500,
        ...(version === 4 ? { sessionVersion: 2 } : {}),
        createdAt: "2026-09-01T00:00:00.000Z",
      },
    ],
    categories: [],
    accounts: [],
    months: [
      {
        id: "m1",
        userId: "u1",
        year: 2026,
        month: 12,
        startWith: 2500,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ],
    entries: [
      {
        id: "e1",
        monthId: "m1",
        name: "Rent",
        amount: 850,
        type: "DEBIT" as const,
        categoryId: null,
        accountId: null,
        notes: null,
        ...(version === 4 ? { paid: true } : {}),
        sortOrder: 0,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ],
    christmasSettings: [],
    christmasEntries: [],
    debts: [],
    masterBills: [],
    birthdays: [],
  };
}

describe("parseBackup", () => {
  it("accepts v4 backups and preserves sessionVersion and paid fields", () => {
    const result = parseBackup(makeBaseBackup(4));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.version).toBe(BACKUP_VERSION);
      expect(result.data.users[0].sessionVersion).toBe(2);
      expect(result.data.entries[0].paid).toBe(true);
    }
  });

  it("upgrades v3 backups with safe defaults for sessionVersion and paid", () => {
    const result = parseBackup(makeBaseBackup(3));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.version).toBe(BACKUP_VERSION);
      expect(result.data.users[0].sessionVersion).toBe(0);
      expect(result.data.entries[0].paid).toBe(false);
    }
  });

  it("rejects unsupported versions or malformed payloads", () => {
    expect(parseBackup({ app: "other", version: 4 }).ok).toBe(false);
    expect(parseBackup({ ...makeBaseBackup(4), version: 99 }).ok).toBe(false);
    expect(
      parseBackup({
        ...makeBaseBackup(4),
        months: [{ ...makeBaseBackup(4).months[0], month: 99 }],
      }).ok
    ).toBe(false);
  });
});
