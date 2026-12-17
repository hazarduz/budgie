import { z } from "zod";
import { DebtDirection, EntryType, Role, Theme } from "@prisma/client";

// Bumped whenever the shape below changes in a way that breaks restoring an
// older export. v4 adds `User.sessionVersion` and `Entry.paid` — v3 backups
// remain restorable with safe defaults (`sessionVersion: 0`, `paid: false`).
export const BACKUP_VERSION = 4;
export const SUPPORTED_BACKUP_VERSIONS = [3, 4] as const;

export interface BackupUser {
  id: string;
  username: string;
  passwordHash: string;
  role: Role;
  showEntryIcons: boolean;
  theme: Theme;
  avatar: string | null;
  masterStartWith: number;
  sessionVersion: number;
  createdAt: string;
}

export interface BackupCategory {
  id: string;
  userId: string;
  name: string;
  color: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface BackupAccount {
  id: string;
  userId: string;
  name: string;
  color: string;
  sortOrder: number;
  createdAt: string;
}

export interface BackupMonth {
  id: string;
  userId: string;
  year: number;
  month: number;
  startWith: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupEntry {
  id: string;
  monthId: string;
  name: string;
  amount: number;
  type: EntryType;
  categoryId: string | null;
  accountId: string | null;
  notes: string | null;
  paid: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupChristmasSettings {
  id: string;
  userId: string;
  budget: number;
}

export interface BackupChristmasEntry {
  id: string;
  userId: string;
  recipient: string;
  item: string;
  amount: number;
  purchased: boolean;
  notes: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupDebt {
  id: string;
  userId: string;
  direction: DebtDirection;
  name: string;
  category: string | null;
  amount: number;
  monthlyPayment: number | null;
  endDate: string | null;
  settled: boolean;
  notes: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupMasterBill {
  id: string;
  userId: string;
  name: string;
  amount: number;
  categoryId: string | null;
  accountId: string | null;
  notes: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupBirthday {
  id: string;
  userId: string;
  name: string;
  dateOfBirth: string;
  relationship: string | null;
  notes: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackupData {
  app: "budgie";
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  users: BackupUser[];
  categories: BackupCategory[];
  accounts: BackupAccount[];
  months: BackupMonth[];
  entries: BackupEntry[];
  christmasSettings: BackupChristmasSettings[];
  christmasEntries: BackupChristmasEntry[];
  debts: BackupDebt[];
  masterBills: BackupMasterBill[];
  birthdays: BackupBirthday[];
}

const isoTimestamp = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid timestamp");

const backupUserSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  passwordHash: z.string().min(1),
  role: z.nativeEnum(Role),
  showEntryIcons: z.boolean().default(true),
  theme: z.nativeEnum(Theme).default(Theme.SYSTEM),
  avatar: z.string().nullable().default(null),
  masterStartWith: z.number().finite().default(0),
  sessionVersion: z.number().int().min(0).default(0),
  createdAt: isoTimestamp,
});

const backupCategorySchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  name: z.string().min(1),
  color: z.string().min(1),
  isDefault: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  createdAt: isoTimestamp,
});

const backupAccountSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  name: z.string().min(1),
  color: z.string().min(1),
  sortOrder: z.number().int().default(0),
  createdAt: isoTimestamp,
});

const backupMonthSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  year: z.number().int().min(1900).max(2200),
  month: z.number().int().min(1).max(12),
  startWith: z.number().finite(),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const backupEntrySchema = z.object({
  id: z.string().min(1),
  monthId: z.string().min(1),
  name: z.string().min(1),
  amount: z.number().finite(),
  type: z.nativeEnum(EntryType),
  categoryId: z.string().nullable().default(null),
  accountId: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  paid: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const backupChristmasSettingsSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  budget: z.number().finite(),
});

const backupChristmasEntrySchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  recipient: z.string().min(1),
  item: z.string().min(1),
  amount: z.number().finite(),
  purchased: z.boolean().default(false),
  notes: z.string().nullable().default(null),
  sortOrder: z.number().int().default(0),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const backupDebtSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  direction: z.nativeEnum(DebtDirection),
  name: z.string().min(1),
  category: z.string().nullable().default(null),
  amount: z.number().finite(),
  monthlyPayment: z.number().finite().nullable().default(null),
  endDate: isoTimestamp.nullable().default(null),
  settled: z.boolean().default(false),
  notes: z.string().nullable().default(null),
  sortOrder: z.number().int().default(0),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const backupMasterBillSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  name: z.string().min(1),
  amount: z.number().finite(),
  categoryId: z.string().nullable().default(null),
  accountId: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const backupBirthdaySchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  name: z.string().min(1),
  dateOfBirth: isoTimestamp,
  relationship: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  sortOrder: z.number().int().default(0),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
});

const backupDataSchema = z.object({
  app: z.literal("budgie"),
  version: z.union([z.literal(3), z.literal(4)]),
  exportedAt: isoTimestamp,
  users: z.array(backupUserSchema),
  categories: z.array(backupCategorySchema),
  accounts: z.array(backupAccountSchema),
  months: z.array(backupMonthSchema),
  entries: z.array(backupEntrySchema),
  christmasSettings: z.array(backupChristmasSettingsSchema),
  christmasEntries: z.array(backupChristmasEntrySchema),
  debts: z.array(backupDebtSchema),
  masterBills: z.array(backupMasterBillSchema),
  birthdays: z.array(backupBirthdaySchema),
});

/**
 * Validates and normalizes a v3 or v4 Budgie backup payload, stripping any
 * unknown properties and filling defaults for newly added fields.
 */
export function parseBackup(data: unknown): { ok: true; data: BackupData } | { ok: false; error: string } {
  const result = backupDataSchema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path?.length ? ` (${issue.path.join(".")})` : "";
    return {
      ok: false,
      error: `Invalid Budgie backup file${where}: ${issue?.message ?? "unexpected format"}.`,
    };
  }
  return {
    ok: true,
    data: {
      ...result.data,
      version: BACKUP_VERSION,
    },
  };
}

export function isValidBackup(data: unknown): data is BackupData {
  return parseBackup(data).ok;
}
